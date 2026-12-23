import * as THREE from 'three'
import type { RacerSpec } from './types'

export interface RacerRig {
  group: THREE.Group
  body: THREE.Group
  flameLeft: THREE.Mesh
  flameRight: THREE.Mesh
  underglow: THREE.Mesh
  haloRing: THREE.Mesh
  shadow: THREE.Mesh
}

/**
 * Builds a composite 12-part luxury hover-racer facing -Z with bottom-center ground pivot (y = 0).
 * Varied PBR roughness/metalness keeps highlights crisp under RoomEnvironment PMREM.
 */
export function buildRacerRig(
  spec: RacerSpec,
  shadowMap: THREE.Texture,
  castShadow: boolean
): RacerRig {
  const group = new THREE.Group()
  const body = new THREE.Group()
  body.position.y = 0.42
  group.add(body)

  const paintMat = new THREE.MeshStandardMaterial({
    color: spec.primary,
    metalness: 0.78,
    roughness: 0.22,
  })
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161224,
    metalness: 0.18,
    roughness: 0.76,
  })
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffcf4d,
    metalness: 0.92,
    roughness: 0.2,
  })
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1a1033,
    metalness: 0.25,
    roughness: 0.08,
    emissive: new THREE.Color(spec.accent),
    emissiveIntensity: 0.22,
  })
  const glowMat = new THREE.MeshBasicMaterial({
    color: spec.glow,
  })
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  })

  // 1. Beveled aerodynamic chassis fuselage
  const hullShape = new THREE.Shape()
  hullShape.moveTo(0, -1.95)
  hullShape.lineTo(0.68, -0.7)
  hullShape.lineTo(0.86, 0.9)
  hullShape.lineTo(0.56, 1.55)
  hullShape.lineTo(-0.56, 1.55)
  hullShape.lineTo(-0.86, 0.9)
  hullShape.lineTo(-0.68, -0.7)
  hullShape.closePath()

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.07,
    bevelSegments: 2,
  })
  hullGeo.rotateX(Math.PI / 2)
  const hull = new THREE.Mesh(hullGeo, paintMat)
  hull.position.y = 0.28
  hull.castShadow = castShadow
  hull.receiveShadow = true
  body.add(hull)

  // 2. Matte carbon lower skirt / diffuser
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 2.55), carbonMat)
  skirt.position.set(0, -0.06, 0.12)
  skirt.castShadow = castShadow
  body.add(skirt)

  // 3. Sharp front nose splitter
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.15, 6), goldTrimMat)
  nose.rotation.x = -Math.PI / 2
  nose.scale.set(1.25, 0.55, 1)
  nose.position.set(0, 0.12, -1.72)
  nose.castShadow = castShadow
  body.add(nose)

  // 4. Glossy cockpit canopy dome
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 12), canopyMat)
  canopy.scale.set(0.88, 0.56, 1.85)
  canopy.position.set(0, 0.44, -0.18)
  canopy.castShadow = castShadow
  body.add(canopy)

  // 5. Royal spine crest bar (distinct gold trim)
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.45), goldTrimMat)
  spine.position.set(0, 0.42, 0.72)
  body.add(spine)

  // 6-7. Dual side thruster pods
  const podGeo = new THREE.CylinderGeometry(0.2, 0.26, 1.85, 12)
  podGeo.rotateX(Math.PI / 2)
  const podLeft = new THREE.Mesh(podGeo, carbonMat)
  podLeft.position.set(-0.98, 0.12, 0.35)
  podLeft.castShadow = castShadow
  body.add(podLeft)

  const podRight = new THREE.Mesh(podGeo, carbonMat)
  podRight.position.set(0.98, 0.12, 0.35)
  podRight.castShadow = castShadow
  body.add(podRight)

  // Side accent trim strips on pods
  const stripGeo = new THREE.BoxGeometry(0.08, 0.1, 1.4)
  const stripL = new THREE.Mesh(stripGeo, goldTrimMat)
  stripL.position.set(-1.17, 0.18, 0.32)
  body.add(stripL)
  const stripR = new THREE.Mesh(stripGeo, goldTrimMat)
  stripR.position.set(1.17, 0.18, 0.32)
  body.add(stripR)

  // 8-9. Twin swept rear stabilizer fins + spoiler crossbar
  const finGeo = new THREE.BoxGeometry(0.1, 0.62, 0.72)
  const finL = new THREE.Mesh(finGeo, paintMat)
  finL.position.set(-0.68, 0.48, 1.15)
  finL.rotation.set(0.22, 0, -0.22)
  finL.castShadow = castShadow
  body.add(finL)

  const finR = new THREE.Mesh(finGeo, paintMat)
  finR.position.set(0.68, 0.48, 1.15)
  finR.rotation.set(0.22, 0, 0.22)
  finR.castShadow = castShadow
  body.add(finR)

  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.34), goldTrimMat)
  wing.position.set(0, 0.78, 1.32)
  wing.rotation.x = 0.1
  wing.castShadow = castShadow
  body.add(wing)

  // 10-11. Dual rear thruster exhaust cones & animated flame plumes
  const nozzleGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.3, 12)
  nozzleGeo.rotateX(Math.PI / 2)
  const nozzleL = new THREE.Mesh(nozzleGeo, goldTrimMat)
  nozzleL.position.set(-0.42, 0.14, 1.56)
  body.add(nozzleL)
  const nozzleR = new THREE.Mesh(nozzleGeo, goldTrimMat)
  nozzleR.position.set(0.42, 0.14, 1.56)
  body.add(nozzleR)

  const flameGeo = new THREE.ConeGeometry(0.18, 0.9, 10)
  flameGeo.rotateX(Math.PI / 2)
  flameGeo.translate(0, 0, 0.45)

  const flameLeft = new THREE.Mesh(flameGeo, glowMat)
  flameLeft.position.set(-0.42, 0.14, 1.68)
  body.add(flameLeft)

  const flameRight = new THREE.Mesh(flameGeo, glowMat)
  flameRight.position.set(0.42, 0.14, 1.68)
  body.add(flameRight)

  // Tiny white-hot inner nozzle core discs
  const coreGeo = new THREE.CircleGeometry(0.12, 10)
  const coreL = new THREE.Mesh(coreGeo, coreMat)
  coreL.position.set(-0.42, 0.14, 1.72)
  body.add(coreL)
  const coreR = new THREE.Mesh(coreGeo, coreMat)
  coreR.position.set(0.42, 0.14, 1.72)
  body.add(coreR)

  // Underglow strip beneath chassis
  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 2.2),
    new THREE.MeshBasicMaterial({
      color: spec.glow,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  )
  underglow.rotation.x = -Math.PI / 2
  underglow.position.y = 0.04
  group.add(underglow)

  // Selection ring (shown on player's active racer in lobby/race)
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(1.65, 1.9, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd452,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  )
  haloRing.rotation.x = -Math.PI / 2
  haloRing.position.y = 0.05
  haloRing.visible = false
  group.add(haloRing)

  // Soft radial contact shadow decal grounded directly at y = 0.025
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 4.4),
    new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.025
  group.add(shadow)

  return { group, body, flameLeft, flameRight, underglow, haloRing, shadow }
}

