import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * A twisting ribbon of thin glass blades flowing along an S-curve:
 * water moving from the reservoir down to the fields.
 */
const COUNT = 170

function Blades({ dark, scrollRef }: { dark: boolean; scrollRef: React.RefObject<number> }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const { pointer } = useThree()
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-9, 4.6, -2),
        new THREE.Vector3(-4.5, 3.2, 0),
        new THREE.Vector3(-0.5, 1.0, 0.6),
        new THREE.Vector3(3.2, -1.4, 0),
        new THREE.Vector3(6.2, -4.2, -1),
        new THREE.Vector3(8.6, -7.5, -2),
      ]),
    [],
  )
  const geom = useMemo(() => new THREE.BoxGeometry(0.2, 2.3, 0.008), [])
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.25,
        metalness: 0.05,
        clearcoat: 1,
        transparent: true,
        opacity: 0.78,
        transmission: 0.35,
        thickness: 0.2,
      }),
    [],
  )
  const colors = useMemo(() => {
    const a = new THREE.Color(dark ? '#0b3d91' : '#bcd6ff')
    const b = new THREE.Color(dark ? '#4d9bff' : '#0a6cff')
    return Array.from({ length: COUNT }, (_, i) => {
      const t = i / COUNT
      return a.clone().lerp(b, 0.5 + 0.5 * Math.sin(t * Math.PI * 3))
    })
  }, [dark])

  const tmp = useMemo(() => ({ o: new THREE.Object3D(), q: new THREE.Quaternion(), up: new THREE.Vector3(), n: new THREE.Vector3() }), [])

  useFrame(({ clock }) => {
    const m = mesh.current
    if (!m) return
    const time = clock.getElapsedTime()
    const scroll = scrollRef.current ?? 0
    for (let i = 0; i < COUNT; i++) {
      const t = i / (COUNT - 1)
      const p = curve.getPointAt(t)
      const tan = curve.getTangentAt(t)
      // blade normal starts perpendicular to the curve, then twists around the tangent
      tmp.n.set(-tan.y, tan.x, 0).normalize()
      const twist = t * Math.PI * 3.2 + time * 0.6 + scroll * 4
      tmp.q.setFromAxisAngle(tan, twist)
      tmp.up.copy(tmp.n).applyQuaternion(tmp.q)
      tmp.o.position.copy(p)
      tmp.o.up.copy(tmp.up)
      tmp.o.lookAt(p.clone().add(tan))
      // breathe: blades swell in the middle of the ribbon
      const s = 0.45 + 0.7 * Math.sin(Math.PI * t) + 0.08 * Math.sin(time * 1.4 + t * 12)
      tmp.o.scale.set(1, s, 1)
      tmp.o.updateMatrix()
      m.setMatrixAt(i, tmp.o.matrix)
      m.setColorAt(i, colors[i])
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, pointer.x * 0.18, 0.04)
    m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, -pointer.y * 0.1, 0.04)
  })

  return <instancedMesh ref={mesh} args={[geom, mat, COUNT]} frustumCulled={false} />
}

export function Ribbon({ dark, scrollRef, className }: { dark: boolean; scrollRef: React.RefObject<number>; className?: string }) {
  return (
    <div className={className}>
      <Canvas camera={{ position: [0, 0, 9], fov: 45 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={dark ? 0.6 : 1.4} />
        <directionalLight position={[4, 6, 8]} intensity={dark ? 2.2 : 1.6} />
        <directionalLight position={[-6, -2, 4]} intensity={0.8} color="#9cc4ff" />
        <Blades dark={dark} scrollRef={scrollRef} />
      </Canvas>
    </div>
  )
}
