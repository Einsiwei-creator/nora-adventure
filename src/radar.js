import { houses } from './land'
import { clamp, cos, sin, tau } from './util'

export function radar(land) {
  const el = document.querySelector('#radar'),
    c = el.getContext('2d')
  const terrain = document.createElement('canvas')
  terrain.width = terrain.height = 228
  const ink = terrain.getContext('2d'),
    img = ink.createImageData(228, 228)
  let ox = Infinity,
    oz = Infinity,
    stamp = -1,
    last = -1
  function survey(p, t) {
    stamp = t
    ox = p.x
    oz = p.z
    for (let j = 0; j < 228; j++)
      for (let i = 0; i < 228; i++) {
        const x = ox + (i - 114) * 0.48,
          z = oz + (j - 114) * 0.48
        const h = land.height(x, z),
          shore = land.flooded(x, z)
        const m = clamp((h + 2) * 0.122),
          d = clamp((h - land.height(x - 0.7, z - 0.55)) * 0.6, -0.4, 0.33)
        const line = Math.abs(h - Math.round(h)) < 0.039 ? 12 : 0
        const shade = d * 68 + line + sin(x * 3 + z * 2) * 2
        const k = (i + j * 228) * 4
        img.data[k] = shore ? 28 : 51 + 99 * m + shade
        img.data[k + 1] = shore ? 115 : 91 + 40 * m + shade
        img.data[k + 2] = shore ? 149 : 92 + 13 * m + shade
        img.data[k + 3] = 255
      }
    ink.putImageData(img, 0, 0)
    ink.save()
    ink.translate(114 - ox / 0.48, 114 - oz / 0.48)
    ink.scale(1 / 0.48, 1 / 0.48)
    ink.lineWidth = 0.95
    ink.strokeStyle = '#f5d58c90'
    ink.beginPath()
    ink.moveTo(0, 24)
    ink.bezierCurveTo(9, 3, 1, 6, 0, -11)
    ink.moveTo(1, 7)
    ink.lineTo(-9, 10)
    ink.stroke()
    ink.strokeStyle = '#372d32'
    ink.fillStyle = '#edd1a2'
    ink.lineWidth = 0.46
    for (const [x, z] of [...houses, [0, -13]]) {
      ink.fillRect(x - 2, z - 1.6, 4, 3.2)
      ink.strokeRect(x - 2, z - 1.6, 4, 3.2)
    }
    ink.restore()
  }
  function dot(x, y, r, color) {
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fillStyle = color
    c.fill()
    c.strokeStyle = '#1e203b'
    c.lineWidth = 2.5
    c.stroke()
  }
  return (p, yaw, t, goal, enemies) => {
    if (t - last < 0.052) return
    last = t
    if (t - stamp > 1.4 || Math.hypot(p.x - ox, p.z - oz) > 8) survey(p, t)
    c.clearRect(0, 0, 388, 388)
    c.save()
    c.translate(194, 194)
    dot(0, 0, 179, '#0e1923e6')
    c.save()
    c.beginPath()
    c.arc(0, 0, 163, 0, tau)
    c.clip()
    c.rotate(yaw)
    c.drawImage(terrain, (ox - p.x - 54.72) * 4.5, (oz - p.z - 54.72) * 4.5, 492.48, 492.48)
    for (const e of enemies)
      if (e.hp) {
        const x = (e.g.position.x - p.x) * 4.5,
          y = (e.g.position.z - p.z) * 4.5
        dot(x, y, e.boss ? 12 : e.fly ? 8 : 6, e.boss ? '#ffd17a' : '#ff6752')
        if (e.fly) {
          c.beginPath()
          c.moveTo(x - 8, y - 9)
          c.lineTo(x, y - 15)
          c.lineTo(x + 8, y - 9)
          c.strokeStyle = '#ffe5ac'
          c.stroke()
        }
      }
    c.restore()
    c.strokeStyle = '#f6d49b'
    c.lineWidth = 2.4
    c.beginPath()
    c.arc(0, 0, 177, 0, tau)
    c.stroke()
    for (let j = 0; j < 32; j++) {
      const a = (j * tau) / 32 + yaw,
        L = j % 8 ? 166 : 157
      c.beginPath()
      c.moveTo(L * sin(a), L * -cos(a))
      c.lineTo(174 * sin(a), -174 * cos(a))
      c.stroke()
    }
    const x = (goal.x - p.x) * 4.5,
      z = (goal.z - p.z) * 4.5,
      r = Math.min(1, 148 / Math.max(0.1, Math.hypot(x, z)))
    c.save()
    c.translate(r * (x * cos(yaw) - z * sin(yaw)), r * (z * cos(yaw) + x * sin(yaw)))
    c.rotate(Math.PI / 4)
    c.fillStyle = '#ffd04e'
    c.fillRect(-9, -9, 18, 18)
    c.strokeStyle = '#483011'
    c.strokeRect(-9, -9, 18, 18)
    c.restore()
    c.fillStyle = '#ffffff44'
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, 71, -2.11, -1.03)
    c.fill()
    c.beginPath()
    c.moveTo(0, -21)
    c.lineTo(14, 16)
    c.lineTo(0, 10)
    c.lineTo(-14, 16)
    c.closePath()
    c.fillStyle = '#f6ffff'
    c.strokeStyle = '#12344a'
    c.lineWidth = 5
    c.stroke()
    c.fill()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 26px Georgia'
    c.strokeText('N', 162 * sin(yaw), -162 * cos(yaw))
    c.fillStyle = '#fff1cf'
    c.fillText('N', 162 * sin(yaw), -162 * cos(yaw))
    c.restore()
  }
}
