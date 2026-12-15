import { lines } from '../src/voices.js'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const local = process.argv.includes('--offline')
const target = process.env.GAME_FILE || 'dist/index.html'
const server = local ? null : await createServer({ server: { host: '127.0.0.1', port: 5280, hmr: false } })
await server?.listen()
const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((s) => s && fs.existsSync(s))
const compatibility = process.argv.includes('--compat')
const args = compatibility
  ? ['--use-gl=angle', process.platform === 'win32' ? '--use-angle=d3d11-warp-webgl' : '--use-angle=swiftshader-webgl']
  : []
const browser = await chromium.launch({ executablePath: chrome, headless: true, args })
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
await p.addInitScript(() => {
  window.cues = []
  window.stopped = []
  const proto = AudioBufferSourceNode.prototype
  for (const method of ['start', 'stop']) {
    const old = proto[method]
    proto[method] = function (...args) {
      if (this.buffer?.sampleRate === 24000)
        (method === 'start' ? window.cues : window.stopped).push(this.buffer.length)
      return old.apply(this, args)
    }
  }
})
const errors = []
p.on('pageerror', (e) => errors.push(e.toString().slice(0, 220)))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
const screen = async (name) => p.screenshot({ path: 'qa/' + name + '.jpg', quality: 92 })
const state = () =>
  p.evaluate(() => ({
    locked: document.pointerLockElement?.id || false,
    full: !!document.fullscreenElement,
    dialog: document.querySelector('dialog[open]')?.id,
    role: document.getElementById('roleTag').textContent,
    action: document.getElementById('action').textContent,
    casts: window.audit?.().casts,
    skill: window.audit?.().casting,
  }))
const wait = (t) => p.waitForTimeout(t)
const key = (s) => p.keyboard.press(s)
const locked = () =>
  p.waitForFunction(() => document.pointerLockElement?.id === 'world', null, { timeout: 3200 })
