import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { raceAudio } from './audio'
import {
  buildBarrierHazard,
  buildRacerRig,
  buildStarPickup,
  buildTrackArch,
  type RacerRig,
} from './models'
import { createTrackTextures } from './textures'
import {
  LANE_CENTERS,
  LOBBY_SECONDS,
  MAX_RACE_SECONDS,
  RACER_SPECS,
  TRACK_LENGTH,
  TRACK_WIDTH,
  type GamePhase,
  type HudSnapshot,
  type StandingEntry,
} from './types'

interface RacerState {
  id: number
  rig: RacerRig
  lane: number
  targetX: number
  x: number
  z: number // 0 at start, -TRACK_LENGTH at finish
  speed: number
  baseSpeed: number
  boostEnergy: number
  padTimer: number
  slowTimer: number
  stars: number
  finishTime: number | null
  aiNextShift: number
}

interface StarItem {
  group: THREE.Group
  lane: number
  x: number
  z: number
  taken: boolean
}

interface BoostPadItem {
  mesh: THREE.Mesh
  lane: number
  x: number
  z: number
}

interface BarrierItem {
  group: THREE.Group
  lane: number
  x: number
  z: number
  hitByPlayer: boolean
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const str = String(
      ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER)
    )
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str)
  } catch {
    return false
  }
}

export class RoyalRaceEngine {
  private container: HTMLElement
  private onHud: (snap: HudSnapshot) => void
  private onFinishStats: (points: number, won: boolean) => void

  private scene!: THREE.Scene
  private camera!: THREE.PerspectiveCamera
  private renderer!: THREE.WebGLRenderer
  private pmrem!: THREE.PMREMGenerator
  private envRT!: THREE.WebGLRenderTarget
  private textures!: ReturnType<typeof createTrackTextures>
  private dirLight!: THREE.DirectionalLight
  private isSoftwareGl = false

  private racers: RacerState[] = []
  private itemsGroup!: THREE.Group
  private stars: StarItem[] = []
  private boostPads: BoostPadItem[] = []
  private barriers: BarrierItem[] = []
  private skyPylons!: THREE.InstancedMesh
  private starfield!: THREE.Points

  // Shared pooled materials for dynamic items
  private gemMat!: THREE.MeshStandardMaterial
  private ringMat!: THREE.MeshStandardMaterial
  private padMat!: THREE.MeshBasicMaterial
  private postMat!: THREE.MeshStandardMaterial
  private barMat!: THREE.MeshBasicMaterial
  private capMat!: THREE.MeshBasicMaterial

  // Game state
  private phase: GamePhase = 'lobby'
  private selectedRacer = 0
  private lobbyTimer = LOBBY_SECONDS
  private raceElapsed = 0
  private lastTickSecond = LOBBY_SECONDS
  private boostHeld = false
  private shakeTimer = 0
  private banner = ''
  private bannerTimer = 0
  private finishReason: 'line' | 'timer' | null = null
  private lastPoints = 0
  private lastHudPush = 0
  private clockTime = 0
  private roundSeed = 1

  // Loop management
  private disposed = false
  private rafId = 0
  private timerId = 0
  private lastFrameMs = 0
  private resizeObs?: ResizeObserver

  // Pre-allocated math objects (zero GC per frame)
  private readonly _camTarget = new THREE.Vector3()
  private readonly _lookTarget = new THREE.Vector3()
  private readonly _dummy = new THREE.Object3D()

  constructor(
    container: HTMLElement,
    onHud: (snap: HudSnapshot) => void,
    onFinishStats: (points: number, won: boolean) => void
  ) {
    this.container = container
    this.onHud = onHud
    this.onFinishStats = onFinishStats
    this.init()
  }

