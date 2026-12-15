import * as T from 'three'
import { rng, imageTex, pi, tau, sin, cos, put, instances, V, surface } from './util'
const leaf = new Path2D(
  'M0 -44 L4 -28 8 -30 6 -13 14 -21 14 -15 31 -27 23 -11 27 -12 17 0 34 -4 32 0 43 -1 29 8 34 10 12 13 22 24 3 18 1 33 -1 33 -2 17 -23 24 -13 13 -35 9 -29 6 -44 -4 -31 -2 -31 -6 -15 -1 -28 -13 -22 -11 -31 -28 -14 -16 -15 -22 -6 -12 -9 -31 -5 -28Z',
)
export const maple = imageTex(120, 120, (c) => {
  c.translate(60, 62)
  c.scale(1.28, 1.28)
  c.fillStyle = '#fff'
  c.fill(leaf)
  c.strokeStyle = '#ffe6a0'
  c.lineWidth = 1.5
  c.stroke(new Path2D('M0 30V-30M-22 -19L0 11 21 -18M-28 3L0 11 27 1'))
})
// Small fans of pointed leaves, built up in broken bands of shade, midtone and sun.
function sprays(seed) {
  return imageTex(512, 384, (c) => {
    let rand = rng(seed),
      palette = ['#643347', '#893441', '#ab393b', '#cf4838', '#ef6036', '#ff903f', '#ffbc62', '#ffde9a']
    function mark(x, y, r, i) {
      c.setTransform(1, 0, 0, 1, x, y)
      c.rotate(rand() * tau)
      c.scale(r * 0.014, r * 0.012)
      c.fillStyle = palette[Math.min(7, i)]
      c.fill(leaf)
    }
    for (let j = 0; j < 48; j++) {
      const a = rand() * tau,
        s = Math.sqrt(rand()),
        x = 248 + cos(a) * 168 * s,
        y = 174 + sin(a) * 104 * s + Math.abs(cos(a)) * 25 * s
      for (let i = 0; i < 33; i++) {
        let u = rand() * tau,
          r = rand()
        mark(
          x + cos(u) * r * 50,
          y + sin(u) * r * 37,
          34 + rand() * 31,
          Math.floor(rand() * 2.8) + (y < 170 ? 1 : 0),
        )
      }
    }
    for (let j = 0; j < 87; j++) {
      const a = rand() * tau,
        s = Math.sqrt(rand()),
        x = 251 + cos(a) * 197 * s,
        y = 154 + sin(a) * 102 * s + Math.abs(cos(a)) * 31 * s,
        k = Math.floor(rand() * 2 + 1 + (286 - y) / 83)
      for (let i = 0; i < 74; i++) {
        let u = rand() * tau,
          r = Math.sqrt(rand()),
          l = x + cos(u) * r * 44,
          b = y + sin(u) * r * 29
        mark(l, b, 11 + rand() * 25, k + (i > 54 ? 1 : 0) + (b < y - 6 ? 1 : 0))
        if (i % 7 === 0) mark(l + rand() * 36 - 18, b - 13, 6 + rand() * 14, k + 2)
      }
    }
    for (let j = 0; j < 540; j++) {
      const a = rand() * tau,
        s = 0.85 + 0.23 * rand(),
        x = 256 + cos(a) * 213 * s,
        y = 189 + sin(a) * 148 * s
      mark(x, y, 8 + rand() * 16, Math.floor(2 + rand() * 3 + (310 - y) / 112))
    }
  })
}
export function boughs(scene, software = false) {
  const make = (seed) => {
    let mat = new T.MeshLambertMaterial({ map: sprays(seed), side: T.DoubleSide, alphaTest: 0.36 })
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace(
        '#include <defaultnormal_vertex>',
        '#include <defaultnormal_vertex>\ntransformedNormal=mat3(viewMatrix)*vec3(-.24,.96,.12);',
      )
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;',
      )
    }
    const puff = software ? new T.PlaneGeometry() : surface(4, 3, (u, v) => [u - 0.5, v - 0.5, 0.12 - 0.77 * ((u - 0.5) ** 2 + (v - 0.5) ** 2)])
    const m = instances(scene, puff, mat, 3800)
    m.receiveShadow = false
    return m
  }
  return [make(734), make(513)]
}
export function falling(scene, cam) {
  const m = instances(
    scene,
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: maple, side: T.DoubleSide, alphaTest: 0.42 }),
    410,
    false,
  )
  const rand = rng(482),
    colors = [0xc43f2e, 0xe65122, 0xff8531, 0xffbe53, 0xa93634]
  const loc = Array.from({ length: 400 }, () => [
    rand() * 38,
    rand() * 14,
    rand() * 38,
    rand() * 0.11 + 0.068,
    rand() * 4,
    rand() * 0.6 + 0.48,
  ])
  const mod = (v, d) => v - d * Math.floor(v / d)
  return (t) => {
    m.count = 0
    const a = cam.position
    for (let i = 0; i < loc.length; i++) {
      const [x, y, z, r, f, s] = loc[i]
      let X = mod(x + t * 0.69 + sin(t * s * 2 + f) * 0.64 - a.x, 38) - 19,
        Y = mod(y - t * s - a.y, 14) - 6,
        Z = mod(z + sin(t + f) * 0.51 - a.z, 38) - 19
      let d = X * X + Z * Z + Y * Y
      if (d < 2) continue
      put(
        m,
        a.x + X,
        a.y + Y,
        a.z + Z,
        r,
        r,
        1,
        colors[i % 5],
        t * s + f,
        sin(t * 2 + f),
        sin(t * 1.7 + i) * 1.5,
      )
    }
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
  }
}
export function finishes(scene, software = false) {
  function paint(mode) {
    const map = imageTex(256, 256, (c) => {
      const rand = rng(494)
      const rect = (x, y, w, h, color) => {
        c.fillStyle = color
        c.fillRect(x, y, w, h)
      }
      rect(0, 0, 256, 256, '#fff5e7')
      if (mode === 'stone' || mode === 'roof') {
        const roof = mode === 'roof'
        if (roof) {
          c.translate(256, 0)
          c.rotate(pi / 2)
        }
        const h = roof ? 32 : 85.33,
          w = roof ? 64 : 128
        rect(0, 0, 256, 256, roof ? '#693e49' : '#9a8081')
        for (let j = 0; j < 256 / h; j++)
          for (let i = -1; i < 256 / w; i++) {
            let x = w * i + (j % 2) * w * 0.5,
              y = j * h
            c.fillStyle = (
              roof
                ? ['#e58e78', '#ffd8af', '#e8a696', '#ffb385']
                : ['#eee0d3', '#fff4e1', '#f2e6df', '#f8ebdf']
            )[Math.floor(rand() * 4)]
            c.beginPath()
            c.roundRect(x + 1, y + 1, w - 2, h - 3, roof ? [0, 0, 10, 10] : 6)
            c.fill()
            rect(x + 4, y + 2, w - 9, 4, '#fffdeb70')
            rect(x + 3, y + h - 10, w - 6, 8, '#53254124')
            rect(x + 1, y + 6, 4, h - 13, '#81403d31')
            for (let k = 0; k < 14; k++)
              rect(
                x + rand() * w,
                y + rand() * h,
                rand() * 21,
                2 + rand() * 6,
                rand() > 0.6 ? '#79332612' : '#fffff332',
              )
          }
      } else if (mode === 'wood') {
        rect(0, 0, 256, 256, '#e2aa8e')
        for (let i = 0; i < 92; i++) {
          let x = rand() * 256,
            y = rand() * 230 - 60
          c.strokeStyle = rand() < 0.5 ? '#823a3645' : '#fff1c745'
          c.lineWidth = rand() * 4
          c.beginPath()
          c.moveTo(x, y)
          c.bezierCurveTo(x - 9, y + 53, x + 9, y + 65, x, y + 128)
          c.stroke()
        }
        for (let i = 0; i < 4; i++) rect(i * 64, 0, 4, 256, '#4a223081')
      } else if (mode === 'window') {
        rect(0, 0, 256, 256, '#441f2a')
        const gr = c.createLinearGradient(0, 0, 0, 230)
        gr.addColorStop(0, '#803e38')
        gr.addColorStop(0.35, '#ff9d52')
        gr.addColorStop(1, '#fff498')
        c.fillStyle = gr
        c.beginPath()
        c.roundRect(21, 12, 214, 232, [107, 107, 8, 8])
        c.fill()
        for (let i = 1; i < 5; i++) {
          rect(2, i * 60, 256, 7, '#693c3b')
          rect(i * 64, 2, 7, 256, '#693c3b')
        }
      } else if (mode === 'banner') {
        rect(0, 0, 256, 256, '#8d1b38')
        for (let x of [13, 26, 225, 238]) rect(x, 0, 5, 256, '#ffbf61')
        c.setTransform(1.96, 0, 0, 0.95, 128, 117)
        c.fillStyle = '#ffcf78'
        c.fill(leaf)
        c.resetTransform()
      }
      for (let i = 0; i < 3200; i++)
        rect(rand() * 256, rand() * 256, rand() * 4, rand() * 3, rand() > 0.45 ? '#3e183510' : '#fffece20')
    })
    map.anisotropy = software ? 1 : 4
    const mat = new T.MeshLambertMaterial({ map })
    if (mode === 'window') {
      mat.emissive.set('#ff9427')
      mat.emissiveMap = map
      mat.emissiveIntensity = 0.5
    }
    return mat
  }
  const roof = paint('roof'),
    wood = paint('wood')
  const slate = roof.clone()
  slate.map = roof.map.clone()
  slate.map.repeat.set(2, 3)
  slate.map.wrapS = slate.map.wrapT = T.RepeatWrapping
  slate.map.needsUpdate = true
  return {
    stone: instances(scene, new T.BoxGeometry(), paint('stone'), 1300),
    roof: instances(scene, new T.BoxGeometry(), roof, 400),
    cones: instances(scene, new T.CylinderGeometry(0.018, 1, 1, 24), slate, 128),
    trunks: instances(scene, new T.CylinderGeometry(0.57, 1, 1, software ? 5 : 8, 1, software), wood, 7200),
    timber: instances(scene, new T.BoxGeometry(), wood, 1800),
    windows: instances(scene, new T.BoxGeometry(), paint('window'), 550),
    flags: instances(scene, new T.BoxGeometry(), paint('banner'), 120),
    plaster: instances(scene, new T.BoxGeometry(), paint('plaster'), 700),
  }
}
