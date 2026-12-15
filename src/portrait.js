import * as T from 'three'
// Render the real valley behind the heroine through a soft lens. This separate
// pass is skipped entirely during movement, flight and casting.
export function lens(renderer, scene, camera, hero, software = false) {
  const target = new T.WebGLRenderTarget(2, 2)
  const soft = new T.WebGLRenderTarget(2, 2)
  const direction = new T.Vector2()
  const flat = new T.Scene(),
    quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: {
          image: { value: target.texture },
          strength: { value: 0 },
          direction: { value: direction },
        },
        vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `varying vec2 q;uniform sampler2D image;uniform float strength;uniform vec2 direction;
 void main(){
  vec2 o=direction*strength;
  vec3 col=texture2D(image,q).rgb*.14446;
  for(int i=1;i<=8;i++){
    float j=float(i);
    col+= (texture2D(image,q+o*j).rgb+texture2D(image,q-o*j).rgb)*.14446*exp(-j*j*.065);
  }
  if(direction.y>0.){
    col=mix(col,vec3(.31,.152,.169),.126*strength);
    col*=1.-strength*.68*length(q-.5);
  }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`,
      }),
    )
  flat.add(quad)
  quad.frustumCulled = false
  const stage = new T.Scene(),
    size = new T.Vector2()
  stage.add(new T.HemisphereLight(0xeae9ff, 0xffb2aa, 1.7))
  // Change parent only when crossing the focus threshold. Keep the same
  // drawing buffer and depth pass for every frame of a portrait.
  let cached = false
  return (framing) => {
    if (framing < 0.45 || !hero.visible) {
      cached = false
      if (hero.parent !== scene) scene.add(hero)
      renderer.render(scene, camera)
      return
    }
    renderer.getDrawingBufferSize(size)
    const w = Math.ceil(size.x * 0.46), h = Math.ceil(size.y * 0.46)
    if (target.width !== w || target.height !== h) cached = false
    target.setSize(w, h)
    quad.material.uniforms.strength.value = (framing - 0.45) / 0.55
    if (hero.parent !== stage) stage.add(hero)
    if (!cached) {
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      soft.setSize(target.width, target.height)
      renderer.setRenderTarget(soft)
      direction.set(1.7 / target.width, 0)
      quad.material.uniforms.image.value = target.texture
      renderer.render(flat, camera)
      renderer.setRenderTarget(null)
      cached = software && framing >= 0.999
    }
    direction.set(0, 1.7 / target.height)
    quad.material.uniforms.image.value = soft.texture
    renderer.render(flat, camera)
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(stage, camera)
    renderer.autoClear = true
  }
}
