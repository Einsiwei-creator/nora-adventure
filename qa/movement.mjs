import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const server = await createServer({
  server: { host: '127.0.0.1', port: 5281, hmr: false },
  plugins: [
    {
      name: 'qa-frames',
      enforce: 'pre',
      transform(src, id) {
        if (id.endsWith('/src/main.js'))
          return src.replace(
            '...wild.audit(camera),',
            `vis:actors.visible,body:girl.root.visible,fpModel:girl.fp.visible,yHead:girl.root.getObjectByName('J_Bip_C_Head')?.getWorldPosition(new V()).project(camera).y,boomLength, ...wild.audit(camera),`,
          )
      },
    },
  ],
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--enable-gpu'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('pageerror', (e) => console.log(e.toString().slice(0, 140)))
const stage = process.argv[2] || 'after'
try {
  await page.goto(server.resolvedUrls.local[0] + '?qa')
  await page.waitForFunction(() => window.audit != null)
  await page.waitForTimeout(550)
  await page.evaluate(() => {
    window.samples = []
    function sample(t) {
      const s = window.audit()
      if (!s.portrait)
        window.samples.push([
          t,
          s.yHead,
          s.view[1],
          s.player[1],
          s.vis,
          s.fpModel,
          s.boomLength,
          s.stride,
          s.airborne,
          s.player[2],
        ])
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await page.locator('#depart').click()
  await page.waitForTimeout(550)
  await page.keyboard.down('w')
  await page.waitForTimeout(1300)
  await page.keyboard.down('Shift')
  await page.waitForTimeout(950)
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  const frames = await page.evaluate(() => window.samples)
  fs.writeFileSync('qa/' + stage + '.json', JSON.stringify(frames))
  const sl = frames.slice(12).filter((f) => f[7] > 0.75)
  const diff = sl.slice(1).map((f, i) => Math.abs(f[1] - sl[i][1]) * 360)
  console.log(
    stage,
    'n',
    frames.length,
    'hidden',
    frames.filter((f) => !f[4]).length,
    'largest head step in px',
    Math.max(...diff),
    'mean step',
    diff.reduce((a, b) => a + b, 0) / diff.length,
    'height range',
    Math.max(...sl.map((f) => f[1])) * 360 - Math.min(...sl.map((f) => f[1])) * 360,
    'initial',
    frames.slice(0, 4).map((f) => [f[4], f[5], f[6]]),
  )
} finally {
  await browser.close()
  await server.close()
}
