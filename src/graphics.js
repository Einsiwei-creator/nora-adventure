import * as T from 'three'

const powerPreference = 'high-performance'
const softwareName = /swiftshader|software (raster|render)|llvmpipe|softpipe|swrast|basic render|\bwarp\b|lavapipe/i
function adapter(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
}

export function createGraphics(canvas, label) {
  // MSAA is fixed when the context is created. Probe a tiny disposable canvas
  // so a software driver never has to allocate a multisampled full HD buffer.
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const gl = probe.getContext('webgl2', { powerPreference })
  if (!gl) throw new Error('webgl2-unavailable')
  const limited = softwareName.test(adapter(gl))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  const renderer = new T.WebGLRenderer({ canvas, powerPreference, antialias: !limited, alpha: false })
  const gpu = adapter(renderer.getContext())
  const software = limited || softwareName.test(gpu)
  renderer.shadowMap.enabled = !software
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.setPixelRatio(1)
  const name = software ? '软件渲染' : gpu.replace(/^ANGLE\s*\([^,]+,\s*/, '').replace(/\s*\(0x.*| Direct3D.*|, D3D.*$/, '').slice(0, 50)
  const levels = [
    ['auto', '自动', 0],
    ['720p', '流畅', 720],
    ['1080p', '高清', 1080],
    ['1440p', '超清', 1440],
  ]
  const storage = 'nora.quality.v1'
  const choices = document.getElementById('qualityPresets')
  const select = document.getElementById('qualityTitle')
  const levelFor = value => levels.find(([id]) => id === value)
  const query = new URLSearchParams(location.search)
  let saved
  try { saved = localStorage.getItem(storage) } catch {}
  let level = levelFor(query.get('quality')) || levelFor(saved) || levels[0]
  let tier = 0, low = 0, high = 0, titleView = true
  const context = renderer.getContext()
  const maxSide = Math.min(context.getParameter(context.MAX_RENDERBUFFER_SIZE), 4096)
  const automatic = software ? [1080, 900] : [1440, 1080, 900]

  function resize() {
    const aspect = Math.max(1, innerWidth) / Math.max(1, innerHeight)
    const physicalHeight = Math.round(innerHeight * (window.devicePixelRatio || 1))
    const first = !software && physicalHeight <= 1080 ? 1 : 0
    const autoHeight = automatic[Math.min(first + (titleView ? 0 : tier), automatic.length - 1)]
    const h = level[2] || Math.min(autoHeight, Math.max(1080, physicalHeight))
    const height = Math.max(1, Math.min(h, maxSide, Math.round(maxSide / aspect)))
    const width = Math.min(maxSide, Math.max(1, Math.round(height * aspect)))
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setSize(width, height, false)
      canvas.dispatchEvent(new Event('resolutionchange'))
    }
    label.textContent = [software ? '兼容模式' : '显卡渲染',
      context.drawingBufferWidth + ' × ' + context.drawingBufferHeight, name].join('　·　')
    select.value = level[0]
    for (const b of choices.children) b.setAttribute('aria-pressed', String(b.dataset.quality === level[0]))
  }

  function change(value) {
    const next = levelFor(value)
    if (!next) return
    level = next
    tier = low = high = 0
    try { localStorage.setItem(storage, value) } catch {}
    if (query.has('quality')) {
      const url = new URL(location.href)
      url.searchParams.delete('quality')
      try { history.replaceState(null, '', url) } catch {}
    }
    resize()
  }

  for (const [id, text, height] of levels) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.quality = id
    button.textContent = text
    const detail = document.createElement('small')
    detail.textContent = height ? id : '自适应'
    button.append(detail)
    button.onclick = () => change(id)
    choices.append(button)
    select.add(new Option(height ? text + ' ' + id : text, id))
  }
  select.onchange = () => change(select.value)
  resize()
  addEventListener('resize', resize)
  function portraitQuality(active) {
    if (titleView === active) return
    titleView = active
    low = high = 0
    resize()
  }
  // Only sustained slow gameplay can reduce Auto quality. Fixed choices
  // are never affected by frame times, including during spell effects.
  function tune(fps) {
    if (level[2] || titleView) return
    low = fps < (software ? 18 : 30) ? low + 1 : 0
    high = fps > (software ? 30 : 52) ? high + 1 : 0
    const maxTier = !software && innerHeight * devicePixelRatio > 1080 ? 2 : 1
    if (low >= 3 && tier < maxTier) tier++
    else if (high >= 6 && tier > 0) tier--
    else return
    low = high = 0
    resize()
  }
  return { renderer, software, gpu, tune, portraitQuality }
}

export function loadFailure(panel, error) {
  const title = panel.querySelector('p')
  title.textContent = error.message === 'webgl2-unavailable' ? '当前窗口无法显示 3D 画面' : '游戏未能载入'
  const hint = document.createElement('div')
  hint.textContent = error.message === 'webgl2-unavailable'
    ? '浏览器没有提供 WebGL 2。请用电脑上的 Chrome 或 Edge 直接打开游戏文件。'
    : '请重新打开游戏，或重新下载完整的离线版。'
  const retry = document.createElement('button')
  retry.textContent = '重新载入'
  retry.onclick = () => location.reload()
  panel.classList.add('failed')
  panel.append(hint, retry)
}
