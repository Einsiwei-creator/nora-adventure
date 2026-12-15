import { createGraphics, loadFailure } from './graphics'
import './style.css'
import './story.css'
import './edition.css'
import { radar } from './radar'
import { chants } from './chant'
import { arts } from './arts'
import { journey } from './journey'
import { mouseSettings, pitchLimiter } from './look'
import { controls } from './input'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { V, pi, clamp, sin, cos, max, min, smooth } from './util'
import { landscape, sea } from './land'
import { weather } from './sky'
import { lens } from './portrait'
import { fauna } from './fauna'
import { loadProps } from './props'
import { village } from './ruins'
import { mage } from './hero'
import { elements, spells, palette } from './elements'
import { magic } from './astral'

const $ = (id) => document.getElementById(id)
const view = $('world'),
  help = $('guide')
let nt = 0
function notify(s) {
  $('notice').textContent = s
  $('notice').style.opacity = '1'
  clearTimeout(nt)
  nt = window.setTimeout(() => ($('notice').style.opacity = '0'), 1600)
}
async function start() {
  const { renderer, gpu, software, tune, portraitQuality } = createGraphics(view, $('gpu'))
  const camera = new T.PerspectiveCamera(57, 1, 0.085, 285),
    scene = new T.Scene()
  scene.add(camera)
  if (software) {
    $('load').querySelector('p').textContent = '正在以兼容模式进入诺拉大陆'
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }
  function resize() {
    camera.aspect = innerWidth / Math.max(1, innerHeight)
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  resize()
  await R.init()
  const time = { value: 0 },
    sky = weather(scene, camera, time, software),
    land = landscape(scene, time, software),
    town = village(scene, land, await loadProps(scene)),
    [girl, wild, world] = await Promise.all([
      mage(scene),
      fauna(scene, land, town),
      journey(scene, land, town),
    ]),
    actors = new T.Group(),
    effect = arts(scene)
  actors.add(girl.root)
  scene.add(actors)
  camera.add(girl.fp)
  let choosing = true
  const mini = radar(land)
  const draw = lens(renderer, scene, camera, actors, software)
  const atlas = $('atlas'),
    result = $('result')
  const paused = () => choosing || atlas.open || result.open
  const native = window.chrome?.webview
  let session = false,
    inspecting = false,
    previousSlot = 0,
    previousFirst = false,
    previousFacing = 0,
    savedPortraitZoom = 1
  const idleLabel = () => '长按 1 – 4 施法'
  let skillKey = '',
    skillWait = 0
  const cooldowns = [0, 0, 0, 0]
  let recovery = 0
  let health = 100,
    hurt = 0,
    iframes = 0,
    lights = 0,
    heavies = 0,
    score = 0
  let swing = 0,
    recoil = 0,
    heldAt = 0,
    held = false,
    requestPending = false,
    lockWanted = false,
    lockAttempt = 0,
    lockTimer = 0
  const contact = new V()
  let tracked
  const firstStrike = new V()
  const center = new T.Vector2()
  const pending = []
  let interval = 0
  const fx = magic(scene, camera, land, town),
    arcana = elements(scene, land, town, fx.sound, fx.light)
  const voice = chants(fx.sound)
  const spellDir = new V()
  let focusTarget
  let selected = 0,
    casting = 0,
    auto = false,
    stuck = 0
  const destination = new V(),
    slotButtons = Array.from(document.querySelectorAll('#choices button'))
  function select(id) {
    if (charging || held || skillKey) release()
    selected = id
    girl.tint(palette[id])
    slotButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === id)))
    $('spellname').textContent = spells[id].name
    if (!active) $('action').textContent = idleLabel()
  }
  // One physical source owns a cast. A stale key-up cannot cancel a newer spell.
  function startSkill(id, source) {
    if (paused() || help.open || portrait || reposition || !session || skillKey === source) return
    if (!free && document.pointerLockElement !== view) {
      beginLook()
      return
    }
    select(id)
    fx.sound.start()
    skillKey = source
    skillWait = 0
    auto = false
  }
  function endSkill(source) {
    if (skillKey === source) release()
  }
  slotButtons.forEach((b, i) => {
    b.addEventListener('pointerdown', (e) => {
      if (e.button || !free) return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      startSkill(i, 'pad-' + e.pointerId)
    })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      b.addEventListener(event, (e) => endSkill('pad-' + e.pointerId))
    b.onclick = (e) => {
      if (e.detail === 0 && !skillKey && !charging) select(i)
      keys.focus()
    }
  })
  const pointer = new T.Vector2(),
    player = new V(),
    vel = new V(),
    target = new V()
  const ray = new T.Raycaster(),
    forward = new V(),
    right = new V(),
    dir = new V(),
    head = new V()
  const aim = $('aim'),
    progress = $('progress')
  let yaw = 0,
    pitch = 0.066,
    zoom = 4.03,
    drag = false,
    precision = false,
    scope = 0,
    free = false,
    airborne = 0,
    floating = 0,
    stride = 0,
    sprint = 0,
    visualY = NaN,
    nearView = false,
    clearTime = 0,
    exposure = 0,
    boomLength = 4.5,
    px = 0,
    py = 0,
    flight = false,
    first = false,
    grounded = true,
    active = false,
    walk = 0,
    age = 99,
    charging = false,
    cast = 0,
    charge = 0,
    moveTime = 0,
    shake = 0
  let portraitZoom = 0.724,
    orbit = 0,
    portrait = false,
    framing = 0,
    tracking = false,
    reposition = false,
    fps = 60,
    frames = 0,
    elapsed = 0,
    casts = 0
  const sensitivity = mouseSettings(),
    tilt = pitchLimiter()
  let rebasing = false,
    centering = false
  function resetPointer() {
    rebasing = true
  }
  addEventListener('resize', resetPointer)
  addEventListener('focus', resetPointer)
  document.addEventListener('fullscreenchange', resetPointer)
  function hint() {
    $('look').textContent = free
      ? '右键拖动 · L 切换'
      : tracking
        ? '右键精瞄 · Esc 暂停'
        : 'H 灵敏度 · L 自由指针'
    $('enter').hidden = tracking || portrait || choosing
    $('enter').textContent = free ? 'L  锁定鼠标　·　右键拖动' : '点击画面锁定鼠标　·　L 自由操作'
    $('lockMenu').setAttribute('aria-pressed', String(!free))
    $('lockMenu').textContent = free ? '锁定鼠标并继续' : '继续并锁定鼠标'
    $('ui').classList.toggle('tracking', tracking)
    view.style.cursor = free ? 'crosshair' : tracking && !reposition ? 'none' : 'default'
  }
  // A hidden cursor always means the browser really holds the pointer.
  const locked = () => document.pointerLockElement === view
  const canLook = () => session && !free && !portrait && !help.open && !paused() && !document.hidden
  function stopLook() {
    tracking = lockWanted = requestPending = reposition = precision = false
    lockAttempt++
    clearTimeout(lockTimer)
    if (locked()) document.exitPointerLock()
    tracked = undefined
    resetPointer()
    hint()
  }
  function lockFailed(attempt) {
    if (attempt !== lockAttempt || locked() || !requestPending) return
    stopLook()
    if (canLook()) {
      free = true
      hint()
      notify('未取得鼠标锁定，可右键拖动视角，按 L 重试')
    }
  }
  function beginLook() {
    if (!canLook() || requestPending) return
    if (locked()) {
      tracking = lockWanted = true
      cursor()
      hint()
      return
    }
    if (!document.hasFocus()) {
      hint()
      return
    }
    if (!view.requestPointerLock) {
      free = true
      stopLook()
      notify('当前浏览器不支持锁定，请用右键拖动视角')
      return
    }
    const attempt = ++lockAttempt
    requestPending = lockWanted = true
    lockTimer = window.setTimeout(() => lockFailed(attempt), 1800)
    try {
      Promise.resolve(view.requestPointerLock()).catch(() => lockFailed(attempt))
    } catch {
      lockFailed(attempt)
    }
  }
  document.addEventListener('pointerlockerror', () => lockFailed(lockAttempt))
  document.addEventListener('pointerlockchange', () => {
    resetPointer()
    if (locked()) {
      if (!lockWanted || !canLook()) {
        stopLook()
        return
      }
      clearTimeout(lockTimer)
      requestPending = false
      tracking = true
      cursor()
      hint()
    } else if (tracking) {
      stopLook()
      if (session && !paused() && !portrait && !help.open) guide()
    }
  })
  function syncScreen() {
    const full = !!document.fullscreenElement
    for (const id of ['screenTitle', 'screenMenu']) {
      const b = $(id)
      b.setAttribute('aria-pressed', String(full))
      b.querySelector('span').textContent = full ? '退出全屏' : '全屏'
    }
    $('screenState').textContent = full ? '全屏' : '窗口'
  }
  function toggleScreen() {
    const failed = () => {
      $('screenState').textContent = '全屏受限，可用 F11'
      notify('浏览器未允许全屏，可在 Chrome 或 Edge 按 F11')
    }
    try {
      if (document.fullscreenElement) document.exitFullscreen().catch(failed)
      else if (document.documentElement.requestFullscreen)
        document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(failed)
      else failed()
    } catch {
      failed()
    }
  }
  let screenOptOut = false
  $('screenTitle').onclick = $('screenMenu').onclick = () => {
    screenOptOut = !!document.fullscreenElement
    toggleScreen()
  }
  $('lockMenu').onclick = () => {
    free = false
    resume()
  }
  document.addEventListener('fullscreenchange', syncScreen)
  addEventListener('keydown', (e) => {
    if (e.code === 'F10' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      if (!e.repeat) {
        screenOptOut = !!document.fullscreenElement
        toggleScreen()
      }
    }
  })
  syncScreen()
  function cursor(x = innerWidth * 0.5, y = innerHeight * 0.5) {
    pointer.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2)
    aim.style.left = pointer.x === 0 ? '50%' : x + 'px'
    aim.style.top = pointer.y === 0 ? '50%' : y + 'px'
  }
  function release() {
    skillKey = ''
    skillWait = 0
    if (charging) voice.stop()
    if (charging) {
      charging = false
      fx.cancel()
      arcana.clear()
      active = false
      $('action').textContent = idleLabel()
    }
    held = false
    charge = 0
  }
  function idle() {
    release()
    drag = false
    precision = false
    keys.clear()
    pending.length = 0
    tracked = undefined
    auto = false
    cursor()
  }
  function setFly(mode) {
    flight = mode
    $('fly').textContent = flight ? '降落' : '飞行'
    vel.y = 0
  }
  function reset(firstLoad = false) {
    idle()
    portrait = false
    framing = 0
    health = 100
    hurt = iframes = swing = recoil = interval = recovery = 0
    cooldowns.fill(0)
    if (!firstLoad) score = 0
    effect.reset()
    hint()
    airborne = floating = stride = sprint = exposure = scope = moveTime = 0
    nearView = false
    visualY = NaN
    fx.reset()
    arcana.clear()
    focusTarget = undefined
    if (!firstLoad) {
      land.reset()
      wild.reset()
      world.reset()
      town.reset()
      notify('山谷已复原')
    }
    player.set(0, land.height(0, 19), 19)
    vel.setScalar(0)
    target.setScalar(0)
    setFly(false)
    grounded = true
    active = false
    select(0)
    casting = 0
    first = false
    zoom = 4.03
    boomLength = 4.5
    pitch = 0.066
    centering = false
    yaw = 0
    walk = 0
    cast = charge = 0
    age = 99
    shake = 0
    girl.root.rotation.y = pi - 0.09
    $('action').textContent = idleLabel()
    $('ui').style.display = ''
  }
  function viewToggle() {
    portrait = false
    framing = 0
    first = !first
    nearView = false
    clearTime = 0
    boomLength = zoom + 2
    hint()
    cursor()
    notify(first ? '第一人称' : '第三人称')
  }
  function toggleFly() {
    setFly(!flight)
    if (flight) {
      vel.y = 3
      grounded = false
      player.y += 0.36
    }
    if (flight) fx.sound.lift()
  }
  function sound() {
    fx.sound.toggle()
    if (!fx.sound.enabled) voice.stop()
    $('sound').textContent = fx.sound.enabled ? '音效　开' : '音效　关'
  }
  function resume() {
    if (help.open) help.close()
    if (atlas.open) atlas.close()
    keys.focus()
    if (session && !free) beginLook()
  }
  let openedAt = -Infinity
  function guide() {
    if (help.open) {
      resume()
      return
    }
    if (choosing || result.open || atlas.open) return
    if (inspecting) {
      leavePreview(false)
      return
    }
    idle()
    stopLook()
    voice.stop()
    $('performance').textContent = Math.round(fps) + ' FPS　·　WebGL 2　·　' + fx.mode
    openedAt = performance.now()
    help.showModal()
  }
  $('back').onclick = $('close').onclick = resume
  $('sound').onclick = sound
  $('voice').hidden = !voice.available
  $('voice').textContent = voice.enabled ? '吟唱　开' : '吟唱　关'
  $('voice').onclick = () => {
    $('voice').textContent = voice.toggle() ? '吟唱　开' : '吟唱　关'
  }
  $('quit').hidden = !native
  $('quit').onclick = () => {
    stopLook()
    native?.postMessage('quit')
  }
  help.addEventListener('cancel', (e) => {
    e.preventDefault()
    if (performance.now() - openedAt > 150) resume()
  })
  const keys = controls(
    view,
    help,
    (code) => {
      if (/^(Digit|Numpad)[1-4]$/.test(code)) {
        startSkill(Number(code.slice(-1)) - 1, code)
        return
      }
      if (code === 'Escape' || code === 'KeyH') return guide()
      if (inspecting) {
        if (code === 'KeyC' || code === 'KeyP') leavePreview(false)
        return
      }
      if (code === 'KeyG') return showMap()
      if (code === 'KeyT') return notify(world.shiftWeather())
      if (code === 'KeyP') return roster(false)
      if (code === 'KeyX' && !portrait) {
        centering = true
      }
      if (code === 'Space' && grounded && !flight) {
        vel.y = 6.9
        grounded = false
      }
      if (code === 'KeyV') viewToggle()
      if (code === 'KeyC') return roster(false)
      if (code === 'KeyL') {
        idle()
        stopLook()
        free = !free
        if (!free) beginLook()
        hint()
      }
      if (code === 'KeyF') toggleFly()
      if (code === 'KeyM') sound()
      if (code === 'Tab') $('ui').style.display = $('ui').style.display ? '' : 'none'
    },
    paused,
    endSkill,
  )
  function showMage() {
    girl.root.visible = true
    girl.fp.visible = false
    $('roleTag').textContent = '小娅  ·  赤星法师'
    document.querySelector('footer').dataset.legend = '小娅  /  XIAOYA'
    slotButtons.forEach((b, i) => {
      const move = spells[i]
      b.style.setProperty('--h', ['#fa5723', '#119cde', '#8753da', '#16976e'][i])
      b.title = move.name + ' · ' + move.hint
      b.setAttribute('aria-label', i + 1 + ' ' + move.name)
    })
    select(0)
    orbit = 0
    girl.root.rotation.y = yaw + 0.23
  }
  function roster(chooseMode = true) {
    if (result.open) {
      result.close()
      reset()
    }
    if (help.open) help.close()
    if (session) {
      previousFirst = first
      previousFacing = girl.root.rotation.y
      previousSlot = selected
      savedPortraitZoom = portraitZoom
    } else reset(true)
    idle()
    stopLook()
    voice.stop()
    inspecting = session
    choosing = chooseMode
    portrait = true
    first = false
    framing = 1
    portraitZoom = chooseMode ? 1.09 : 1.36
    document.body.classList.toggle('choosing', chooseMode)
    $('ui').style.display = ''
    $('cancelRoster').hidden = !session
    $('inspectClose').hidden = chooseMode
    $('depart').querySelector('span').textContent = session ? '确认' : '出发'
    showMage()
  }
  function leavePreview(confirm) {
    if (!session && !confirm) return
    if (session) select(previousSlot)
    document.body.classList.remove('choosing')
    $('ui').classList.remove('portrait')
    $('inspectClose').hidden = true
    choosing = inspecting = portrait = false
    framing = orbit = 0
    portraitZoom = savedPortraitZoom
    first = session && previousFirst
    girl.root.rotation.y = session ? previousFacing : pi
    camera.clearViewOffset()
    const initialDeparture = !session
    session = true
    boomLength = zoom + 2
    visualY = player.y
    nearView = false
    idle()
    resetPointer()
    hint()
    resume()
    // Request pointer lock first; fullscreen consumes the same activation.
    if (initialDeparture && !document.fullscreenElement && !screenOptOut) toggleScreen()
  }
  function showMap() {
    if (atlas.open) {
      resume()
      return
    }
    idle()
    stopLook()
    voice.stop()
    world.map(player, yaw, wild.victory)
    atlas.showModal()
  }
  atlas.addEventListener('cancel', (e) => {
    e.preventDefault()
    resume()
  })
  $('waypoints').addEventListener('click', (e) => {
    if (e.target.closest('button')) resume()
  })
  $('rosterKey').onclick = () => roster(false)
  $('atlasKey').onclick = $('mapClose').onclick = showMap
  $('depart').onclick = () => leavePreview(true)
  $('cancelRoster').onclick = $('inspectClose').onclick = () => leavePreview(false)
  result.addEventListener('cancel', (e) => e.preventDefault())
  $('retry').onclick = () => {
    result.close()
    reset()
    resume()
  }
  $('swap').onclick = () => {
    result.close()
    session = false
    roster()
  }
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.repeat) return
    if (atlas.open && (e.code === 'KeyG' || e.code === 'Escape')) {
      e.preventDefault()
      resume()
      return
    }
    if (!choosing) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (session) leavePreview(false)
      return
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault()
      leavePreview(true)
    }
  })
  function damage(n, source, title) {
    if (iframes > 0 || portrait || paused()) return
    fx.sound.impact()
    notify(title + '　−' + n)
    health = max(0, health - n)
    hurt = 1
    iframes = 0.85
    if (!health) {
      idle()
      stopLook()
      result.querySelector('h2').textContent = '星光暂熄'
      result.querySelector('p').textContent = title + ' 击败了你。重新出发将复原山谷。'
      result.showModal()
    }
  }
  function suspend() {
    idle()
    stopLook()
    voice.stop()
    if (session && !portrait && !paused() && !help.open) guide()
  }
  addEventListener('blur', suspend)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend()
  })
  addEventListener('keydown', (e) => {
    if (e.key === 'Alt' && tracking && !e.repeat) {
      reposition = true
      precision = false
      release()
      hint()
    }
  })
  addEventListener('keyup', (e) => {
    if (e.key === 'Alt' && reposition) {
      resetPointer()
      reposition = false
      hint()
    }
  })
  view.addEventListener('contextmenu', (e) => e.preventDefault())
  view.addEventListener(
    'wheel',
    (e) => {
      if (portrait) {
        portraitZoom = clamp(portraitZoom + e.deltaY * 0.00188, 0.51, 2.52)
        return
      }
      if (!first) zoom = clamp(zoom + e.deltaY * 0.004, 2.35, 8)
    },
    { passive: true },
  )
  function pick() {
    // Use the same camera transform as the next render, including any mouse delta
    // delivered between frames. The ground circle fixes the cast point on press.
    cameraPose(0)
    camera.updateMatrixWorld()
    ray.setFromCamera(pointer, camera)
    const { origin, direction } = ray.ray
    let distance = town.aim(origin, direction, 90)
    const p = origin.clone().addScaledVector(direction, distance ?? 43)
    focusTarget = tracked?.hp ? tracked : wild.pick(ray.ray, distance ?? 63, precision)
    if (focusTarget) p.copy(focusTarget.g.position)
    contact.copy(p)
    let X = p.x,
      Z = p.z
    const dist = Math.hypot(X - player.x, Z - player.z)
    if (dist > 63) {
      X = player.x + ((X - player.x) * 63) / dist
      Z = player.z + ((Z - player.z) * 63) / dist
    }
    target.set(X, land.height(X, Z), Z)
  }
  // Mouse buttons have independent down/up transitions. Pointer events alone
  // only report the first press and last release of a chord.
  function buttonDown(e) {
    if (help.open || reposition || atlas.open || result.open || document.hidden) return
    px = e.clientX
    py = e.clientY
    rebasing = false
    if (portrait) {
      drag = true
      return
    }
    if (choosing) return
    fx.sound.start()
    if (free && e.button !== 0) {
      drag = true
      return
    }
    if (!free && (!tracking || !locked())) {
      beginLook()
      return
    }
    if (e.button === 2) {
      precision = true
      if (!held && !charging) {
        cursor()
        pick()
        tracked = focusTarget
      }
    }
    if (e.button !== 0 || held || skillKey || charging || framing > 0.12) return
    held = true
    heldAt = performance.now()
    cast = 0
    cursor(free ? px : undefined, free ? py : undefined)
    pick()
    firstStrike.copy(contact)
    auto = false
  }
  function buttonUp(e) {
    if (portrait || e.button !== 0) drag = false
    if (e.button === 2) {
      precision = false
      tracked = undefined
    }
    if (e.button !== 0 || !held) return
    const ms = performance.now() - heldAt
    if (!help.open && !portrait && !paused()) {
      const level = ms >= 320 ? 1 : 0
      const p = focusTarget?.hp ? focusTarget.g.position.clone() : firstStrike.clone()
      if (pending.length < 3) pending.push({ p, enemy: focusTarget, id: selected, level })
    }
    release()
  }
  view.addEventListener('mousedown', buttonDown)
  window.addEventListener('mouseup', buttonUp)
  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') {
      e.preventDefault()
      free = true
      stopLook()
      buttonDown(e)
    }
  })
  view.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') buttonUp(e)
  })
  function shot() {
    const a = pending.shift()
    const unit = a.enemy
    const p = unit?.hp ? unit.g.position.clone() : a.p
    const origin = player.clone()
    origin.y += 1.19
    origin.addScaledVector(right, 0.36)
    if (p.distanceTo(origin) > 63) p.sub(origin).setLength(63).add(origin)
    const heavy = !!a.level
    interval = heavy ? 0.47 : 0.21
    swing = heavy ? 1 : 0.68
    if (heavy) heavies++
    else lights++
    fx.sound.swipe(a.level)
    effect.shoot(origin, p, a.id, a.level, () => {
      const label = wild.hit(p, unit, heavy ? 46 : 22, heavy ? 3 : 1.25)
      if (label) notify(label)
    })
  }
  function castingStart() {
    portrait = false
    charging = true
    cast = 0
    charge = 0
    active = true
    age = 99
    casting = selected
    auto = false
    spellDir.subVectors(target, player).setY(0).normalize()
    if (!spellDir.lengthSq()) spellDir.copy(forward)
    if (!casting) {
      arcana.clear()
      fx.begin(target)
    } else {
      fx.cancel()
      arcana.begin(casting, target, spellDir)
    }
  }
  function turnCamera(dx, dy, rate) {
    if (rebasing) {
      rebasing = false
      return
    }
    if (Math.abs(dx) < innerWidth * 0.48) yaw -= dx * rate
    const step = tilt.consume(dy, rate * sensitivity.vertical)
    if (step) centering = false
    pitch = clamp(pitch + step, -1.566, 1.566)
  }
  view.addEventListener('pointerenter', (e) => {
    px = e.clientX
    py = e.clientY
  })
  document.addEventListener('mousemove', (e) => {
    if (tracking && locked() && canLook() && !reposition)
      turnCamera(e.movementX, e.movementY, sensitivity.rate(precision ? 1 : 0))
  })
  view.addEventListener('pointermove', (e) => {
    if (help.open || (paused() && !portrait)) return
    if (tracking || requestPending) return
    if (!drag) {
      px = e.clientX
      py = e.clientY
    }
    if (!free && !portrait) return
    if (drag && portrait) {
      orbit += (e.clientX - px) * 0.012
      px = e.clientX
      return
    }
    if (drag) {
      turnCamera(e.clientX - px, e.clientY - py, sensitivity.rate(0))
      px = e.clientX
      py = e.clientY
      cursor()
    } else if (!charging) cursor(e.clientX, e.clientY)
  })
  view.addEventListener('dblclick', (e) => {
    if (!free || tracking || portrait || e.button !== 0 || help.open || focusTarget?.hp) return
    release()
    portrait = false
    cursor(e.clientX, e.clientY)
    camera.updateMatrixWorld()
    ray.setFromCamera(pointer, camera)
    const distance = town.aim(ray.ray.origin, ray.ray.direction, 76)
    if (distance === null) return
    destination.copy(ray.ray.origin).addScaledVector(ray.ray.direction, distance)
    auto = true
    stuck = 0
    notify('前往落点 · 方向键可打断')
  })
  view.addEventListener('pointercancel', suspend)
  view.addEventListener('pointerleave', () => {
    // Leaving the canvas, including during a cast, returns control immediately.
    if (document.pointerLockElement === view || requestPending) return
    if (tracking || held || drag || skillKey) {
      release()
      drag = false
      stopLook()
    }
    cursor()
  })
  const down = (k) => +keys.has(k)
  function motion(dt, t) {
    if (!portrait) yaw += (down('KeyQ') - down('KeyE')) * dt * 2.5 * (precision ? sensitivity.zoomSpeed : 1)
    forward.set(-sin(yaw), 0, -cos(yaw))
    right.set(cos(yaw), 0, -sin(yaw))
    dir
      .copy(forward)
      .multiplyScalar(down('KeyW') - down('KeyS'))
      .addScaledVector(right, down('KeyD') - down('KeyA'))
      .normalize()
    if (dir.lengthSq()) auto = false
    if (auto) {
      dir.subVectors(destination, player).setY(0)
      if (dir.length() < 0.37 || stuck > 0.43) {
        auto = false
        dir.setScalar(0)
      } else dir.normalize()
    }
    keys.tick(dt)
    const speed =
      (flight ? 8.8 : 4.25) *
      (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.84 : 1) *
      (charging ? 0.42 : 1)
    const k = 1 - Math.exp(-dt * (dir.lengthSq() ? 13 : 19))
    framing += ((portrait ? 1 : 0) - framing) * (1 - Math.exp(-dt * 6.8))
    vel.x += (dir.x * speed - vel.x) * k
    vel.z += (dir.z * speed - vel.z) * k
    let distance = Math.hypot(vel.x, vel.z)
    const startX = player.x,
      startZ = player.z
    if (distance > 0.09) {
      dir.set(vel.x / distance, 0, vel.z / distance)
      let remaining = dt * distance
      while (remaining > 0.0001) {
        const reach = Math.min(remaining, 0.12)
        town.move(player, dir, reach)
        remaining -= reach
      }
    }
    const moved = Math.hypot(player.x - startX, player.z - startZ)
    stuck = distance > 0.5 && moved < dt * 0.1 ? stuck + dt : 0
    const meters = Math.hypot(player.x, player.z - 19).toFixed(1)
    const label =
      stuck > 0.24
        ? '前方有障碍'
        : (keys.cruising ? '连走 · 再按停止 ' : auto ? '行进中 ' : '距起点 ') + meters + ' m'
    if ($('where').textContent !== label) $('where').textContent = label
    if (flight) vel.y += (7.2 * (down('Space') - down('ControlLeft') - down('ControlRight')) - vel.y) * k
    else vel.y -= dt * 18
    const ground = land.height(player.x, player.z)
    let floor = land.flooded(player.x, player.z) ? max(sea - 0.54, ground) : ground
    head.copy(player)
    head.y += 0.58
    let hit = town.aim(head, new V(0, -1, 0), 1.7)
    if (hit !== null && hit > 0.002) floor = max(floor, player.y + 0.58 - hit)
    player.y = min(35, player.y + vel.y * dt)
    // Stay planted on downhill steps without snapping a jumping character
    // or a character over the edge of a newly created crater to the ground.
    const stepDown = grounded && vel.y <= 0 ? min(0.34, 0.028 + moved * 1.16) : 0.005
    grounded = false
    if (player.y <= floor + (flight ? 0.31 : stepDown)) {
      player.y = floor + (flight ? 0.31 : 0)
      vel.y = max(0, vel.y)
      grounded = !flight
    }
    let facing = girl.root.rotation.y
    if (charging || distance > 0.11 || first || tracking || portrait || framing > 0.008) {
      const q = portrait
        ? yaw + 0.312 + orbit
        : charging
          ? Math.atan2(target.x - player.x, target.z - player.z)
          : !tracking && !first && !precision && swing < 0.06 && !held && distance > 0.11
            ? Math.atan2(vel.x, vel.z)
            : yaw + pi
      const turn = Math.atan2(sin(q - facing), cos(q - facing))
      facing += clamp(turn * (1 - Math.exp(-dt * 12)), -dt * 7.8, dt * 7.8)
    }
    // Keep the physical feet authoritative. Smooth small changes in the shared
    // render anchor only, so the lens and the model never bounce independently.
    const onFoot = grounded && !flight
    if (!Number.isFinite(visualY) || !onFoot || Math.abs(player.y - visualY) > 0.35) visualY = player.y
    else visualY = player.y + clamp((visualY - player.y) * Math.exp(-dt * 21), -0.045, 0.045)
    girl.root.position.copy(player)
    girl.root.position.y = visualY
    girl.root.rotation.y = facing
    const speedOnPath = dt > 0 ? min(distance, moved / dt) : 0
    const pace = min(1, speedOnPath / 4.1)
    walk += (pace - walk) * (1 - Math.exp(-dt * 12))
    stride += ((onFoot ? pace : 0) - stride) * (1 - Math.exp(-dt * 11))
    sprint += ((onFoot ? smooth(4.3, 7.6, speedOnPath) : 0) - sprint) * (1 - Math.exp(-dt * 8))
    if (onFoot) moveTime += dt * (0.78 + sprint * 0.31) * Math.sqrt(pace)
    airborne += ((onFoot ? 0 : 1) - airborne) * (1 - Math.exp(-dt * 13))
    floating += ((flight ? 1 : 0) - floating) * (1 - Math.exp(-dt * 9))
    girl.pose(t, walk, charge, recoil, airborne, floating, stride, moveTime, vel.y, framing, sprint)
  }
  const look = new V()
  const restingAngle = new T.Quaternion()
  function cameraPose(dt) {
    forward.set(-sin(yaw), 0, -cos(yaw))
    right.set(cos(yaw), 0, -sin(yaw))
    scope += ((precision ? 1 : 0) - scope) * (1 - Math.exp(-dt * 13))
    const fov = (first ? 70 : camera.aspect < 1 ? 68 : 57) - scope * (first ? 20 : 12)
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    const renderY = portrait || !Number.isFinite(visualY) ? player.y : visualY
    const perspective = pitch * (1 - framing) + framing * 0.058
    camera.rotation.set(-perspective, yaw, 0, 'YXZ')
    camera.position.copy(player)
    camera.position.y = renderY + 1.52
    if (!first) {
      const len = zoom * (1 - framing) + framing * portraitZoom
      const side =
        Math.min(1.48, camera.aspect * 0.86) *
        clamp(zoom / 4.03, 0.55, 1) *
        (1 - framing) *
        smooth(1.565, 0.94, Math.abs(pitch))
      // Both perspectives use the same eye line. Converge the offset shoulder
      // on that line to avoid lateral drift at normal spell range.
      look.copy(camera.position).addScaledVector(forward, 19 * cos(pitch))
      look.y -= 19 * sin(pitch)
      camera.position.y +=
        (-0.042 - 0.36 * (portraitZoom - 0.724)) * framing + sin(pitch * (1 - framing)) * len
      camera.position.addScaledVector(forward, -len * cos(pitch * (1 - framing))).addScaledVector(right, side)
      const floor = land.height(camera.position.x, camera.position.z) + 0.38
      if (camera.position.y < floor) {
        camera.position.y = floor
      }
      head.copy(player)
      head.y = renderY + 1.38
      dir.subVectors(camera.position, head)
      // Keep the camera on the player's side of an intervening crest.
      for (let j = 1; j < 16; j++) {
        const u = j / 16,
          roof = land.height(head.x + u * dir.x, head.z + u * dir.z) + 0.16
        if (head.y + dir.y * u < roof) {
          const rise = Math.min(7, (roof - head.y - u * dir.y) / u)
          camera.position.y += rise
          dir.y += rise
        }
      }
      const dst = dir.length(),
        wall = framing > 0.05 ? null : town.cameraBlock(head, dir.normalize(), dst)
      const clear = wall === null ? dst : clamp(wall - 0.14, 0, dst)
      boomLength =
        framing > 0.01 ? clear : min(clear, boomLength + (clear - boomLength) * (1 - Math.exp(-dt * 10)))
      if (boomLength < dst - 0.0001) camera.position.copy(head).addScaledVector(dir, boomLength)
      // One visibility decision per frame. Keep separate enter/exit radii and
      // require sustained clearance to avoid alternating views at door frames.
      if (framing > 0.01 || portrait) {
        nearView = false
        clearTime = 0
      } else if (dt > 0) {
        if (world.inside || boomLength < 0.78) {
          nearView = true
          clearTime = 0
        } else if (nearView) {
          clearTime = boomLength > 1.46 ? clearTime + dt : 0
          if (clearTime >= 0.18) nearView = false
        }
      }
      if (nearView) {
        camera.position.copy(player)
        camera.position.y = renderY + 1.52
        return
      }
      if (choosing) {
        const small = innerWidth <= 660
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          small ? 0 : innerWidth * 0.222,
          small ? innerHeight * 0.142 : 0,
          innerWidth,
          innerHeight,
        )
      }
      if (framing < 0.999) {
        const blend = smooth(0, 1, framing)
        const angle = restingAngle.copy(camera.quaternion)
        camera.lookAt(look)
        camera.quaternion.slerp(angle, blend)
      }
    }
    // A tiny roll leaves the sight ray fixed even at impact.
    if (shake > 0.001 && !first) camera.rotateZ(sin(age * 30) * shake * 0.016)
  }
  function update(dt) {
    if (portrait) {
      const t = (time.value += dt)
      girl.root.position.copy(player)
      girl.root.rotation.y = yaw + 0.312 + orbit
      actors.visible = true
      girl.root.visible = true
      girl.fp.visible = false
      girl.pose(t, 0, 0, 0, 0, 0, 0, 0, 0, 1)
      $('ui').classList.add('portrait')
      cameraPose(dt)
      return
    }
    let t = (time.value += dt)
    interval -= dt
    swing *= Math.exp(-dt * 8.5)
    hurt = Math.max(0, hurt - dt * 2)
    iframes -= dt
    if (pending.length && interval <= 0) shot()
    recovery = max(0, recovery - dt)
    for (let i = 0; i < cooldowns.length; i++) cooldowns[i] = max(0, cooldowns[i] - dt)
    if (skillKey && !charging) {
      skillWait += dt
      if (skillWait >= 0.1 && !cooldowns[selected] && !recovery) {
        if (!free) cursor()
        pick()
        castingStart()
        if (fx.sound.enabled) voice.say(casting)
      }
    }
    if (charging) {
      cast += dt
      charge = clamp(cast / spells[casting].duration)
      if (charge === 1) {
        charging = false
        age = 0
        casts++
        cooldowns[casting] = spells[casting].cool
        recovery = 0.48
        skillKey = ''
        held = false
        if (casting) arcana.strike()
        else fx.detonate(target)
        if (casting === 3) health = min(100, health + 38)
        const result = wild.strike(target, casting, spellDir)
        if (result) notify(result)
        shake = [0.115, 0.055, 0.074, 0.022][casting]
      }
    } else {
      charge = max(0, charge - dt * 3.5)
      age += dt
      if (age >= spells[casting].cool) active = false
    }
    const remaining = max(cooldowns[selected], recovery)
    const caption = charging
      ? '蓄力 ' + Math.round(charge * 100) + '%'
      : remaining > 0
        ? (skillKey ? '准备中 ' : '回气 ') + remaining.toFixed(1) + ' 秒'
        : idleLabel()
    if ($('action').textContent !== caption) $('action').textContent = caption
    progress.style.transform =
      'scaleX(' + (charging ? charge : clamp(1 - remaining / spells[selected].cool)) + ')'
    $('spell').classList.toggle('channel', charging)
    slotButtons.forEach((b, i) => {
      const cooling = cooldowns[i] > 0
      if (b.classList.contains('cooling') !== cooling) b.classList.toggle('cooling', cooling)
    })
    $('ui').classList.toggle('portrait', portrait)
    aim.style.opacity = portrait ? '0' : charging ? '0.65' : '1'
    let slow = age < 0.106 ? 0.12 : 1
    town.update(dt * slow, t, player)
    if (centering) {
      pitch += clamp(0.066 - pitch, -dt * 4, dt * 4)
      if (Math.abs(0.066 - pitch) < 0.0001) centering = false
    }
    const kick = max(swing, Math.exp(-age * 6))
    recoil += (kick - recoil) * (1 - Math.exp(-dt * (kick > recoil ? 25 : 13)))
    motion(dt, t)
    cameraPose(dt)
    const closeView = first || nearView
    actors.visible = !closeView
    girl.fp.visible = closeView
    effect.update(t, dt, girl.root, portrait || closeView ? 0 : floating, walk)
    if (!portrait) {
      wild.update(t, dt, player, camera, damage, flight)
      mini(player, yaw, t, world.destination, wild.enemies)
    }
    if (wild.victory && !score) {
      score = 1
      notify('炎翼龙 · 赫烬　已击败')
    }
    $('healthNum').textContent = health + ' / 100'
    $('life').style.transform = 'scaleX(' + health / 100 + ')'
    $('hurt').style.opacity = String(hurt * 0.85)
    if (precision && !portrait) {
      camera.updateMatrixWorld()
      ray.setFromCamera(center, camera)
      const range = town.aim(ray.ray.origin, ray.ray.direction, 80)
      const focus = wild.pick(ray.ray, range ?? 63, true)
      if (!held) tracked = focus
      aim.classList.toggle('lock', !!focus)
      $('readout').textContent = focus
        ? focus.name + '  ·  ' + player.distanceTo(focus.g.position).toFixed(1) + ' m'
        : range
          ? '落点  ·  ' + range.toFixed(1) + ' m'
          : '远眺'
    } else {
      $('readout').textContent = ''
      aim.classList.remove('lock')
    }
    world.update(t, dt, player, yaw, portrait, wild.victory)
    shake *= Math.exp(-dt * 4)
    const darkness = charging ? charge * 0.96 : max(0.0, 1 - age * 0.615) * 0.86
    exposure += (darkness - exposure) * (1 - Math.exp(-dt * 10))
    const dim = exposure * (casting ? 0.58 : 1)
    sky.update(t, dim, world.overcast)
    land.shade(dim)
    fx.update(dt, t, charging && !casting ? charge : 0, casting ? 99 : age)
    arcana.update(t, charging && casting ? charge : 0, age)
  }
  roster()
  let prev = performance.now()
  let costs = [0, 0]
  let redraw = false
  view.addEventListener('resolutionchange', () => { redraw = true })
  function frame(now) {
    const sec = Math.max(0, (now - prev) / 1000)
    tilt.frame(sec)
    prev = now
    if (!help.open && !atlas.open && !result.open && !document.hidden) {
      renderer.shadowMap.autoUpdate = false
      const moving = walk > 0.015 || !grounded || charging || age < 1.2 || swing > 0.02
      renderer.shadowMap.needsUpdate = moving || frames % 3 === 0
      const t0 = performance.now()
      // Keep movement substeps small without stretching charge times on slow devices.
      const dt = min(sec, software ? 0.32 : 0.085)
      const steps = Math.max(1, Math.ceil(dt / 0.085))
      for (let i = 0; i < steps; i++) update(dt / steps)
      const t1 = performance.now()
      portraitQuality(portrait)
      if (window.motionProbe && walk > 0.03) {
        window.motionProbe = false
        window.chrome?.webview?.postMessage('movement at ' + player.x.toFixed(4) + ',' + player.z.toFixed(4))
      }
      frames++
      elapsed += sec
      if (elapsed > 1.48) {
        fps = frames / elapsed
        if (!charging && age > 1.5) tune(fps)
        frames = 0
        elapsed = 0
      }
      draw(framing)
      redraw = false
      costs = [t1 - t0, performance.now() - t1]
    } else if (redraw && !document.hidden) {
      // Keep the paused frame visible without advancing gameplay.
      draw(framing)
      redraw = false
    }
    requestAnimationFrame(frame)
  }
  update(0.016)
  await renderer.compileAsync(scene, camera)
  arcana.warmup(renderer, camera)
  fx.warmup(renderer)
  // Upload the portrait and first exploration frame before showing the start button.
  draw(1)
  choosing = portrait = false
  camera.clearViewOffset()
  framing = 0
  girl.root.rotation.y = pi
  boomLength = zoom + 2
  update(0.016)
  draw(0)
  await renderer.compileAsync(scene, camera)
  choosing = portrait = true
  framing = 1
  update(0.016)
  draw(1)
  prev = performance.now()
  $('load').style.opacity = '0'
  window.chrome?.webview?.postMessage('scene-ready')
  requestAnimationFrame(frame)
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('qa'))
    window.place = (x, z, a = 0, d = 0.066) => {
      idle()
      stopLook()
      player.set(x, land.height(x, z), z)
      vel.setScalar(0)
      first = portrait = false
      framing = 0
      yaw = a
      pitch = d
      boomLength = 4.5
      setFly(false)
      grounded = true
      girl.root.rotation.y = pi + a
    }
  if (import.meta.env.DEV)
    window.audit = () => ({
      player: player.toArray(),
      gpu,
      software,
      locked: document.pointerLockElement === view,
      buffer: [view.width, view.height],
      choosing,
      portrait,
      held,
      precision,
      health,
      lights,
      heavies,
      world: world.audit(player),
      selected,
      casting,
      auto,
      target: target.toArray(),
      age,
      charge,
      ground: land.height(target.x, target.z),
      playerGround: land.height(player.x, player.z),
      physicsGround: 32 - (town.aim(new V(target.x, 32, target.z), new V(0, -1, 0), 55) ?? 65),
      blocks: town.start,
      tiles: town.tiles,
      broken: town.count,
      fps,
      mode: fx.mode,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      first,
      nearView,
      visible: actors.visible,
      sprint,
      visualY,
      tracking,
      free,
      yaw,
      pitch,
      scope,
      charging,
      skillKey,
      cooldowns: cooldowns.slice(),
      recovery,
      stride,
      airborne,
      floating,
      view: [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov],
      legs: girl.angles(),
      flight,
      ...wild.audit(camera),
      casts,
      costs,
      geometries: renderer.info.memory.geometries,
    })
}
start().catch((e) => {
  window.chrome?.webview?.postMessage('scene-error')
  console.error(e)
  loadFailure($('load'), e)
})
