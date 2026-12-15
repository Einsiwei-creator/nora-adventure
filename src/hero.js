import * as T from 'three'
import { asset } from './assets'
import { regaliaKit } from './mage'
import { tresses } from './tresses'
import { clamp, sin, cos, pi } from './util'

// Map the base material's painted light values into the autumn palette.
// Baking these ramps once preserves the colours in the editable GLB too.
function palette(tex, name) {
  const hair = name.includes('_Hair_'),
    iris = name.includes('EyeIris'),
    outfit = name.includes('Tops'),
    brow = name.includes('FaceBrow'),
    body = name.includes('Body_'),
    shoes = name.includes('Shoes')
  if (!(hair || iris || outfit || brow || body || shoes)) return tex
  const canvas = document.createElement('canvas')
  const image = tex.image
  const w = (canvas.width = image.width),
    h = (canvas.height = image.height)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0)
  const img = ctx.getImageData(0, 0, w, h),
    d = img.data
  for (let j = 0; j < d.length; j += 4) {
    if (!d[j + 3]) continue
    const u = ((j / 4) % w) / w,
      v = Math.floor(j / 4 / w) / h,
      r = d[j],
      g = d[j + 1],
      b = d[j + 2]
    if (hair) {
      const a = clamp((r * 0.7 + g * 0.3 - 11) / 58)
      d[j] = 122 + 110 * a
      d[j + 1] = 26 + 66 * a
      d[j + 2] = 49 + 40 * a
    } else if (brow) {
      d[j] = 116
      d[j + 1] = 40
      d[j + 2] = 49
    } else if (iris) {
      const x = (((u * 2) % 1) - 0.5) * 1.74,
        y = (v - 0.5) * 1.66
      const dist = Math.hypot(x, y),
        shade = clamp((y + 0.26) * 1.75),
        glow = clamp((y - 0.07) * 4)
      const rays = 8 * Math.cos(40 * Math.atan2(y, x) + dist * 8)
      const pupil = clamp((Math.hypot(x * 1.28, y + 0.02) - 0.14) * 45)
      const border = clamp((0.427 - dist) * 24)
      const a = pupil * border
      const glint = Math.max(
        0,
        1 - Math.hypot(x - 0.183, y - 0.186) * 19,
        1 - Math.hypot(x + 0.148, y - 0.283) * 28,
        1 - Math.hypot(x + 0.115, y + 0.116) * 17,
      )
      d[j] = Math.min(255, 54 + a * (33 + shade * 132 + rays + glow * 77) + 340 * glint)
      d[j + 1] = 17 + a * (8 + shade * 19 + glow * 120 + rays) + 260 * glint
      d[j + 2] = 42 + a * (16 + glow * 38 + rays) + 175 * glint
    } else if (outfit) {
      const t = clamp((r - 100) / 152)
      const edge =
        (v > 0.521 + 0.009 * cos(30 * pi * u) && v < 0.532 + 0.009 * cos(30 * pi * u)) ||
        (v > 0.898 + 0.02 * sin(32 * pi * u) && v < 0.905 + 0.02 * sin(32 * pi * u)) ||
        (v > 0.924 && v < 0.937)
      if (edge) {
        d[j] = 247 * t
        d[j + 1] = 185 * t
        d[j + 2] = 94 * t
      } else if (v > 0.515) {
        d[j] = 49 + 63 * t
        d[j + 1] = 15 + 10 * t
        d[j + 2] = 42 + 17 * t
      } else if (u > 0.255 && u < 0.75) {
        d[j] = 66 + 86 * t
        d[j + 1] = 21 + 11 * t
        d[j + 2] = 34 + 23 * t
      } else {
        d[j] = r * 0.75 + 67
        d[j + 1] = g * 0.745 + 57
        d[j + 2] = b * 0.63 + 65
      }
    } else if (shoes) {
      d[j] = r * 0.24 + 31
      d[j + 1] = g * 0.11 + 11
      d[j + 2] = b * 0.15 + 28
    } else if (body && v > 0.5 && (u < 0.24 || u > 0.76 || v > 0.8)) {
      d[j] = r * 0.78 + 53
      d[j + 1] = g * 0.72 + 72
      d[j + 2] = b * 0.7 + 91
    }
  }
  ctx.putImageData(img, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function shader(mesh) {
  const src = mesh.material,
    name = src.name
  const hair = name.includes('_Hair_'),
    face = name.includes('Face_00_SKIN'),
    line = /Eyelash|Eyeline|FaceBrow|Highlight/.test(name)
  const m = new T.MeshBasicMaterial({
    color: /Eyelash|Eyeline/.test(name) ? 0x412033 : 0xffffff,
    name,
    map: palette(src.map, name),
    side: T.DoubleSide,
    alphaTest: line ? 0.02 : src.alphaTest > 0 ? 0.35 : 0,
    transparent: line,
    depthWrite: !line,
  })
  if (line) mesh.renderOrder = name.includes('Highlight') ? 4 : 3
  m.customProgramCacheKey = () => name
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 vInkN;varying vec3 vRest;\n' +
      s.vertexShader.replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
   vInkN=transformedNormal;vRest=position;`,
      )
    const mode = hair ? 'HAIR' : face ? 'SKIN' : /Eye|Brow|FaceMouth/.test(name) ? 'LINE' : 'CLOTH'
    s.fragmentShader =
      '#define ' +
      mode +
      '\nvarying vec3 vInkN;varying vec3 vRest;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec3 N=normalize(vInkN);if(N.z<0.)N=-N;
   float key=dot(N,normalize(vec3(.66,.7,.42)));
   float rim=1.-smoothstep(.02,.38,N.z);
   vec3 c=diffuseColor.rgb;
   #ifdef HAIR
    c*=mix(vec3(.58,.43,.63),vec3(1.22,1.01,.99),smoothstep(-.235,-.14,key));
    c*=.81+.22*smoothstep(.0,.84,key);
    c+=vec3(.148,.022,.019)*smoothstep(.63,.7,key);
    c=mix(c,vec3(1.,.31,.13),.32*rim*max(key,0.));
    c=mix(vec3(.064,.009,.029),c,smoothstep(.0,.12,N.z));
   #elif defined(SKIN)
    c*=mix(vec3(.88,.68,.72),vec3(1.,.953,.937),smoothstep(-.54,-.42,key));
    vec2 blush=(vec2(abs(vRest.x),vRest.y)-vec2(.051,1.45))*vec2(31.,64.);
    c=mix(c,vec3(1.,.195,.212),.25*exp(-dot(blush,blush)));
    c=mix(vec3(.26,.059,.065),c,smoothstep(.00,.092,N.z));
   #elif defined(CLOTH)
    ${name.includes('Body_') ? 'if(vRest.y<.81) c=vec3(.072,.022,.055)*(1.+.26*c.r); if(vRest.y>.625&&vRest.y<.639)c=vec3(.94,.55,.194); if(abs(vRest.x)>.51)c=vec3(.996,.87,.809)*(.57+.48*c.r);' : ''}
    c*=mix(vec3(.55,.42,.58),vec3(1.05,.97,.96),smoothstep(-.185,-.11,key));
    c=mix(c,vec3(1.,.57,.24),rim*.35*max(key,0.));
    c=mix(vec3(.07,.018,.032),c,smoothstep(.0,.09,N.z));
   #endif
   diffuseColor.rgb=c;
  `,
      )
  }
  mesh.material = m
  mesh.frustumCulled = false
  mesh.castShadow = !line
}
export async function mage(scene) {
  const root = new T.Group()
  root.name = 'Xiaoya'
  const rig = (await asset('kaede-base')).scene
  rig.name = root.name + 'Rig'
  rig.rotation.y = pi
  rig.scale.setScalar(1.015)
  root.add(rig)
  scene.add(root)
  const faces = []
  rig.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      shader(o)
      if (o.morphTargetInfluences) faces.push(o.morphTargetInfluences)
    }
  })
  function bone(name) {
    return rig.getObjectByName('J_Bip_' + name)
  }
  const head = bone('C_Head'),
    hips = bone('C_Hips'),
    chest = bone('C_UpperChest'),
    spine = bone('C_Spine')
  head.scale.setScalar(1.086)
  const locks = tresses(head)
  const base = hips.position.y
  const sides = ['R_', 'L_'].map((side, i) => ({
    sign: i ? -1 : 1,
    arm: bone(side + 'UpperArm'),
    elbow: bone(side + 'LowerArm'),
    hand: bone(side + 'Hand'),
    thigh: bone(side + 'UpperLeg'),
    shin: bone(side + 'LowerLeg'),
    foot: bone(side + 'Foot'),
    fingers: ['Index', 'Middle', 'Ring', 'Little'].map((f) => [1, 2, 3].map((n) => bone(side + f + n))),
    thumb: bone(side + 'Thumb2'),
    front: rig.getObjectByName('J_Sec_' + side + 'SkirtFront1'),
    back: rig.getObjectByName('J_Sec_' + side + 'SkirtBack1'),
  }))
  const hair = head.children.filter(
    (o) => o.name.startsWith('HairJoint') && o.position.y > 0.16 && o.position.z > 0,
  )
  const kit = regaliaKit(chest, head, sides[0].hand, sides[1].hand)
  const { fp, staff, pulse, cape, tint } = kit
  const tmp = new T.Quaternion(),
    rotation = new T.Euler()
  function pose(
    t,
    walk,
    charge,
    impact,
    air,
    glide = air,
    stride = walk * (1 - air),
    phase = t,
    climb = 0,
    portrait = 0,
    sprint = 0,
  ) {
    const breath = sin(t * 2.18),
      sail = glide * walk,
      jump = Math.max(0, air - glide)
    const feet = stride * (1 - air),
      swing = sin(phase * 10) * feet
    const blinkPhase = clamp(1 - Math.abs(((t + 1.15) % 4.15) - 2.74) * 8)
    const blink = blinkPhase * blinkPhase * (3 - 2 * blinkPhase)
    for (const f of faces) {
      f[0] = 0.2 + portrait * 0.35
      f[1] = charge * 0.55
      f[2] = blink
      f[3] = (0.08 + 0.1 * portrait) * (1 - blink)
      f[5] = 0.09 + 0.018 * portrait
      f[6] = 0.14 + 0.19 * portrait
      f[7] = 0.07 * charge + 0.21 * impact
    }
    hips.position.y =
      base +
      0.006 * glide * breath +
      feet * ((0.0036 + 0.002 * sprint) * cos(phase * 20) - 0.015 - 0.009 * sprint)
    hips.rotation.y = 0.052 * swing - 0.06 * portrait
    spine.rotation.set(
      -0.01 -
        0.003 * breath -
        (0.075 + 0.092 * sprint) * feet -
        0.26 * sail -
        0.12 * jump +
        0.115 * charge -
        0.23 * impact,
      -0.107 * swing + 0.09 * charge,
      0.022 * glide + 0.008 * breath,
    )
    chest.rotation.set(0.009 * breath, -0.06 - 0.08 * portrait, -0.045 * portrait)
    head.rotation.set(
      -0.01 +
        0.028 * cos(t * 1.63) +
        (0.056 + 0.074 * sprint) * feet +
        0.19 * sail +
        0.115 * charge -
        0.06 * portrait,
      -0.036 + 0.062 * swing + 0.037 * sin(t * 1.23) - 0.006 * portrait,
      -0.043 + 0.023 * sin(t * 1.1) - 0.104 * portrait,
    )
    locks.rotation.x = -0.02 - 0.023 * breath - 0.075 * feet - 0.075 * sail
    locks.rotation.z = 0.025 * cos(2 * t) + 0.019 * swing
    cape.rotation.x =
      0.078 + 0.04 * breath + (0.17 + 0.09 * sprint) * feet + 0.24 * charge + 0.19 * air + 0.12 * sail
    cape.rotation.z = 0.042 * sin(t * 2.13) * glide
    for (let i = 0; i < hair.length; i++)
      hair[i].rotation.set(-0.04 - 0.052 * breath - 0.14 * feet - 0.2 * sail, 0, 0.05 * sin(t * 2.28 + i))
    sides.forEach(({ arm, elbow, hand, thigh, shin, foot, fingers, thumb, front, back, sign: s }, i) => {
      const w = swing * s,
        forward = clamp(climb / 7, -1, 1)
      const lift = ((1 - s * cos(phase * 10 - 0.65)) * 0.5) ** 2 * feet
      thigh.rotation.set(
        0.05 * s * (1 - air) +
          (0.43 + 0.18 * sprint) * w +
          feet * 0.082 +
          lift * (0.15 + 0.14 * sprint) +
          glide * ((i ? 0.32 : -0.035) - 0.15 * walk - 0.04 * forward) +
          jump * (i ? 0.46 : -0.12),
        0,
        s * (0.05 + 0.05 * air),
      )
      shin.rotation.x =
        -0.036 -
        feet * 0.065 -
        lift * (0.48 + 0.42 * sprint) -
        (i ? 0.58 : 0.22) * glide -
        jump * (i ? 0.66 : 0.5)
      foot.rotation.x = -0.32 * air - 0.18 * w + 0.13 * lift
      if (front) front.rotation.x = 0.018 + 0.33 * Math.max(0, w) + jump * (i ? 0.23 : 0.01) + 0.13 * air
      if (back) back.rotation.x = -0.038 + 0.26 * Math.min(0, w) - 0.24 * sail - 0.12 * air
      if (i === 0) {
        arm.rotation.set(
          0.2 - (0.145 + 0.052 * sprint) * w + 1.16 * charge + 0.72 * impact - 0.17 * sail,
          0.02,
          -1.235 + 0.19 * air + 0.12 * charge,
          'XYZ',
        )
        elbow.rotation.set(0.05, 0.61 - 0.23 * charge + 0.05 * breath, -0.04)
        hand.rotation.set(-0.26, 0.09, 0.04)
      } else {
        arm.rotation.set(
          0.05 - (0.33 + 0.15 * sprint) * w + 0.7 * charge + 0.458 * portrait - 0.27 * sail,
          0.06 + 0.034 * portrait,
          1.285 - 0.62 * air - 0.59 * charge - 0.278 * portrait,
          'XYZ',
        )
        elbow.rotation.set(
          0.04,
          -0.22 - 0.19 * feet - 0.25 * charge - 1.73 * portrait,
          0.08 + 0.122 * portrait,
        )
        hand.rotation.set(0.15 + 0.398 * portrait, -0.1 - 0.575 * portrait, 0.08 + 0.23 * portrait)
      }
      fingers.forEach((finger, n) =>
        finger.forEach((joint, j) => {
          if (joint)
            joint.rotation.z =
              -s *
              (i === 0 ? [1.12, 1.23, 0.79][j] * (1 - 0.74 * portrait) : 0.14 + 0.042 * n + 0.18 * portrait)
        }),
      )
      if (thumb) thumb.rotation.y = -s * 0.5
    })
    // Attach the handle to the palm but keep the long axis stable as the elbow bends.
    sides[0].hand.getWorldQuaternion(tmp)
    staff.visible = portrait < 0.7
    staff.quaternion
      .copy(tmp.invert())
      .multiply(root.quaternion)
      .multiply(
        tmp.setFromEuler(
          rotation.set(-0.15 + 0.49 * charge + 1.13 * impact, 0, 0.31 + 0.17 * portrait + 0.16 * air, 'YXZ'),
        ),
      )
    pulse(t, charge, impact)
  }
  return { root, fp, pose, tint, angles: () => sides.flatMap((s) => [s.thigh.rotation.x, s.shin.rotation.x]) }
}
