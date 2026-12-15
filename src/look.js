// Pure conversion from canvas-local CSS pixel deltas to camera angles.
// Never warp the cursor or change the operating system's pointer settings.
export function mouseSettings() {
  const byId = (id) => document.getElementById(id)
  const get = (id) => byId(id)
  const turn = get('turn'),
    vertical = get('vertical'),
    focus = get('focusSpeed')
  const inputs = [turn, vertical, focus]
  const presets = [
    [120, 45, 50],
    [180, 60, 65],
    [270, 75, 80],
  ]
  const options = Array.from(document.querySelectorAll('#presets button'))
  let scale = 0,
    v = 1,
    ads = 1
  const key = 'vale.look.v3'
  try {
    const previous = localStorage.getItem(key)
    const cfg = JSON.parse(previous || 'null')
    if (!previous && Array.isArray(cfg)) cfg[1] = Math.min(cfg[1], 60)
    if (Array.isArray(cfg) && cfg.length === 3 && cfg.every(Number.isFinite))
      inputs.forEach((el, i) => (el.value = String(cfg[i])))
  } catch {}
  function refresh() {
    scale = (turn.valueAsNumber * Math.PI) / 180 / Math.max(1, innerWidth)
    v = Math.min(vertical.valueAsNumber * 0.01, (105 * Math.PI) / 180 / (scale * Math.max(1, innerHeight)))
    ads = focus.valueAsNumber * 0.01
    byId('turnValue').textContent = turn.value + '°'
    byId('verticalValue').textContent = vertical.value + '%'
    byId('focusValue').textContent = focus.value + '%'
    const px = (2 * Math.PI) / scale
    byId('pixels').textContent =
      '360°　' +
      Math.round(px).toLocaleString('zh-CN') +
      ' px　 ·　聚焦 ' +
      Math.round(px / ads).toLocaleString('zh-CN') +
      ' px　 ·　纵向 ' +
      Math.round((scale * v * innerHeight * 180) / Math.PI) +
      '°'
    options.forEach((b, i) =>
      b.setAttribute('aria-pressed', String(presets[i].every((n, j) => n === inputs[j].valueAsNumber))),
    )
  }
  const save = () => {
    refresh()
    try {
      localStorage.setItem(key, JSON.stringify(inputs.map((el) => el.valueAsNumber)))
    } catch {}
  }
  options.forEach(
    (b, i) =>
      (b.onclick = () => {
        presets[i].forEach((n, j) => (inputs[j].value = String(n)))
        save()
      }),
  )
  inputs.forEach((el) => (el.oninput = save))
  addEventListener('resize', refresh)
  refresh()
  const tabs = [...document.querySelectorAll('#guide .switches button[aria-controls]')]
  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected
      byId(tab.getAttribute('aria-controls')).hidden = !active
      tab.setAttribute('aria-pressed', String(active))
    }
  }
  tabs.forEach(tab => { tab.onclick = () => selectTab(tab) })
  selectTab(byId('tuneTab'))
  return {
    rate(scope) {
      return scale * (1 + (ads - 1) * scope)
    },
    get vertical() {
      return v
    },
    get zoomSpeed() {
      return ads
    },
  }
}

// Charge against one budget per frame, not per DOM event. A batch delivered
// after a stall cannot pile up turns, and no excess is replayed on later frames.
export function pitchLimiter() {
  const degree = Math.PI / 180
  let remaining = 6 * degree
  return {
    frame(seconds) {
      remaining = degree * Math.min(9, Math.max(2, seconds * 330))
    },
    consume(pixels, rate) {
      if (!Number.isFinite(pixels) || Math.abs(pixels) > innerHeight * 0.34) return 0
      const amount = Math.sign(pixels) * Math.min(Math.abs(pixels) * rate, remaining)
      remaining = Math.max(0, remaining - Math.abs(amount))
      return amount
    },
  }
}
