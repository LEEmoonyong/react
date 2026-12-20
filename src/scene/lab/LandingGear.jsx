import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, SRGBColorSpace } from 'three'
import { shipStates } from '../../lab/shipScene.js'
import { Flame } from './ShipModel.jsx'

// 착륙 장비: 달아오른 공기, 낙하산, 에어백, 스카이크레인.
// 좌표는 CraftModel과 같은 크기(몸통 반지름 0.2)이고 +Y가 위다.

const GORES = 16
const CANOPY_Y = 1.45
const CANOPY_RADIUS = 0.85

function canopyTexture(body, accent) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const g = canvas.getContext('2d')
  for (let i = 0; i < GORES; i++) {
    g.fillStyle = i % 2 ? accent : body
    g.fillRect((i * 512) / GORES, 0, 512 / GORES + 1, 128)
  }
  // 실제 낙하산처럼 바람이 빠지는 틈
  g.fillStyle = 'rgba(10,16,26,0.75)'
  g.fillRect(0, 62, 512, 9)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function Parachute({ style }) {
  const texture = useMemo(() => canopyTexture(style.body, style.accent), [style.body, style.accent])
  const lines = useMemo(() => {
    const points = []
    for (let i = 0; i < GORES; i++) {
      const a = (2 * Math.PI * i) / GORES
      points.push(0, 0.2, 0, CANOPY_RADIUS * Math.cos(a), CANOPY_Y, CANOPY_RADIUS * Math.sin(a))
    }
    return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3))
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  useEffect(() => () => lines.dispose(), [lines])
  return (
    <>
      <mesh position={[0, CANOPY_Y, 0]} scale={[1, 0.62, 1]}>
        <sphereGeometry args={[CANOPY_RADIUS, 48, 16, 0, Math.PI * 2, 0.08, Math.PI / 2 - 0.08]} />
        <meshStandardMaterial map={texture} emissiveMap={texture} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.9} side={DoubleSide} />
      </mesh>
      <lineSegments geometry={lines}>
        <lineBasicMaterial color="#c9d4e0" transparent opacity={0.7} />
      </lineSegments>
    </>
  )
}

const BAGS = [
  [0.2, -0.16, 0.2],
  [-0.2, -0.16, 0.2],
  [0.2, -0.16, -0.2],
  [-0.2, -0.16, -0.2],
  [0.24, 0.16, 0],
  [-0.24, 0.16, 0],
  [0, 0.16, 0.24],
  [0, 0.16, -0.24],
]

function SkyCrane({ style }) {
  return (
    <>
      <mesh>
        <boxGeometry args={[0.42, 0.1, 0.42]} />
        <meshStandardMaterial color="#8d949c" emissive="#8d949c" emissiveIntensity={0.3} metalness={0.5} roughness={0.5} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, (Math.PI * i) / 2 + Math.PI / 4, 0]}>
          <group position={[0.31, -0.03, 0]} rotation={[0, 0, 0.35]}>
            <Flame radius={0.05} length={0.4} color={style.flame} />
          </group>
        </group>
      ))}
    </>
  )
}

export default function LandingGear({ missionId, style, glow }) {
  const chute = useRef(null)
  const bags = useRef(null)
  const crane = useRef(null)
  const tethers = useRef(null)
  const entry = useRef(null)

  useFrame(({ clock }) => {
    const state = shipStates.get(missionId)
    const show = (ref, on) => {
      if (ref.current) ref.current.visible = Boolean(on)
      return on && ref.current
    }
    const open = state?.visible ? state.chute : 0
    if (show(chute, open > 0.01)) {
      const t = clock.elapsedTime
      chute.current.scale.set(Math.max(open, 0.02) ** 1.5, 0.25 + 0.75 * open, Math.max(open, 0.02) ** 1.5)
      chute.current.rotation.set(0.07 * Math.sin(t * 1.7), 0, 0.07 * Math.cos(t * 1.3))
    }
    const air = state?.visible ? state.airbag : 0
    if (show(bags, air > 0.01)) bags.current.scale.setScalar(air)
    if (show(crane, state?.visible && state.crane)) {
      // 줄을 끊은 뒤에는 옆으로 날아가 버린다
      const away = state.craneAway
      crane.current.position.set(away * 2.2, 0.85 + away * 1.6, 0)
      if (tethers.current) tethers.current.visible = away === 0
    }
    if (show(entry, state?.visible && state.entry > 0.01)) {
      entry.current.scale.setScalar((1.3 + 0.1 * Math.sin(clock.elapsedTime * 40)) * (0.4 + 0.6 * state.entry))
      entry.current.material.opacity = state.entry
    }
  })

  return (
    <group>
      <group ref={chute} visible={false}>
        <Parachute style={style} />
      </group>
      <group ref={bags} visible={false}>
        {BAGS.map((position, i) => (
          <mesh key={i} position={position}>
            <sphereGeometry args={[0.21, 24, 16]} />
            <meshStandardMaterial color="#d9d2c3" emissive="#d9d2c3" emissiveIntensity={0.25} roughness={0.9} />
          </mesh>
        ))}
      </group>
      <group ref={crane} visible={false}>
        <SkyCrane style={style} />
        <group ref={tethers}>
          {[-0.14, 0.14].map((x) => (
            <mesh key={x} position={[x, -0.35, 0]}>
              <cylinderGeometry args={[0.005, 0.005, 0.7, 4]} />
              <meshBasicMaterial color="#c9d4e0" />
            </mesh>
          ))}
        </group>
      </group>
      <sprite ref={entry} position={[0, -0.28, 0]} visible={false} raycast={() => null}>
        <spriteMaterial map={glow} color={[1.8, 1.3, 1]} blending={AdditiveBlending} transparent depthWrite={false} />
      </sprite>
    </group>
  )
}
