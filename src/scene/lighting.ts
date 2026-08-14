import * as THREE from 'three'

export function createLighting(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'lighting'

  const key = new THREE.DirectionalLight(0xfff4e0, 2.4)
  key.position.set(5, 9, 6)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  // O frustum precisa cobrir o tabuleiro (9x9) e nada além: apertado corta
  // a sombra, largo desperdiça resolução.
  key.shadow.camera.left = -7
  key.shadow.camera.right = 7
  key.shadow.camera.top = 7
  key.shadow.camera.bottom = -7
  key.shadow.camera.near = 1
  key.shadow.camera.far = 25
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.02
  group.add(key)
  group.add(key.target)

  const fill = new THREE.HemisphereLight(0xbfd4ff, 0x2a2118, 0.7)
  group.add(fill)

  return group
}
