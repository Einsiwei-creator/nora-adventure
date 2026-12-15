// Accept physical keys, keyboard layouts, IME events, arrows and the on-screen pad.
// Pointer keys and hardware keys stay separate so releasing one never cancels the other.
const arrows = {
  ArrowUp: 'KeyW',
  ArrowDown: 'KeyS',
  ArrowLeft: 'KeyA',
  ArrowRight: 'KeyD',
}
function keyOf(e) {
  let code = e.code || ''
  if (!code || code === 'Unidentified') {
    const ch = e.key?.length === 1 ? e.key.toUpperCase() : String.fromCharCode(e.keyCode)
    const legacy = {
      37: 'ArrowLeft',
      38: 'ArrowUp',
      39: 'ArrowRight',
      40: 'ArrowDown',
      32: 'Space',
      27: 'Escape',
      9: 'Tab',
      16: 'ShiftLeft',
      17: 'ControlLeft',
    }
    code =
      legacy[e.keyCode] ||
      (/^[A-Z]$/.test(ch)
        ? 'Key' + ch
        : /^[0-9]$/.test(ch)
          ? 'Digit' + ch
          : e.key === 'Shift'
            ? 'ShiftLeft'
            : e.key === 'Control'
              ? 'ControlLeft'
              : e.key === ' '
                ? 'Space'
                : e.key)
  }
  return code
}
export function controls(canvas, modal, hotkey, blocked = () => false, released = () => {}) {
  const tap = new Map()
  const pressed = new Set()
  const physical = new Set(),
    last = new Map()
  // The native host sends transitions only for foreground movement controls.
  const host = window.chrome?.webview
  const map = {
    87: 'KeyW',
    65: 'KeyA',
    83: 'KeyS',
    68: 'KeyD',
    37: 'ArrowLeft',
    38: 'ArrowUp',
    39: 'ArrowRight',
    40: 'ArrowDown',
    16: 'ShiftLeft',
    17: 'ControlLeft',
    32: 'Space',
  }
  host?.addEventListener('message', ({ data }) => {
    if (data === 'clear') {
      pressed.clear()
      clear()
      return
    }
    const code = map[data.slice(1)]
    if (!code || modal.open || blocked()) return
    const move = arrows[code] || code
    if (data[0] === '+') {
      cruise = prevTap = ''
      if (move === 'Space' && !held.has(move) && !physical.has(code)) hotkey(move)
      if (!held.has(code)) buffer(move)
      physical.add(code)
    } else {
      physical.delete(code)
      held.delete(code)
      last.set(move, performance.now())
    }
    mark()
  })
  let cruise = '',
    prevTap = '',
    stamp = 0
  const held = new Set(),
    fingers = new Map()
  const pad = Array.from(document.querySelectorAll('[data-step]'))
  const down = (code) =>
    cruise === code ||
    (tap.get(code) ?? 0) > 0 ||
    physical.has(code) ||
    held.has(code) ||
    Object.keys(arrows).some((a) => arrows[a] === code && (held.has(a) || physical.has(a))) ||
    Array.from(fingers.values()).includes(code)
  function mark() {
    for (const b of pad) b.classList.toggle('pressed', down(b.dataset.step))
  }
  function focus() {
    if (!modal.open) canvas.focus({ preventScroll: true })
  }
  function buffer(code) {
    if (/^Key[WASD]$/.test(code)) {
      tap.delete({ KeyA: 'KeyD', KeyD: 'KeyA', KeyW: 'KeyS', KeyS: 'KeyW' }[code])
      tap.set(code, 0.085)
    }
  }
  function tick(dt) {
    if (!tap.size) return
    for (const [k, v] of tap)
      if (v > dt) tap.set(k, v - dt)
      else tap.delete(k)
    mark()
  }
  function clear() {
    physical.clear()
    cruise = prevTap = ''
    tap.clear()
    held.clear()
    fingers.clear()
    mark()
  }
  canvas.tabIndex = 0
  canvas.addEventListener('pointerdown', focus, true)
  modal.addEventListener('close', focus)
  for (const b of pad) {
    b.addEventListener('pointerdown', (e) => {
      if (modal.open || blocked()) return
      cruise = prevTap = ''
      e.preventDefault()
      focus()
      fingers.set(e.pointerId, b.dataset.step)
      buffer(b.dataset.step)
      mark()
    })
    const end = (e) => {
      fingers.delete(e.pointerId)
      mark()
    }
    b.addEventListener('pointerleave', end)
    b.addEventListener('lostpointercapture', end)
    b.addEventListener('pointercancel', end)
    b.addEventListener('pointerup', end)
  }
  window.addEventListener(
    'keydown',
    (e) => {
      const code = keyOf(e)
      const duplicate = pressed.has(code)
      pressed.add(code)
      if (duplicate && /^(Digit|Numpad)[1234]$/.test(code)) return
      if (/^Key[WASD]$|^Arrow/.test(code)) cruise = prevTap = ''
      if (modal.open) {
        if ((code === 'KeyH' || code === 'Escape') && !e.repeat) {
          e.preventDefault()
          hotkey('KeyH')
        }
        return
      }
      if (e.altKey || e.metaKey || blocked()) return
      const move = /^Key[WASDQE]$|^Arrow|^Shift|^Control/.test(code)
      if (!move && !/^Key[VCRFMHLXGPT]|^Digit[1234]|^Numpad[1234]|^Space$|^Tab$|^Escape$/.test(code)) return
      e.preventDefault()
      if (code === 'Escape') {
        if (e.repeat) return
        clear()
        hotkey(code)
        return
      }
      const previous = held.has(code)
      held.add(code)
      if (move) {
        if (!previous) buffer(arrows[code] || code)
        mark()
        return
      }
      if (!previous && !physical.has(code) && !e.repeat) hotkey(code)
    },
    true,
  )
  // Some input bridges forward only WM_KEYUP with a legacy VK code. Remember
  // paired downs separately even when a reset/dialog clears movement mid-press.
  window.addEventListener(
    'keyup',
    (e) => {
      const code = keyOf(e),
        paired = pressed.delete(code)
      held.delete(code)
      if (/^(Digit|Numpad)[1234]$/.test(code)) {
        if (paired) released(code)
        return
      }
      if (
        !paired &&
        !blocked() &&
        !physical.has(code) &&
        performance.now() - (last.get(arrows[code] || code) ?? -999) > 120 &&
        !e.metaKey &&
        !e.altKey &&
        !e.ctrlKey
      ) {
        const k = arrows[code] || code
        if (!modal.open && /^Key[WASD]$/.test(k)) {
          const now = performance.now()
          tap.clear()
          if (cruise === k) cruise = prevTap = ''
          else if (prevTap === k && now - stamp < 550) {
            cruise = k
            prevTap = ''
          } else {
            cruise = ''
            tap.set(k, 0.25)
            prevTap = k
            stamp = now
          }
        } else if (
          (!modal.open || k === 'KeyH') &&
          /^(Key[VCRFMHLXGPT]|Digit[1234]|Numpad[1234]|Escape|Space|Tab)$/.test(k)
        ) {
          hotkey(k.replace('Numpad', 'Digit'))
          if (k === 'Space') tap.set(k, 0.32)
        }
      }
      mark()
    },
    true,
  )
  window.addEventListener('blur', () => {
    clear()
    pressed.clear()
  })
  document.addEventListener('visibilitychange', clear)
  focus()
  return {
    has: down,
    clear,
    focus,
    tick,
    get cruising() {
      return !!cruise
    },
  }
}
