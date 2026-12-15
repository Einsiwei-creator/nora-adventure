import { lines } from './voices'

// One voice at a time. The score, effects and voice share one mixer and limiter.
export function chants(sound) {
  const available = lines.length === 4
  let enabled = available
  try {
    enabled = available && localStorage.getItem('vale.voice') !== 'off'
  } catch {}
  const buffers = []
  let current
  function stop() {
    if (!current) return
    const { source, volume } = current
    current = undefined
    const now = source.context.currentTime
    volume.gain.cancelScheduledValues(now)
    volume.gain.setValueAtTime(volume.gain.value, now)
    volume.gain.linearRampToValueAtTime(0, now + 0.036)
    source.stop(now + 0.04)
  }
  function say(id) {
    stop()
    const bus = sound.bus
    if (!bus || !enabled || !lines[id]) return
    const ctx = bus.context
    if (!buffers[id]) {
      const bytes = atob(lines[id])
      const clip = ctx.createBuffer(1, bytes.length / 2, 24000)
      const channel = clip.getChannelData(0)
      for (let i = 0; i < channel.length; i++) {
        const word = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8)
        channel[i] = ((word << 16) >> 16) / 32768
      }
      buffers[id] = clip
    }
    const source = ctx.createBufferSource(),
      volume = ctx.createGain()
    source.buffer = buffers[id]
    volume.gain.value = 1.12
    source.connect(volume).connect(bus)
    source.onended = () => {
      source.disconnect()
      volume.disconnect()
      if (current?.source === source) current = undefined
    }
    current = { source, volume }
    source.start()
  }
  function toggle() {
    enabled = available && !enabled
    if (!enabled) stop()
    try {
      localStorage.setItem('vale.voice', enabled ? 'on' : 'off')
    } catch {}
    return enabled
  }
  return {
    available,
    say,
    stop,
    get enabled() {
      return enabled
    },
    toggle,
  }
}