/**
 * Builds a multi-part royal archway gate spanning the elevated sky-track.
 */
export function buildTrackArch(
  width: number,
  isFinish: boolean,
  finishMap: THREE.Texture
): THREE.Group {
  const g = new THREE.Group()
  const half = width / 2 + 0.5

  const pillarMat = new THREE.MeshStandardMaterial({
    color: isFinish ? 0x241046 : 0x1c1233,
    metalness: 0.45,
    roughness: 0.42,
  })
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffcb42,
    metalness: 0.9,
    roughness: 0.24,
  })
  const lightMat = new THREE.MeshBasicMaterial({
    color: isFinish ? 0xffe478 : 0xa855f7,
  })

  const pillarH = isFinish ? 10.5 : 8.2
  const baseGeo = new THREE.BoxGeometry(1.7, 0.9, 1.7)
  const colGeo = new THREE.CylinderGeometry(0.45, 0.65, pillarH, 8)
  const capGeo = new THREE.SphereGeometry(isFinish ? 0.8 : 0.52, 12, 10)
  const stripGeo = new THREE.BoxGeometry(0.18, pillarH - 1.4, 0.18)

  for (const side of [-1, 1]) {
    const x = side * half
    const base = new THREE.Mesh(baseGeo, goldMat)
    base.position.set(x, 0.45, 0)
    g.add(base)

    const col = new THREE.Mesh(colGeo, pillarMat)
    col.position.set(x, pillarH / 2 + 0.6, 0)
    g.add(col)

    const strip = new THREE.Mesh(stripGeo, lightMat)
    strip.position.set(x - side * 0.52, pillarH / 2 + 0.5, 0.2)
    g.add(strip)

    const cap = new THREE.Mesh(capGeo, goldMat)
    cap.position.set(x, pillarH + 1.0, 0)
    g.add(cap)
  }

  // Overhead spanning beam
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(width + 2.2, isFinish ? 1.55 : 0.72, isFinish ? 1.25 : 0.85),
    pillarMat
  )
  beam.position.set(0, pillarH + 0.35, 0)
  g.add(beam)

  // Gold edge trim on beam
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(width + 2.35, 0.18, isFinish ? 1.38 : 0.95),
    goldMat
  )
  trim.position.set(0, pillarH - (isFinish ? 0.42 : 0.02), 0)
  g.add(trim)

  if (isFinish) {
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.4, 1.35),
      new THREE.MeshBasicMaterial({ map: finishMap, side: THREE.DoubleSide })
    )
    banner.position.set(0, pillarH + 0.35, 0.68)
    g.add(banner)

    const topCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat)
    topCrest.position.set(0, pillarH + 1.95, 0)
    g.add(topCrest)
  } else {
    const glowBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.14, 0.92), lightMat)
    glowBar.position.set(0, pillarH - 0.12, 0)
    g.add(glowBar)
  }

  return g
}

