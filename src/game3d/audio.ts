// Lightweight procedural Web Audio synthesizer for 3D Royal Star Race

class RaceAudio {
  private ctx: AudioContext | null = null
  public muted = false

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      this.ctx = new AC()
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0
  ) {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(vol, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + dur + 0.02)
  }

  countdownTick(final = false) {
    this.tone(final ? 880 : 520, final ? 1175 : 520, final ? 0.24 : 0.1, 'triangle', 0.09)
  }

  raceGo() {
    this.tone(523.25, 659.25, 0.18, 'triangle', 0.11, 0)
    this.tone(659.25, 783.99, 0.22, 'triangle', 0.11, 0.09)
    this.tone(1046.5, 1046.5, 0.42, 'sine', 0.12, 0.18)
  }

  laneShift() {
    this.tone(240, 340, 0.06, 'sine', 0.04)
  }

  starPickup() {
    this.tone(880, 1320, 0.11, 'sine', 0.08, 0)
    this.tone(1320, 1760, 0.14, 'triangle', 0.07, 0.05)
  }

  boost() {
    this.tone(180, 620, 0.28, 'sawtooth', 0.05, 0)
    this.tone(360, 960, 0.24, 'triangle', 0.06, 0.04)
  }

  hit() {
    this.tone(160, 65, 0.22, 'sawtooth', 0.075, 0)
  }

  finish(win: boolean) {
    if (win) {
      ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        this.tone(f, f, 0.28, 'triangle', 0.1, i * 0.1)
      )
    } else {
      ;[392, 493.88, 587.33].forEach((f, i) =>
        this.tone(f, f, 0.26, 'sine', 0.085, i * 0.11)
      )
    }
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}

export const raceAudio = new RaceAudio()
