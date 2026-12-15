import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { artifacts } from '../library/registry'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const loaded = new Map()
export function asset(id) {
  if (!loaded.has(id)) {
    const raw = artifacts[id]
    const task = raw.trimStart().startsWith('{') ? loader.parseAsync(raw, '') : loader.loadAsync(raw)
    loaded.set(
      id,
      task.catch((e) => {
        loaded.delete(id)
        throw new Error(id + ' · ' + e.message)
      }),
    )
  }
  return loaded.get(id)
}
export function library(...ids) {
  return Promise.all(ids.map(asset))
}