/**
 * Builds a composite golden collectible star crystal with orbiting halo ring.
 */
export function buildStarPickup(
  gemMat: THREE.Material,
  ringMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group()
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), gemMat)
  core.scale.set(1, 1.25, 0.58)
  core.position.y = 1.15
  g.add(core)

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.075, 8, 22), ringMat)
  ring.rotation.x = Math.PI / 3
  ring.position.y = 1.15
  g.add(ring)

  const base = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.58, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffd452,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  )
  base.rotation.x = -Math.PI / 2
  base.position.y = 0.04
  g.add(base)

  return g
}

/**
 * Builds a composite energy barrier hazard pylon pair across one lane.
 */
export function buildBarrierHazard(
  postMat: THREE.Material,
  barMat: THREE.Material,
  capMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group()
  const postGeo = new THREE.CylinderGeometry(0.14, 0.2, 1.35, 8)
  const capGeo = new THREE.SphereGeometry(0.18, 8, 8)

  for (const sx of [-1.02, 1.02]) {
    const post = new THREE.Mesh(postGeo, postMat)
    post.position.set(sx, 0.68, 0)
    g.add(post)

    const cap = new THREE.Mesh(capGeo, capMat)
    cap.position.set(sx, 1.4, 0)
    g.add(cap)
  }

  const barTop = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 0.16), barMat)
  barTop.position.set(0, 1.02, 0)
  g.add(barTop)

  const barBot = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.18, 0.16), barMat)
  barBot.position.set(0, 0.52, 0)
  g.add(barBot)

  return g
}
