export function audio() {
  let ctx,
    mix,
    chant,
    enabled = true,
    buffer
  function start() {
    if (!enabled) return
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' })
      const limit = ctx.createDynamicsCompressor()
      mix = ctx.createGain()
      mix.gain.value = 0.58
      limit.threshold.value = -14
      limit.ratio.value = 4
      limit.knee.value = 10
      limit.attack.value = 0.003
      limit.release.value = 0.17
      mix.connect(limit)
      limit.connect(ctx.destination)
      buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
      const v = buffer.getChannelData(0)
      for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') void ctx.resume()
  }
  function tone(bus, hz, end, vol, attack, life, delay = 0, kind = 'sine') {
    const c = ctx,
      a = c.currentTime + delay,
      o = c.createOscillator(),
      e = c.createGain()
    o.type = kind
    o.frequency.setValueAtTime(hz, a)
    o.frequency.exponentialRampToValueAtTime(end, a + life)
    e.gain.setValueAtTime(0.0001, a)
    e.gain.exponentialRampToValueAtTime(vol, a + attack)
    e.gain.exponentialRampToValueAtTime(0.0001, a + life)
    o.connect(e)
    e.connect(bus)
    o.start(a)
    o.stop(a + life + 0.02)
  }
  function noise(bus, peak, tail, attack, life, vol, delay = 0, q = 0, pan = 0) {
    const c = ctx,
      a = c.currentTime + delay,
      o = c.createBufferSource(),
      f = c.createBiquadFilter(),
      e = c.createGain()
    f.type = q ? 'bandpass' : 'lowpass'
    f.Q.value = q || 0.7
    f.frequency.setValueAtTime(peak, a)
    f.frequency.exponentialRampToValueAtTime(tail, a + life)
    o.buffer = buffer
    o.loop = true
    o.connect(f)
    f.connect(e)
    if (pan) {
      const panner = c.createStereoPanner()
      panner.pan.value = pan
      e.connect(panner).connect(bus)
    } else e.connect(bus)
    e.gain.setValueAtTime(0.00001, a)
    e.gain.linearRampToValueAtTime(vol, a + attack)
    e.gain.exponentialRampToValueAtTime(0.0001, a + life)
    o.start(a, Math.random())
    o.stop(a + life + 0.03)
  }
  function cancel() {
    if (chant && ctx) {
      chant.gain.setTargetAtTime(0, ctx.currentTime, 0.035)
      chant = undefined
    }
  }
  // Each spell has its own continuous pressure build, a short transient and
  // an acoustic tail. All pre-impact layers share the same cancellable bus.
  function begin() {
    invoke(0)
  }
  function invoke(id) {
    if (!ctx || !enabled) return
    cancel()
    const c = (chant = ctx.createGain())
    c.connect(mix)
    const duration = [2.35, 1.19, 1.06, 1.32][id]
    noise(c, 1540, 104, 0.028, 0.49, 0.41)
    noise(c, 110, 490, 0.13, 0.87, 1.22)
    noise(c, 105, 820, duration * 0.93, duration + 0.21, 0.89)
    for (const side of [-1, 1]) {
      const width = side * 0.52
      if (id === 0) {
        noise(c, 123, 2110, 1.76, 2.66, 0.52, 0, 1.58, width)
        noise(c, 2450, 141, 0.56, 0.83, 1.14, 1.51, 1.37, width)
        noise(c, 450, 3100, 1.25, 1.61, 0.27, 0.76, 1.26, width)
      } else if (id === 1) {
        noise(c, 778, 4930, 0.96, 1.34, 0.24, 0, 2.9, width)
        noise(c, 1850, 390, 0.36, 0.74, 0.33, 0.47, 2.2, width)
      } else if (id === 2) {
        noise(c, 234, 3720, 0.7, 1.18, 0.51, 0.023, 1.87, width)
        noise(c, 1150, 95, 0.16, 0.69, 1, 0.23, 1.85, -width)
      } else {
        noise(c, 2180, 890, 0.76, 1.62, 0.29, 0, 3.4, width)
        noise(c, 446, 1060, 1.22, 1.57, 0.27, 0, 3.9, -width)
      }
    }
    if (id === 0) {
      tone(c, 68, 33, 0.35, 0.17, 1.5)
      tone(c, 38, 76, 0.24, 2.07, 2.49, 0, 'triangle')
      for (let i = 0; i < 23; i++)
        noise(
          c,
          2000 + Math.random() * 5300,
          300,
          0.003,
          0.04 + Math.random() * 0.092,
          0.18,
          Math.random() * 2.23,
          1,
          Math.random() - 0.5,
        )
    }
  }
  function finish(id) {
    cancel()
    if (!ctx || !enabled) return
    if (id === 1) {
      noise(mix, 9140, 613, 0.008, 0.56, 0.87)
      noise(mix, 1630, 140, 0.061, 1.72, 1.11)
      tone(mix, 148, 41, 0.71, 0.016, 0.91)
      for (let i = 0; i < 21; i++)
        noise(
          mix,
          3000 + Math.random() * 9100,
          730,
          0.004,
          0.088 + Math.random() * 0.21,
          0.49,
          0.044 + Math.random() ** 2 * 0.91,
          1 + Math.random() * 4,
          Math.random() * 1.6 - 0.8,
        )
    } else if (id === 2) {
      noise(mix, 580, 6800, 0.094, 0.37, 0.97, 0, 1.65, -0.63)
      noise(mix, 8900, 291, 0.027, 1.13, 0.93, 0.09, 1.35, 0.64)
      noise(mix, 538, 94, 0.068, 1.86, 1.28, 0.14)
      tone(mix, 173, 39, 0.45, 0.01, 0.69, 0.048, 'triangle')
    } else {
      noise(mix, 886, 160, 0.11, 1.65, 1.12)
      noise(mix, 980, 4920, 0.36, 2.72, 0.39, 0, 1.5, 0.39)
      noise(mix, 2840, 850, 0.45, 2.8, 0.32, 0, 2.2, -0.39)
      for (let i = 0; i < 18; i++)
        noise(
          mix,
          900 + Math.random() * 2300,
          1830,
          0.03,
          0.15 + Math.random() * 0.32,
          0.19,
          0.1 + Math.random() * 1.21,
          3.4,
          Math.random() * 1.6 - 0.8,
        )
    }
  }
  function boom() {
    cancel()
    if (!ctx || !enabled) return
    tone(mix, 133, 28, 0.82, 0.013, 0.91)
    tone(mix, 62, 26, 0.56, 0.071, 2.09, 0.027, 'triangle')
    noise(mix, 6800, 139, 0.004, 0.63, 0.89)
    noise(mix, 730, 48, 0.046, 3.92, 2.68, 0.021)
    noise(mix, 2310, 110, 0.156, 2.7, 0.71, 0.061)
    for (const s of [-1, 1]) {
      noise(mix, 540, 73, 0.113, 2.61, 0.91, 0.37 + s * 0.066, 0, s * 0.8)
      noise(mix, 1410, 230, 0.029, 0.87, 0.55, 0.21 + s * 0.09, 1.35, s * 0.76)
    }
    for (let i = 0; i < 32; i++)
      noise(
        mix,
        440 + Math.random() * 2310,
        110,
        0.006,
        0.1 + Math.random() * 0.29,
        0.41 / (1 + i * 0.043),
        0.22 + Math.random() ** 2 * 1.84,
        0,
        Math.random() * 1.52 - 0.76,
      )
  }
  return {
    get bus() {
      return enabled && ctx ? mix : undefined
    },
    get enabled() {
      return enabled
    },
    start,
    begin,
    cancel,
    boom,
    invoke,
    lift() {
      if (!ctx || !enabled) return
      noise(mix, 230, 2400, 0.12, 0.72, 0.23)
      tone(mix, 170, 540, 0.46, 0.11, 0.069)
    },
    impact() {
      if (!ctx || !enabled) return
      noise(mix, 740, 110, 0.002, 0.21, 0.46)
      tone(mix, 138, 38, 0.14, 0.004, 0.22)
    },
    swipe(level) {
      if (!ctx || !enabled) return
      noise(mix, 1660, 580, 0.013, 0.21 + 0.13 * level, 0.31 + 0.09 * level)
      tone(mix, 410, 146, 0.17 + 0.07 * level, 0.012, 0.17 + 0.14 * level)
      if (level > 0) noise(mix, 380, 66, 0.009, 0.54, 0.44, 0.06)
    },
    finish,
    toggle() {
      enabled = !enabled
      if (enabled) start()
      if (ctx) {
        mix.gain.setTargetAtTime(enabled ? 0.58 : 0, ctx.currentTime, 0.025)
        if (!enabled) cancel()
      }
    },
  }
}
