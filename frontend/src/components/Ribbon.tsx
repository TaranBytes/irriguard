import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * Hero centrepiece: a ribbon of thin glass blades flowing along a 3D S-curve,
 * water travelling from the reservoir to the fields.
 *
 * - forms on load (blades fly in along the curve, ~1.1 s)
 * - twists slowly; blades near the cursor lean, lift and catch the light
 * - subtle parallax on the whole ribbon
 * - on scroll (progress 0→1) the ribbon straightens into an upright bar row
 *   shaped like the monthly rainfall of the command area, handing over to the
 *   analytics chart below.
 */

// Command-area monthly rain shape (IMERG 2001–2025, normalised): the bars the ribbon becomes
const RAIN = [0.002, 0.004, 0.005, 0.003, 0.025, 0.43, 1, 0.65, 0.56, 0.08, 0.02, 0.01]
const rainAt = (u: number) => {
  const x = u * 11.999
  const i = Math.floor(x)
  const f = x - i
  return RAIN[i] * (1 - f) + RAIN[Math.min(11, i + 1)] * f
}
const HIGHLIGHT = [new THREE.Color('#ffffff'), new THREE.Color('#9cc8ff')]
const BAR = [new THREE.Color('#0a6cff'), new THREE.Color('#3d8bff')]
const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4)
const smooth = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }

type Props = {
  dark: boolean
  progress: React.RefObject<number>
  pointer: React.RefObject<{ x: number; y: number; active: boolean }>
  q: 'high' | 'low'
  still: boolean
}

function Env({ dark }: { dark: boolean }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    scene.fog = new THREE.Fog(dark ? '#08090b' : '#ffffff', 8, 19)
    return () => { env.dispose(); pm.dispose(); scene.environment = null }
  }, [gl, scene, dark])
  return null
}

