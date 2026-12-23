import * as THREE from 'three'

export interface TrackTextures {
  roadMap: THREE.CanvasTexture
  roadRoughness: THREE.CanvasTexture
  finishMap: THREE.CanvasTexture
  startMap: THREE.CanvasTexture
  boostMap: THREE.CanvasTexture
  shadowMap: THREE.CanvasTexture
  dispose: () => void
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

export function createTrackTextures(maxAnisotropy: number): TrackTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy))

  // 1. Road surface (4-lane luxury royal obsidian asphalt with subtle violet chevrons & gold curbs)
  const [roadCanvas, rCtx] = makeCanvas(512, 512)
  rCtx.fillStyle = '#18102a'
  rCtx.fillRect(0, 0, 512, 512)

  // Subtle asphalt grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512
    const y = (i * 197 + Math.floor(i / 7) * 31) % 512
    const v = 22 + ((i * 13) % 24)
    rCtx.fillStyle = `rgb(${v}, ${Math.max(12, v - 8)}, ${v + 18})`
    rCtx.fillRect(x, y, 2, 2)
  }

  // Soft sheen band per lane center
  const lanePx = [512 * 0.219, 512 * 0.406, 512 * 0.594, 512 * 0.781]
  lanePx.forEach(cx => {
    const grad = rCtx.createLinearGradient(cx - 38, 0, cx + 38, 0)
    grad.addColorStop(0, 'rgba(139,92,246,0)')
    grad.addColorStop(0.5, 'rgba(167,139,250,0.08)')
    grad.addColorStop(1, 'rgba(139,92,246,0)')
    rCtx.fillStyle = grad
    rCtx.fillRect(cx - 38, 0, 76, 512)

    // Subtle directional chevron arrows inside each lane
    rCtx.strokeStyle = 'rgba(255,212,82,0.12)'
    rCtx.lineWidth = 4
    for (const cy of [128, 384]) {
      rCtx.beginPath()
      rCtx.moveTo(cx - 18, cy + 16)
      rCtx.lineTo(cx, cy - 8)
      rCtx.lineTo(cx + 18, cy + 16)
      rCtx.stroke()
    }
  })

  // Gold side shoulder curbs
  const edgeW = 24
  rCtx.fillStyle = '#2b164e'
  rCtx.fillRect(0, 0, edgeW, 512)
  rCtx.fillRect(512 - edgeW, 0, edgeW, 512)
  for (let y = 0; y < 512; y += 64) {
    rCtx.fillStyle = '#f6c23e'
    rCtx.fillRect(6, y, 10, 34)
    rCtx.fillRect(512 - 16, y, 10, 34)
  }

  // Crisp inner lane divider dashes
  rCtx.fillStyle = 'rgba(226, 212, 255, 0.42)'
  const dividers = [512 * 0.3125, 512 * 0.5, 512 * 0.6875]
  dividers.forEach((dx, idx) => {
    rCtx.fillStyle = idx === 1 ? 'rgba(255, 212, 82, 0.62)' : 'rgba(216, 198, 255, 0.36)'
    for (let y = 0; y < 512; y += 64) {
      rCtx.fillRect(dx - (idx === 1 ? 3 : 2), y + 8, idx === 1 ? 6 : 4, 34)
    }
  })

  const roadMap = new THREE.CanvasTexture(roadCanvas)
  roadMap.wrapS = THREE.RepeatWrapping
  roadMap.wrapT = THREE.RepeatWrapping
  roadMap.repeat.set(1, 56)
  roadMap.colorSpace = THREE.SRGBColorSpace
  roadMap.anisotropy = aniso

  // 2. Road roughness map (slight lane polish vs rougher shoulder)
  const [roughCanvas, rgCtx] = makeCanvas(256, 256)
  rgCtx.fillStyle = '#9c9c9c' // ~0.61 roughness
  rgCtx.fillRect(0, 0, 256, 256)
  rgCtx.fillStyle = '#5c5c5c' // slicker racing lanes
  rgCtx.fillRect(28, 0, 200, 256)
  for (let i = 0; i < 800; i++) {
    const x = (i * 59) % 256
    const y = (i * 113) % 256
    rgCtx.fillStyle = i % 2 === 0 ? '#787878' : '#4f4f4f'
    rgCtx.fillRect(x, y, 3, 6)
  }
  const roadRoughness = new THREE.CanvasTexture(roughCanvas)
  roadRoughness.wrapS = THREE.RepeatWrapping
  roadRoughness.wrapT = THREE.RepeatWrapping
  roadRoughness.repeat.set(1, 56)
  roadRoughness.anisotropy = aniso

  // 3. Checkered finish line banner
  const [finCanvas, fCtx] = makeCanvas(512, 128)
  const sq = 32
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      const even = (x / sq + y / sq) % 2 === 0
      fCtx.fillStyle = even ? '#fff7d6' : '#120724'
      fCtx.fillRect(x, y, sq, sq)
    }
  }
  fCtx.strokeStyle = '#ffc52e'
  fCtx.lineWidth = 8
  fCtx.strokeRect(4, 4, 504, 120)
  const finishMap = new THREE.CanvasTexture(finCanvas)
  finishMap.colorSpace = THREE.SRGBColorSpace
  finishMap.anisotropy = aniso

  // 4. Starting grid markings
  const [startCanvas, sCtx] = makeCanvas(512, 128)
  sCtx.clearRect(0, 0, 512, 128)
  lanePx.forEach(cx => {
    sCtx.strokeStyle = '#ffd452'
    sCtx.lineWidth = 8
    sCtx.beginPath()
    sCtx.moveTo(cx - 32, 36)
    sCtx.lineTo(cx - 32, 14)
    sCtx.lineTo(cx + 32, 14)
    sCtx.lineTo(cx + 32, 36)
    sCtx.stroke()
    sCtx.fillStyle = 'rgba(255,212,82,0.18)'
    sCtx.fillRect(cx - 28, 18, 56, 86)
  })
  const startMap = new THREE.CanvasTexture(startCanvas)
  startMap.colorSpace = THREE.SRGBColorSpace
  startMap.anisotropy = aniso

  // 5. Boost pad chevron texture
  const [boostCanvas, bCtx] = makeCanvas(256, 256)
  bCtx.fillStyle = '#0e283a'
  bCtx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 3; i++) {
    const y = 30 + i * 76
    const grad = bCtx.createLinearGradient(0, y, 0, y + 60)
    grad.addColorStop(0, '#ffe478')
    grad.addColorStop(0.5, '#38bdf8')
    grad.addColorStop(1, '#7c3aed')
    bCtx.fillStyle = grad
    bCtx.beginPath()
    bCtx.moveTo(32, y + 54)
    bCtx.lineTo(128, y)
    bCtx.lineTo(224, y + 54)
    bCtx.lineTo(224, y + 26)
    bCtx.lineTo(128, y - 24)
    bCtx.lineTo(32, y + 26)
    bCtx.closePath()
    bCtx.fill()
  }
  const boostMap = new THREE.CanvasTexture(boostCanvas)
  boostMap.colorSpace = THREE.SRGBColorSpace
  boostMap.anisotropy = aniso

  // 6. Soft radial contact shadow decal
  const [shCanvas, shCtx] = makeCanvas(128, 128)
  const sg = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60)
  sg.addColorStop(0, 'rgba(3, 1, 10, 0.78)')
  sg.addColorStop(0.55, 'rgba(3, 1, 10, 0.42)')
  sg.addColorStop(1, 'rgba(3, 1, 10, 0)')
  shCtx.fillStyle = sg
  shCtx.fillRect(0, 0, 128, 128)
  const shadowMap = new THREE.CanvasTexture(shCanvas)

  return {
    roadMap,
    roadRoughness,
    finishMap,
    startMap,
    boostMap,
    shadowMap,
    dispose() {
      roadMap.dispose()
      roadRoughness.dispose()
      finishMap.dispose()
      startMap.dispose()
      boostMap.dispose()
      shadowMap.dispose()
    },
  }
}