  private init() {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth)
    const h = Math.max(320, this.container.clientHeight || 520)

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0c051c)
    this.scene.fog = new THREE.FogExp2(0x110726, 0.0068)

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.3, 380)

    // Probe context to detect software WebGL cleanly before final renderer tuning
    const testCanvas = document.createElement('canvas')
    const testGl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl')
    this.isSoftwareGl = testGl ? detectSoftwareGl(testGl) : false
    testGl?.getExtension('WEBGL_lose_context')?.loseContext()

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: this.isSoftwareGl ? 'default' : 'high-performance',
    })
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    )
    this.renderer.setSize(w, h)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.08
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = true
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    }

    const dom = this.renderer.domElement
    dom.style.width = '100%'
    dom.style.height = '100%'
    dom.style.display = 'block'
    dom.style.touchAction = 'none'
    this.container.appendChild(dom)

    // RoomEnvironment PMREM for crisp PBR metallic sheen
    this.pmrem = new THREE.PMREMGenerator(this.renderer)
    const roomEnv = new RoomEnvironment()
    this.envRT = this.pmrem.fromScene(roomEnv, 0.04)
    this.scene.environment = this.envRT.texture
    roomEnv.dispose()

    // Procedural CanvasTextures
    this.textures = createTrackTextures(this.renderer.capabilities.getMaxAnisotropy())

    // Shared materials for collectibles & hazards
    this.gemMat = new THREE.MeshStandardMaterial({
      color: 0xffd84d,
      metalness: 0.85,
      roughness: 0.16,
      emissive: 0xffa800,
      emissiveIntensity: 0.55,
    })
    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      metalness: 0.9,
      roughness: 0.2,
    })
    this.padMat = new THREE.MeshBasicMaterial({
      map: this.textures.boostMap,
      side: THREE.DoubleSide,
    })
    this.postMat = new THREE.MeshStandardMaterial({
      color: 0x261238,
      metalness: 0.5,
      roughness: 0.45,
    })
    this.barMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.85,
    })
    this.capMat = new THREE.MeshBasicMaterial({ color: 0xffd452 })

    this.setupLighting()
    this.buildWorld()
    this.buildRacers()

    this.itemsGroup = new THREE.Group()
    this.scene.add(this.itemsGroup)
    this.populateCourse()

    this.resetRound(false)

    // Resize observer
    this.resizeObs = new ResizeObserver(() => this.handleResize())
    this.resizeObs.observe(this.container)

    this.lastFrameMs = performance.now()
    this.scheduleNext()
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xc4b5fd, 0x251042, 0.9)
    this.scene.add(hemi)

    this.dirLight = new THREE.DirectionalLight(0xfff1cc, 2.15)
    this.dirLight.position.set(16, 26, 18)
    if (!this.isSoftwareGl) {
      this.dirLight.castShadow = true
      this.dirLight.shadow.mapSize.set(1024, 1024)
      const d = 24
      this.dirLight.shadow.camera.left = -d
      this.dirLight.shadow.camera.right = d
      this.dirLight.shadow.camera.top = d
      this.dirLight.shadow.camera.bottom = -d
      this.dirLight.shadow.camera.near = 2
      this.dirLight.shadow.camera.far = 90
      this.dirLight.shadow.bias = -0.0005
    }
    this.scene.add(this.dirLight)
    this.scene.add(this.dirLight.target)

    // Subtle royal violet rim light
    const rim = new THREE.DirectionalLight(0xa855f7, 0.95)
    rim.position.set(-18, 12, -26)
    this.scene.add(rim)
  }

  private buildWorld() {
    // Open sky gradient horizon disc / glowing ring at far end
    const horizonRing = new THREE.Mesh(
      new THREE.RingGeometry(46, 56, 48),
      new THREE.MeshBasicMaterial({
        color: 0x7c3aed,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
    horizonRing.position.set(0, 14, -TRACK_LENGTH - 55)
    this.scene.add(horizonRing)

    const sunGlow = new THREE.Mesh(
      new THREE.CircleGeometry(30, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffc52e,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    )
    sunGlow.position.set(0, 12, -TRACK_LENGTH - 75)
    this.scene.add(sunGlow)

    // Elevated main sky-track deck
    const deckLen = TRACK_LENGTH + 90
    const deckGeo = new THREE.PlaneGeometry(TRACK_WIDTH, deckLen, 1, 1)
    const deckMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadMap,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.85,
      metalness: 0.24,
    })
    const deck = new THREE.Mesh(deckGeo, deckMat)
    deck.rotation.x = -Math.PI / 2
    deck.position.set(0, 0, -TRACK_LENGTH / 2 + 12)
    deck.receiveShadow = true
    this.scene.add(deck)

    // Side structural gold rails beneath deck edges
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x2c1652,
      metalness: 0.55,
      roughness: 0.4,
    })
    const trimMat = new THREE.MeshBasicMaterial({ color: 0xffcb42 })
    const railGeo = new THREE.BoxGeometry(0.65, 0.72, deckLen)
    const railTrimGeo = new THREE.BoxGeometry(0.14, 0.16, deckLen)

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, railMat)
      rail.position.set(side * (TRACK_WIDTH / 2 + 0.32), -0.1, -TRACK_LENGTH / 2 + 12)
      this.scene.add(rail)

      const trim = new THREE.Mesh(railTrimGeo, trimMat)
      trim.position.set(side * (TRACK_WIDTH / 2 + 0.04), 0.3, -TRACK_LENGTH / 2 + 12)
      this.scene.add(trim)
    }

    // Starting grid decal at z = 0
    const startMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(TRACK_WIDTH - 0.8, 5.2),
      new THREE.MeshBasicMaterial({
        map: this.textures.startMap,
        transparent: true,
        depthWrite: false,
      })
    )
    startMesh.rotation.x = -Math.PI / 2
    startMesh.position.set(0, 0.02, 0.4)
    this.scene.add(startMesh)

    // Finish line checkered strip on deck
    const finishStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(TRACK_WIDTH - 0.8, 4.4),
      new THREE.MeshBasicMaterial({
        map: this.textures.finishMap,
        depthWrite: false,
      })
    )
    finishStrip.rotation.x = -Math.PI / 2
    finishStrip.position.set(0, 0.025, -TRACK_LENGTH)
    this.scene.add(finishStrip)

    // Royal archway gates along circuit
    for (let z = -84; z > -TRACK_LENGTH + 40; z -= 112) {
      const arch = buildTrackArch(TRACK_WIDTH, false, this.textures.finishMap)
      arch.position.set(0, 0, z)
      this.scene.add(arch)
    }

    // Grand victory finish arch
    const finArch = buildTrackArch(TRACK_WIDTH, true, this.textures.finishMap)
    finArch.position.set(0, 0, -TRACK_LENGTH)
    this.scene.add(finArch)

    // Flanking crystal sky-pylons via InstancedMesh for crisp parallax speed feel
    const pylonGeo = new THREE.OctahedronGeometry(1.15, 0)
    pylonGeo.scale(1, 5.5, 1)
    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x3b1d70,
      metalness: 0.65,
      roughness: 0.35,
      emissive: 0x2e1065,
      emissiveIntensity: 0.4,
    })
    const pylonCount = 56
    this.skyPylons = new THREE.InstancedMesh(pylonGeo, pylonMat, pylonCount)
    for (let i = 0; i < pylonCount; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const step = Math.floor(i / 2)
      const px = side * (16 + ((step * 19) % 18))
      const py = -1.5 + ((step * 7) % 11) - 4
      const pz = 20 - step * 32
      this._dummy.position.set(px, py, pz)
      this._dummy.rotation.set(0, (step * 0.7) % Math.PI, 0)
      const s = 0.7 + ((step * 3) % 5) * 0.2
      this._dummy.scale.set(s, s * 1.15, s)
      this._dummy.updateMatrix()
      this.skyPylons.setMatrixAt(i, this._dummy.matrix)
    }
    this.skyPylons.instanceMatrix.needsUpdate = true
    this.skyPylons.computeBoundingSphere()
    this.scene.add(this.skyPylons)

    // Distant cosmic starfield
    const starCount = 420
    const positions = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 260
      positions[i * 3 + 1] = 10 + Math.random() * 110
      positions[i * 3 + 2] = 60 - Math.random() * (TRACK_LENGTH + 180)
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.starfield = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.75,
        transparent: true,
        opacity: 0.75,
        sizeAttenuation: true,
      })
    )
    this.scene.add(this.starfield)
  }

  private buildRacers() {
    this.racers = RACER_SPECS.map((spec, idx) => {
      const rig = buildRacerRig(spec, this.textures.shadowMap, !this.isSoftwareGl)
      rig.group.position.set(LANE_CENTERS[idx], 0, 0)
      this.scene.add(rig.group)
      return {
        id: spec.id,
        rig,
        lane: idx,
        targetX: LANE_CENTERS[idx],
        x: LANE_CENTERS[idx],
        z: 0,
        speed: 0,
        baseSpeed: 28.4 + idx * 0.45,
        boostEnergy: 45,
        padTimer: 0,
        slowTimer: 0,
        stars: 0,
        finishTime: null,
        aiNextShift: 1.5 + idx * 0.7,
      }
    })
  }

  private clearItems() {
    while (this.itemsGroup.children.length > 0) {
      const child = this.itemsGroup.children[0]
      child.traverse(obj => {
        if (obj instanceof THREE.Mesh && obj.geometry) {
          obj.geometry.dispose()
        }
      })
      this.itemsGroup.remove(child)
    }
    this.stars = []
    this.boostPads = []
    this.barriers = []
  }

  private populateCourse() {
    this.clearItems()
    this.roundSeed++
    const rand = (n: number) => {
      const x = Math.sin(this.roundSeed * 91.7 + n * 12.9898) * 43758.5453
      return x - Math.floor(x)
    }

    // Place golden stars, boost pads, and energy barriers cleanly along the 840-unit circuit
    let idx = 0
    for (let z = -34; z > -TRACK_LENGTH + 36; z -= 26) {
      idx++
      const r = rand(idx)

      // Star collectible in a lane
      const starLane = Math.floor(r * 4) % 4
      const starGroup = buildStarPickup(this.gemMat, this.ringMat)
      starGroup.position.set(LANE_CENTERS[starLane], 0, z)
      this.itemsGroup.add(starGroup)
      this.stars.push({
        group: starGroup,
        lane: starLane,
        x: LANE_CENTERS[starLane],
        z,
        taken: false,
      })

      // Speed boost pad every ~2 segments
      if (idx % 2 === 0) {
        const padLane = (starLane + 1 + (idx % 2)) % 4
        const padMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 5.2), this.padMat)
        padMesh.rotation.x = -Math.PI / 2
        padMesh.position.set(LANE_CENTERS[padLane], 0.03, z - 8)
        this.itemsGroup.add(padMesh)
        this.boostPads.push({
          mesh: padMesh,
          lane: padLane,
          x: LANE_CENTERS[padLane],
          z: z - 8,
        })
      }

      // Energy barrier hazard every 3rd segment (never on the star lane)
      if (idx % 3 === 1 && z < -60) {
        const barLane = (starLane + 2) % 4
        const barGroup = buildBarrierHazard(this.postMat, this.barMat, this.capMat)
        barGroup.position.set(LANE_CENTERS[barLane], 0, z - 12)
        this.itemsGroup.add(barGroup)
        this.barriers.push({
          group: barGroup,
          lane: barLane,
          x: LANE_CENTERS[barLane],
          z: z - 12,
          hitByPlayer: false,
        })
      }
    }
  }

  public selectRacer(id: number) {
    if (this.phase !== 'lobby') return
    this.selectedRacer = Math.max(0, Math.min(3, id))
    this.racers.forEach(r => {
      r.rig.haloRing.visible = r.id === this.selectedRacer
    })
    raceAudio.laneShift()
    this.pushHud(true)
  }

  public startNow() {
    if (this.phase !== 'lobby') return
    this.beginRace()
  }

  public playAgain() {
    this.populateCourse()
    this.resetRound(true)
  }

  public steer(dir: -1 | 1) {
    if (this.phase !== 'racing') return
    const p = this.racers[this.selectedRacer]
    if (!p || p.finishTime !== null) return
    const next = Math.max(0, Math.min(3, p.lane + dir))
    if (next !== p.lane) {
      p.lane = next
      p.targetX = LANE_CENTERS[next]
      raceAudio.laneShift()
    }
  }

  public setBoostHeld(active: boolean) {
    if (active && !this.boostHeld && this.phase === 'racing') {
      const p = this.racers[this.selectedRacer]
      if (p && p.boostEnergy > 8) raceAudio.boost()
    }
    this.boostHeld = active
  }

  public setMuted(muted: boolean) {
    raceAudio.muted = muted
  }

  private resetRound(keepBanner: boolean) {
    this.phase = 'lobby'
    this.lobbyTimer = LOBBY_SECONDS
    this.lastTickSecond = LOBBY_SECONDS
    this.raceElapsed = 0
    this.boostHeld = false
    this.finishReason = null
    this.lastPoints = 0
    this.banner = keepBanner ? 'Next race starting in 20s' : ''
    this.bannerTimer = keepBanner ? 2.2 : 0

    this.racers.forEach((r, idx) => {
      r.lane = idx
      r.targetX = LANE_CENTERS[idx]
      r.x = LANE_CENTERS[idx]
      r.z = 0
      r.speed = 0
      r.baseSpeed = 28.0 + Math.random() * 1.6
      r.boostEnergy = 55
      r.padTimer = 0
      r.slowTimer = 0
      r.stars = 0
      r.finishTime = null
      r.aiNextShift = 1.1 + Math.random() * 1.8
      r.rig.group.position.set(r.x, 0, 0)
      r.rig.body.rotation.set(0, 0, 0)
      r.rig.haloRing.visible = r.id === this.selectedRacer
    })

    this.stars.forEach(s => {
      s.taken = false
      s.group.visible = true
    })
    this.barriers.forEach(b => {
      b.hitByPlayer = false
      b.group.visible = true
    })

    this.pushHud(true)
  }

  private beginRace() {
    this.phase = 'racing'
    this.raceElapsed = 0
    this.boostHeld = false
    this.finishReason = null
    this.banner = 'GO!'
    this.bannerTimer = 1.25
    // Give all racers balanced competitive launch speeds (finishes cleanly inside 30s)
    this.racers.forEach(r => {
      r.baseSpeed = r.id === this.selectedRacer ? 29.2 : 27.6 + Math.random() * 2.3
      r.speed = 14
      r.boostEnergy = 60
      r.rig.haloRing.visible = r.id === this.selectedRacer
    })
    raceAudio.raceGo()
    this.pushHud(true)
  }

  private finishRace(reason: 'line' | 'timer') {
    if (this.phase === 'finished') return
    this.phase = 'finished'
    this.finishReason = reason
    this.boostHeld = false

    const standings = this.computeStandings()
    const mine = standings.find(s => s.isPlayer)!
    const placeBonus =
      mine.place === 1 ? 120 : mine.place === 2 ? 80 : mine.place === 3 ? 50 : 25
    const earned = placeBonus + mine.stars * 10
    this.lastPoints = earned
    this.banner =
      mine.place === 1
        ? 'Victory! 1st Place'
        : reason === 'timer'
          ? `30s Time Up · #${mine.place}`
          : `Finished #${mine.place}`
    this.bannerTimer = 3.5

    raceAudio.finish(mine.place === 1)
    this.onFinishStats(earned, mine.place === 1)
    this.pushHud(true)
  }

  private computeStandings(): StandingEntry[] {
    const sorted = [...this.racers].sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime
      if (a.finishTime !== null) return -1
      if (b.finishTime !== null) return 1
      return a.z - b.z // more negative z = further ahead
    })
    return sorted.map((r, i) => ({
      id: r.id,
      name: RACER_SPECS[r.id].name,
      swatch: RACER_SPECS[r.id].swatch,
      isPlayer: r.id === this.selectedRacer,
      place: i + 1,
      progress: Math.min(100, Math.max(0, (-r.z / TRACK_LENGTH) * 100)),
      finishTime: r.finishTime,
      stars: r.stars,
    }))
  }

  private update(dt: number) {
    this.clockTime += dt

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt
      if (this.bannerTimer <= 0) this.banner = ''
    }
    if (this.shakeTimer > 0) this.shakeTimer -= dt

    // Subtle rotation on collectible star crystals
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i]
      if (!s.taken) {
        s.group.rotation.y += dt * 2.2
        s.group.position.y = Math.sin(this.clockTime * 3.1 + i) * 0.18
      }
    }

    if (this.phase === 'lobby') {
      this.lobbyTimer = Math.max(0, this.lobbyTimer - dt)
      const sec = Math.ceil(this.lobbyTimer)
      if (sec !== this.lastTickSecond && sec > 0 && sec <= 5) {
        raceAudio.countdownTick(sec === 1)
      }
      this.lastTickSecond = sec

      // Idle hover animation on starting grid
      this.racers.forEach((r, i) => {
        r.rig.body.position.y = 0.44 + Math.sin(this.clockTime * 3.2 + i * 1.1) * 0.06
        r.rig.body.rotation.z = Math.sin(this.clockTime * 1.8 + i) * 0.03
        const pulse = 0.65 + Math.sin(this.clockTime * 9 + i) * 0.15
        r.rig.flameLeft.scale.set(0.85, 0.85, pulse)
        r.rig.flameRight.scale.set(0.85, 0.85, pulse)
      })

      // Smooth cinematic orbit around selected racer on grid
      const sel = this.racers[this.selectedRacer]
      const angle = this.clockTime * 0.42
      this._camTarget.set(
        sel.x * 0.45 + Math.sin(angle) * 10.5,
        4.6 + Math.sin(angle * 0.7) * 0.6,
        6.5 + Math.cos(angle) * 4.5
      )
      this._lookTarget.set(sel.x * 0.6, 1.0, -3.2)
      this.camera.position.lerp(this._camTarget, 1 - Math.exp(-3.5 * dt))
      this.camera.lookAt(this._lookTarget)

      if (this.lobbyTimer <= 0) {
        this.beginRace()
      }
      return
    }

    if (this.phase === 'racing') {
      this.raceElapsed += dt
      const player = this.racers[this.selectedRacer]

      for (const r of this.racers) {
        const isPlayer = r.id === this.selectedRacer
        if (r.padTimer > 0) r.padTimer -= dt
        if (r.slowTimer > 0) r.slowTimer -= dt

        // AI steering & occasional boosting
        if (!isPlayer && r.finishTime === null) {
          r.aiNextShift -= dt
          if (r.aiNextShift <= 0) {
            r.aiNextShift = 1.2 + Math.random() * 1.8
            // Steer away from nearby barrier
            const hazard = this.barriers.find(
              b => b.lane === r.lane && b.z < r.z - 4 && b.z > r.z - 28
            )
            if (hazard) {
              const opts = [r.lane - 1, r.lane + 1].filter(l => l >= 0 && l <= 3)
              r.lane = opts[Math.floor(Math.random() * opts.length)]
              r.targetX = LANE_CENTERS[r.lane]
            } else {
              const star = this.stars.find(
                s => !s.taken && Math.abs(s.lane - r.lane) === 1 && s.z < r.z - 4 && s.z > r.z - 26
              )
              if (star) {
                r.lane = star.lane
                r.targetX = LANE_CENTERS[r.lane]
              }
            }
          }
        }

        // Compute target speed
        const manualBoost = isPlayer && this.boostHeld && r.boostEnergy > 1 && r.finishTime === null
        if (manualBoost) {
          r.boostEnergy = Math.max(0, r.boostEnergy - 32 * dt)
        } else {
          r.boostEnergy = Math.min(100, r.boostEnergy + 7.5 * dt)
        }

        let targetSpeed = r.baseSpeed
        if (manualBoost) targetSpeed += 13.5
        if (r.padTimer > 0) targetSpeed += 12.5
        if (r.slowTimer > 0) targetSpeed -= 11
        if (r.finishTime !== null) targetSpeed = 14

        r.speed = THREE.MathUtils.damp(r.speed, Math.max(11, targetSpeed), 4.5, dt)
        r.z -= r.speed * dt

        // Smooth lateral lane change with banking roll
        const prevX = r.x
        r.x = THREE.MathUtils.damp(r.x, r.targetX, 11, dt)
        const latVel = (r.x - prevX) / Math.max(0.001, dt)

        r.rig.group.position.set(r.x, 0, r.z)
        r.rig.body.position.y = 0.44 + Math.sin(this.clockTime * 5 + r.id) * 0.05
        r.rig.body.rotation.z = THREE.MathUtils.clamp(-latVel * 0.032, -0.34, 0.34)
        r.rig.body.rotation.x = r.padTimer > 0 || manualBoost ? -0.05 : 0

        const flameScale =
          (r.padTimer > 0 || manualBoost ? 1.95 : 1.0) +
          Math.sin(this.clockTime * 28 + r.id) * 0.16
        r.rig.flameLeft.scale.set(1, 1, flameScale)
        r.rig.flameRight.scale.set(1, 1, flameScale)

        // Check star pickups
        if (r.finishTime === null) {
          for (const s of this.stars) {
            if (!s.taken && Math.abs(s.z - r.z) < 2.6 && Math.abs(s.x - r.x) < 1.65) {
              s.taken = true
              s.group.visible = false
              r.stars++
              r.boostEnergy = Math.min(100, r.boostEnergy + 20)
              r.padTimer = Math.max(r.padTimer, 0.45)
              if (isPlayer) {
                raceAudio.starPickup()
                this.banner = 'Star +10 pts!'
                this.bannerTimer = 0.85
              }
            }
          }

          // Check boost pads
          for (const p of this.boostPads) {
            if (Math.abs(p.z - r.z) < 3.0 && Math.abs(p.x - r.x) < 1.55) {
              if (r.padTimer < 0.25 && isPlayer) {
                raceAudio.boost()
                this.banner = 'Speed Boost!'
                this.bannerTimer = 0.9
              }
              r.padTimer = 1.25
            }
          }

          // Check barrier hazards (player gets brief slowdown + shake)
          if (isPlayer) {
            for (const b of this.barriers) {
              if (!b.hitByPlayer && Math.abs(b.z - r.z) < 2.1 && Math.abs(b.x - r.x) < 1.45) {
                b.hitByPlayer = true
                b.group.visible = false
                r.slowTimer = 0.72
                this.shakeTimer = 0.3
                this.banner = 'Barrier hit!'
                this.bannerTimer = 0.85
                raceAudio.hit()
              }
            }
          }

          // Crossing checkered finish line
          if (r.z <= -TRACK_LENGTH) {
            r.z = -TRACK_LENGTH
            r.finishTime = this.raceElapsed
            if (isPlayer) {
              this.finishRace('line')
              return
            }
          }
        }
      }

      // Dynamic chase camera behind player racer
      const shakeX = this.shakeTimer > 0 ? Math.sin(this.clockTime * 68) * 0.38 : 0
      const shakeY = this.shakeTimer > 0 ? Math.cos(this.clockTime * 54) * 0.22 : 0
      const fovTarget = this.boostHeld && player.boostEnergy > 1 || player.padTimer > 0 ? 67 : 58
      if (Math.abs(this.camera.fov - fovTarget) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fovTarget, 5, dt)
        this.camera.updateProjectionMatrix()
      }
      this._camTarget.set(player.x * 0.72 + shakeX, 4.9 + shakeY, player.z + 10.6)
      this._lookTarget.set(player.x * 0.55, 1.1, player.z - 14)
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._camTarget.x, 7.5, dt)
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._camTarget.y, 6.5, dt)
      this.camera.position.z = this._camTarget.z
      this.camera.lookAt(this._lookTarget)

      // Keep directional shadow frustum centered on player
      this.dirLight.position.set(player.x + 14, 26, player.z + 14)
      this.dirLight.target.position.set(player.x, 0, player.z - 6)

      // Hard finish limit guaranteed at 30.0s!
      if (this.raceElapsed >= MAX_RACE_SECONDS) {
        this.finishRace('timer')
      }
      return
    }

    // Finished phase: victory camera orbit
    const winner = this.racers.find(r => r.id === this.selectedRacer) || this.racers[0]
    const ang = this.clockTime * 0.55
    this._camTarget.set(
      winner.x + Math.sin(ang) * 9.5,
      4.2 + Math.sin(ang * 0.8) * 0.5,
      winner.z + Math.cos(ang) * 9.5
    )
    this._lookTarget.set(winner.x, 1.0, winner.z)
    this.camera.position.lerp(this._camTarget, 1 - Math.exp(-3 * dt))
    this.camera.lookAt(this._lookTarget)
    winner.rig.body.position.y = 0.48 + Math.sin(this.clockTime * 4) * 0.08
  }

  private pushHud(force = false) {
    const now = performance.now()
    if (!force && now - this.lastHudPush < 95) return
    this.lastHudPush = now

    const standings = this.computeStandings()
    const mine = standings.find(s => s.isPlayer) || standings[0]
    const p = this.racers[this.selectedRacer]

    this.onHud({
      phase: this.phase,
      lobbyLeft: this.lobbyTimer,
      raceLeft: Math.max(0, MAX_RACE_SECONDS - this.raceElapsed),
      elapsed: this.raceElapsed,
      rank: mine.place,
      progressPct: mine.progress,
      speedKmh: Math.round(p.speed * 7.8),
      boostPct: Math.round(p.boostEnergy),
      boosting: this.boostHeld || p.padTimer > 0,
      stars: p.stars,
      selectedRacer: this.selectedRacer,
      lastPoints: this.lastPoints,
      standings,
      banner: this.banner,
      finishReason: this.finishReason,
    })
  }

  private tick = () => {
    if (this.disposed) return
    const now = performance.now()
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000))
    this.lastFrameMs = now

    this.update(dt)
    this.renderer.render(this.scene, this.camera)
    this.pushHud(false)
    this.scheduleNext()
  }

  private scheduleNext() {
    if (this.disposed) return
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick)
    } else {
      this.rafId = requestAnimationFrame(this.tick)
    }
  }

  // Wait for WebGL2 fenceSync so software WebGL never piles up frames
  private afterDraw(fn: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      gl.flush()
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync)
          return
        }
        const status = sync ? gl.clientWaitSync(sync, 0, 0) : gl.ALREADY_SIGNALED
        if (status === gl.TIMEOUT_EXPIRED) {
          this.timerId = window.setTimeout(poll, 24)
        } else {
          if (sync) gl.deleteSync(sync)
          this.timerId = window.setTimeout(fn, 80)
        }
      }
      this.timerId = window.setTimeout(poll, 24)
    } else {
      this.timerId = window.setTimeout(fn, 100)
    }
  }

  private handleResize() {
    if (this.disposed) return
    const w = Math.max(300, this.container.clientWidth)
    const h = Math.max(280, this.container.clientHeight)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  public dispose() {
    this.disposed = true
    if (this.rafId) cancelAnimationFrame(this.rafId)
    if (this.timerId) clearTimeout(this.timerId)
    this.resizeObs?.disconnect()

    this.scene.traverse(obj => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.InstancedMesh) {
        obj.geometry?.dispose()
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m.dispose())
        } else {
          obj.material?.dispose()
        }
      }
    })
    this.textures.dispose()
    this.envRT.dispose()
    this.pmrem.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}