function Blades({ dark, progress, pointer, q, still }: Props) {
  const COUNT = q === 'high' ? 180 : 90
  const mesh = useRef<THREE.InstancedMesh>(null)
  const { viewport, camera } = useThree()
  const start = useRef<number | null>(null)
  const smoothP = useRef({ x: 0, y: 0 })
  const influence = useRef(new Float32Array(COUNT))

  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-10, 5.2, -3.5),
        new THREE.Vector3(-5, 3.4, -0.5),
        new THREE.Vector3(-0.8, 1.1, 1.2),
        new THREE.Vector3(3.2, -1.3, 0.2),
        new THREE.Vector3(6.6, -4.3, -1.8),
        new THREE.Vector3(9.5, -7.8, -3.5),
      ]),
    [],
  )
  // precompute curve frames (static), only twist/pose change per frame
  const frames = useMemo(() => {
    return Array.from({ length: COUNT }, (_, i) => {
      const t = i / (COUNT - 1)
      return { t, p: curve.getPointAt(t), tan: curve.getTangentAt(t) }
    })
  }, [curve, COUNT])

  const geom = useMemo(() => new THREE.BoxGeometry(0.2, 2.3, 0.008), [])
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.18,
        metalness: 0.0,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
        envMapIntensity: dark ? 0.9 : 1.2,
        transparent: true,
        opacity: dark ? 0.9 : 0.82,
        iridescence: 0.25,
      }),
    [dark],
  )
  const colors = useMemo(() => {
    const a = new THREE.Color(dark ? '#0d3a85' : '#b9d4ff')
    const b = new THREE.Color(dark ? '#4c97ff' : '#0a6cff')
    return Array.from({ length: COUNT }, (_, i) => {
      const t = i / COUNT
      return a.clone().lerp(b, 0.5 + 0.5 * Math.sin(t * Math.PI * 3))
    })
  }, [dark, COUNT])

  const tmp = useMemo(
    () => ({
      o: new THREE.Object3D(), qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), qt: new THREE.Quaternion(),
      n: new THREE.Vector3(), up: new THREE.Vector3(), look: new THREE.Vector3(), pos: new THREE.Vector3(),
      bar: new THREE.Vector3(), cursor: new THREE.Vector3(), e: new THREE.Euler(), c: new THREE.Color(),
    }),
    [],
  )

  useFrame(({ clock }, delta) => {
    const m = mesh.current
    if (!m) return
    const now = clock.getElapsedTime()
    if (start.current === null) start.current = now
    const age = still ? 10 : now - start.current
    const time = still ? 0 : now
    const prog = smooth((progress.current ?? 0) * 1.15)

    // smoothed pointer in world units on the z=0 plane
    const ptr = pointer.current ?? { x: 0, y: 0, active: false }
    const k = 1 - Math.pow(0.002, delta)
    smoothP.current.x += (ptr.x - smoothP.current.x) * k
    smoothP.current.y += (ptr.y - smoothP.current.y) * k
    const vw = viewport.getCurrentViewport(camera, [0, 0, 0])
    tmp.cursor.set((smoothP.current.x * vw.width) / 2, (smoothP.current.y * vw.height) / 2, 0)
    const useCursor = q === 'high' && ptr.active && !still

    for (let i = 0; i < COUNT; i++) {
      const { t, p, tan } = frames[i]
      // ---- ribbon pose
      tmp.n.set(-tan.y, tan.x, 0).normalize()
      const d2 = useCursor ? (p.x - tmp.cursor.x) ** 2 + (p.y - tmp.cursor.y) ** 2 : 99
      const targetInf = Math.exp(-d2 / 2.2)
      influence.current[i] += (targetInf - influence.current[i]) * Math.min(1, delta * 6)
      const inf = influence.current[i]
      const twist = t * Math.PI * 3.2 + time * 0.32 + inf * 0.9
      tmp.qt.setFromAxisAngle(tan, twist)
      tmp.up.copy(tmp.n).applyQuaternion(tmp.qt)
      tmp.o.position.copy(p).addScaledVector(tmp.up, inf * 0.18)
      tmp.o.position.z += inf * 0.6
      tmp.o.up.copy(tmp.up)
      tmp.look.copy(tmp.o.position).add(tan)
      tmp.o.lookAt(tmp.look)
      tmp.qa.copy(tmp.o.quaternion)
      tmp.pos.copy(tmp.o.position)
      const breathe = 0.45 + 0.7 * Math.sin(Math.PI * t) + 0.06 * Math.sin(time * 0.9 + t * 10)
      let sy = breathe * (1 + inf * 0.12)
      let barMix = 0

      // ---- bar pose (scroll target): upright row along the bottom
      if (prog > 0) {
        const vwb = vw.width, vhb = vw.height
        const hgt = 0.06 + rainAt(t) * vhb * 0.42
        tmp.bar.set(-vwb * 0.42 + t * vwb * 0.84, -vhb * 0.5 + vhb * 0.2 + hgt * 0.5, 0)
        tmp.e.set(0, 0, 0)
        tmp.qb.setFromEuler(tmp.e)
        const local = smooth(prog * 1.4 - t * 0.4) // sweep left → right
        tmp.pos.lerp(tmp.bar, local)
        tmp.qa.slerp(tmp.qb, local)
        sy = sy * (1 - local) + (hgt / 2.3) * local
        barMix = local
      }

      // ---- formation on load: blades fly in along the curve, staggered
      const form = still ? 1 : easeOut((age - 0.15 - t * 0.55) / 0.75)
      tmp.o.position.copy(tmp.pos)
      tmp.o.position.x -= (1 - form) * 3.5
      tmp.o.position.y += (1 - form) * 1.8
      tmp.o.position.z -= (1 - form) * 4
      tmp.o.quaternion.copy(tmp.qa)
      tmp.o.scale.set(1 + inf * 0.4, Math.max(0.001, sy * form), 1)
      tmp.o.updateMatrix()
      m.setMatrixAt(i, tmp.o.matrix)
      tmp.c.copy(colors[i]).lerp(HIGHLIGHT[dark ? 1 : 0], inf * 0.35).lerp(BAR[dark ? 1 : 0], barMix * 0.85)
      m.setColorAt(i, tmp.c)
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    // subtle parallax (fades out as the ribbon becomes a chart)
    const par = (1 - prog) * (q === 'high' ? 1 : 0)
    m.rotation.y += (smoothP.current.x * 0.12 * par - m.rotation.y) * k
    m.rotation.x += (-smoothP.current.y * 0.07 * par - m.rotation.x) * k
  })

  return <instancedMesh ref={mesh} args={[geom, mat, COUNT]} frustumCulled={false} />
}

export default function Ribbon({ dark, progress, pointer, q, still, className }: Props & { className?: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={wrap} className={className}>
      <Canvas
        camera={{ position: [0, 0, 9.5], fov: 45 }}
        dpr={q === 'high' ? [1, 1.75] : [1, 1.25]}
        frameloop={visible && !still ? 'always' : 'demand'}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={dark ? 0.35 : 0.9} />
        <directionalLight position={[4, 6, 8]} intensity={dark ? 2.4 : 1.8} />
        <directionalLight position={[-6, -3, 3]} intensity={dark ? 1.2 : 0.7} color="#8fbaff" />
        {q === 'high' && <Env dark={dark} />}
        <Blades dark={dark} progress={progress} pointer={pointer} q={q} still={still} />
      </Canvas>
    </div>
  )
}