const unlock = () => p.waitForFunction(() => !document.pointerLockElement, null, { timeout: 3200 })
const click = (id) => p.locator('#' + id).click({ timeout: 4500 })
const audit = () => p.evaluate(() => window.audit())
const until = (predicate, arg) => p.waitForFunction(predicate, arg, { timeout: 15000 })
try {
  if (local) {
    await p.context().setOffline(true)
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('network: ' + req.url().slice(0, 90))
    })
  }
  await p.goto(local ? pathToFileURL(path.resolve(target)).href : server.resolvedUrls.local[0] + '?qa')
  await p.waitForFunction(() => document.querySelector('#load').style.opacity === '0', null, {
    timeout: 90000,
  })
  await wait(540)
  assert.equal(await p.title(), '诺拉大陆大冒险')
  assert.equal(await p.locator('meta[name=version]').getAttribute('content'), '1.0.0')
  const graphics = await p.locator('#gpu').textContent()
  console.log('graphics', graphics)
  if (compatibility) assert.match(graphics, /兼容模式/)
  assert.match(await p.locator('#load p').textContent(), /^正在(以兼容模式)?进入诺拉大陆$/)
  assert.match(await p.locator('.crest b').textContent(), /诺拉大陆/)
  assert.equal(await p.locator('#bio').count(), 0)
  const credit = p.locator('#originCredit')
  assert.ok(await credit.isVisible())
  assert.equal(await credit.locator('.origin-zh').textContent(), '诺拉巢戈黎尼娅')
  assert.equal(await credit.locator('.origin-en').textContent(), 'Noranest Glyniya')
  assert.equal(await p.locator('#proName').textContent(), '小娅')
  assert.equal(await p.locator('#latin').textContent(), 'XIAOYA')
  assert.equal(await p.locator('#theatre button:visible').count(), 1)
  const voiced = await p.evaluate(() => !document.getElementById('voice').hidden)
  await wait(750)
  // Verify the actual drawing buffer, not only the text on the settings button.
  const buffer = () => p.locator('#world').evaluate(c => [c.width, c.height])
  const picker = p.locator('#qualityTitle')
  assert.equal(await picker.inputValue(), 'auto')
  assert.equal((await buffer())[1], 1080)
  await picker.selectOption('1080p')
  assert.deepEqual(await buffer(), [1920, 1080])
  await screen('roster')
  await click('depart')
  await locked()
  await until(() => !!document.fullscreenElement)
  await wait(450)
  assert.match((await state()).role, /小娅\s*·\s*赤星法师/)
  assert.ok(await credit.isHidden())
  console.log('start', await state())
  await screen('valley')
  if (!local) {
    const before = await audit()
    await p.mouse.move(320, 240)
    await p.mouse.move(425, 282, { steps: 8 })
    await wait(110)
    const heading = await audit()
    console.log('mouse delta', heading.yaw - before.yaw, heading.pitch - before.pitch)
    assert.notEqual(heading.yaw, before.yaw)
    await key('r')
    await wait(230)
  }
  await key('Escape')
  await unlock()
  await until(() => document.querySelector('#guide').open)
  await wait(160)
  for (const quality of ['720p', '1440p', '1080p', 'auto']) {
    const button = p.locator('[data-quality="' + quality + '"]')
    await button.click()
    assert.equal(await picker.inputValue(), quality)
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.equal((await buffer())[1], parseInt(quality, 10) || 1080)
  }
  await screen('pause')
  await click('communityTab')
  assert.ok(await p.locator('#community').isVisible())
  assert.ok(await p.locator('#tuning').isHidden())
  assert.equal(await p.locator('#community a').getAttribute('href'), 'https://noranest.cn/')
  assert.deepEqual(await p.locator('#community dt').allTextContents(), ['诺拉巢官网', 'QQ 交流群'])
  assert.deepEqual(await p.locator('#community dd').allTextContents(), ['noranest.cn ↗', '1084232866'])
  await screen('community')
  await click('manualTab')
  assert.ok(await p.locator('#community').isHidden())
  assert.ok(await p.locator('#manual').isVisible())
  await click('tuneTab')
  assert.ok(await p.locator('#tuning').isVisible())
  console.log('paused', await state())
  await click('back')
  await locked()
  await key('l')
  await unlock()
  await key('l')
  await locked()
  await key('g')
  await unlock()
  await until(() => document.querySelector('#atlas').open)
  await key('g')
  await locked()
  console.log('L, map and resume OK')
  await p.keyboard.down('Digit2')
  await wait(410)
  await p.keyboard.up('Digit2')
  await wait(200)
  if (!local) assert.equal((await audit()).casts, 0)
  const samples = lines.map(line => Buffer.from(line, 'base64').length / 2)
  assert.equal(voiced, samples.length === 4)
  if (voiced) assert.deepEqual(await p.evaluate(() => window.stopped), [samples[1]])
  await p.mouse.down()
  await wait(40)
  await p.mouse.up()
  await wait(330)
  await p.mouse.down()
  await wait(360)
  await p.mouse.up()
  await wait(350)
  if (!local) {
    const x = await audit()
    assert.equal(x.lights, 1)
    assert.equal(x.heavies, 1)
    assert.equal(x.casts, 0)
  }
  for (const i of [1, 2, 3, 4]) {
    const code = i === 4 ? 'Numpad4' : 'Digit' + i
    await p.keyboard.down(code)
    await until(() => document.querySelector('#spell').classList.contains('channel'))
    await wait(i === 1 ? 1340 : 410)
    await screen('ability-' + i)
    await until(() => !document.querySelector('#spell').classList.contains('channel'))
    await p.keyboard.down(code)
    await wait(140)
    const result = await state()
    console.log('ability', i, result)
    if (!local) {
      assert.equal(result.casts, i)
      assert.equal(result.skill, i - 1)
    }
    await p.keyboard.up(code)
    await wait(180)
  }
  const played = await p.evaluate(() => window.cues)
  console.log('voice samples', played)
  assert.deepEqual(played, voiced ? [samples[1], ...samples] : [])
  if (!local) {
    await p.keyboard.down('Digit1')
    await wait(390)
    await p.keyboard.down('Digit2')
    await p.keyboard.up('Digit1')
    await wait(300)
    assert.equal((await audit()).skillKey, 'Digit2')
    await key('Escape')
    await p.keyboard.up('Digit2')
    await wait(250)
    assert.equal((await audit()).charging, false)
    assert.equal((await audit()).casts, 4)
    await click('lockMenu')
    await locked()
  }
  await key('p')
  await unlock()
  await until(() => !document.querySelector('#inspectClose').hidden)
  await credit.waitFor({ state: 'visible', timeout: 3000 })
  await key('p')
  await locked()
  await wait(430)
  assert.match((await state()).role, /赤星法师/)
  await key('v')
  await wait(160)
  if (!local) assert.equal((await audit()).visible, false)
  await key('v')
  await wait(160)
  if (!local) assert.equal((await audit()).visible, true)
  await key('F10')
  await until(() => !document.fullscreenElement)
  console.log('F10 exit', await state())
  await key('F10')
  await until(() => !!document.fullscreenElement)
  console.log('F10 enter', await state())
  assert.deepEqual(errors, [])
  console.log('PASS', local ? 'offline' : 'dev')
} catch (e) {
  console.error(e.toString().slice(0, 540), await state(), errors.slice(0, 4))
  await screen('failure')
  process.exitCode = 1
} finally {
  await browser.close()
  await server?.close()
}
