const fs = require('node:fs')
const text = file => fs.readFileSync(file, 'utf8')
const notices = ['LICENSE', 'ASSETS_LICENSE.md', 'THIRD_PARTY.txt', 'licenses/Apache-2.0.txt', 'licenses/vite.txt']
  .map(file => file + '\n\n' + text(file)).join('\n\n')
if (/<\/script/i.test(notices)) throw new Error('Invalid license text')
const app = text('dist/index.html').replace(/href="\.\/star-[\w-]+\.svg"/, () =>
  'href="data:image/svg+xml;base64,' + fs.readFileSync('src/star.svg').toString('base64') + '"')
const end = app.lastIndexOf('</body>')
if (end < 0) throw new Error('Missing body')
fs.writeFileSync('dist/index.html', app.slice(0, end) +
  '<script id="license-notices" type="text/plain">\n' + notices + '\n</script>\n' + app.slice(end))
