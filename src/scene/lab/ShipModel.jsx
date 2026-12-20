import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, LatheGeometry, Shape, SRGBColorSpace, Vector2 } from 'three'
import { BOOSTERS, ENGINES, MATERIALS } from '../../lab/parts.js'
import { stageDiameter } from '../../lab/vehicle.js'
import { simClock } from '../../sim/simClock.js'

// 사용자가 꾸민 로켓과 탐사선 모형. 실험실 미리보기와 시뮬레이터 장면이 함께 쓴다.
// 길이는 실제 미터로 계산한 뒤 전체 높이가 1이 되도록 줄인다. +Y가 머리 쪽이고 바닥이 원점이다.

const TEXTURE_WIDTH = 1024
const TEXTURE_HEIGHT = 1024

/** 몸체 무늬와 이름을 그린 텍스처 */
function bodyTexture(style, name, index, aspect) {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_WIDTH
  canvas.height = TEXTURE_HEIGHT
  const g = canvas.getContext('2d')
  const { body, accent, pattern } = style
  g.fillStyle = body
  g.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT)
  g.fillStyle = accent
  if (pattern === 'stripe') for (let i = 0; i < 4; i++) g.fillRect(i * 256 + 108, 0, 40, TEXTURE_HEIGHT)
  if (pattern === 'band') {
    g.fillRect(0, TEXTURE_HEIGHT * 0.06, TEXTURE_WIDTH, TEXTURE_HEIGHT * 0.07)
    g.fillRect(0, TEXTURE_HEIGHT * 0.86, TEXTURE_WIDTH, TEXTURE_HEIGHT * 0.07)
  }
  if (pattern === 'checker') {
    const rows = 4
    const size = TEXTURE_WIDTH / 8
    const height = Math.min(size / Math.max(aspect, 0.3), TEXTURE_HEIGHT / 8)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < 8; col++) if ((row + col) % 2 === 0) g.fillRect(col * size, TEXTURE_HEIGHT - (row + 1) * height, size, height)
  }
  if (pattern === 'fade') {
    const gradient = g.createLinearGradient(0, index === 0 ? TEXTURE_HEIGHT : TEXTURE_HEIGHT * 1.6, 0, 0)
    gradient.addColorStop(0, accent)
    gradient.addColorStop(1, body)
    g.fillStyle = gradient
    g.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT)
  }
  if (pattern === 'half') g.fillRect(0, 0, TEXTURE_WIDTH / 2, TEXTURE_HEIGHT)
  // 판 이음새
  g.fillStyle = 'rgba(0,0,0,0.12)'
  for (let y = 0; y < TEXTURE_HEIGHT; y += 128) g.fillRect(0, y, TEXTURE_WIDTH, 2)
  if (index === 0 && name) {
    // 세로로 쓴 이름. 앞뒤 두 곳에 넣는다. 원통의 둘레·높이 비율만큼 눌리므로 미리 늘여 그린다
    for (const x of [TEXTURE_WIDTH * 0.25, TEXTURE_WIDTH * 0.75]) {
      g.save()
      g.translate(x, TEXTURE_HEIGHT * 0.46)
      g.rotate(-Math.PI / 2)
      const size = 120
      g.font = `800 ${size}px system-ui, sans-serif`
      const stretch = Math.min(1 / Math.max(aspect, 0.15), 6)
      const squeeze = Math.min(1 / stretch, (TEXTURE_HEIGHT * 0.7) / g.measureText(name).width)
      g.scale(squeeze, 1)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineWidth = 18
      g.strokeStyle = body
      g.strokeText(name, 0, 0)
      g.fillStyle = new Color(body).getHSL({}).l > 0.45 ? '#15202e' : '#ffffff'
      g.fillText(name, 0, 0)
      g.restore()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** 노즈콘 옆선 (반지름, 높이) */
function noseProfile(kind, radius, height) {
  const points = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const r = kind === 'cone' ? 1 - t : kind === 'round' ? Math.sqrt(1 - t * t) : kind === 'blunt' ? (1 - t ** 3) ** 0.6 : 1 - t ** 1.9
    points.push(new Vector2(Math.max(r * radius, 0.0001), t * height))
  }
  return points
}

function finShape(kind, span, height) {
  const shape = new Shape()
  shape.moveTo(0, 0)
  if (kind === 'delta') {
    shape.lineTo(span, 0)
    shape.lineTo(0, height)
  } else if (kind === 'round') {
    shape.quadraticCurveTo(span * 1.3, 0, span * 0.8, height * 0.5)
    shape.quadraticCurveTo(span * 0.4, height * 0.9, 0, height)
  } else {
    shape.lineTo(span, -height * 0.25)
    shape.lineTo(span, height * 0.25)
    shape.lineTo(0, height)
  }
  shape.closePath()
  return shape
}

export function Flame({ radius, length, color }) {
  const group = useRef(null)
  useFrame(({ clock }) => {
    if (!group.current) return
    const t = clock.elapsedTime
    group.current.scale.set(1, 0.85 + 0.15 * Math.sin(t * 47) + 0.08 * Math.sin(t * 83), 1)
  })
  const outer = useMemo(() => new Color(color).multiplyScalar(1.6), [color])
  return (
    <group ref={group}>
      <mesh position={[0, -length / 2, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
        <coneGeometry args={[radius, length, 24, 1, true]} />
        <meshBasicMaterial color={outer} transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh position={[0, -length * 0.28, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null}>
        <coneGeometry args={[radius * 0.55, length * 0.56, 20, 1, true]} />
        <meshBasicMaterial color={[3, 2.8, 2.4]} transparent opacity={0.8} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  )
}

/** 바닥에 엔진 노즐을 동심원으로 놓는 자리 */
function nozzleSpots(count, radius, nozzle) {
  if (count === 1) return [[0, 0]]
  const spots = count === 2 || count === 4 ? [] : [[0, 0]]
  let ring = 1
  while (spots.length < count) {
    const r = Math.min(ring * nozzle * 2.15, radius - nozzle * 0.7)
    const room = Math.max(Math.floor((2 * Math.PI * r) / (nozzle * 2.1)), 1)
    const here = Math.min(room, count - spots.length)
    for (let i = 0; i < here; i++) spots.push([r * Math.cos((2 * Math.PI * i) / here), r * Math.sin((2 * Math.PI * i) / here)])
    ring += 1
    if (ring > 8) break
  }
  return spots
}

function Skin({ texture, material }) {
  const { metal } = MATERIALS[material]
  // 해가 비치지 않는 쪽도 무늬가 보이도록 스스로 조금 빛난다
  return <meshStandardMaterial map={texture} emissiveMap={texture} emissive="#ffffff" emissiveIntensity={0.28} metalness={metal * 0.45} roughness={0.5} />
}

function Stage({ design, stage, index, length, radius, above, texture, burning, flame, joined }) {
  const engine = ENGINES[stage.engine]
  const nozzleHeight = engine.diameter * 1.2
  const nozzle = Math.min(engine.diameter / 2, radius * 0.9)
  const spots = useMemo(() => nozzleSpots(stage.count, radius, nozzle), [stage.count, radius, nozzle])
  const bodyLength = length - nozzleHeight * 0.6
  const cap = above !== null && above < radius * 0.98 ? Math.min(radius * 0.9, bodyLength * 0.2) : 0
  return (
    <group>
      <mesh position={[0, nozzleHeight * 0.6 + (bodyLength - cap) / 2, 0]}>
        <cylinderGeometry args={[radius, radius, bodyLength - cap, 48]} />
        <Skin texture={texture} material={design.material} />
      </mesh>
      {/* 아랫단과 이어진 동안에는 단 사이 덮개가 노즐을 가린다 */}
      {joined && (
        <mesh position={[0, nozzleHeight * 0.3 - 0.05, 0]}>
          <cylinderGeometry args={[radius, radius, nozzleHeight * 0.6 + 0.1, 48]} />
          <meshStandardMaterial color="#2b3440" emissive="#2b3440" emissiveIntensity={0.3} roughness={0.7} />
        </mesh>
      )}
      {cap > 0 && (
        <mesh position={[0, length - cap / 2, 0]}>
          <cylinderGeometry args={[above, radius, cap, 48]} />
          <meshStandardMaterial color={design.style.accent} emissive={design.style.accent} emissiveIntensity={0.2} roughness={0.6} />
        </mesh>
      )}
      {spots.map(([x, z], i) => (
        <mesh key={i} position={[x, nozzleHeight * 0.2, z]}>
          <cylinderGeometry args={[nozzle * 0.45, nozzle * 0.95, nozzleHeight, 16, 1, true]} />
          <meshStandardMaterial color="#5a5450" emissive="#2a2420" metalness={0.7} roughness={0.4} side={DoubleSide} />
        </mesh>
      ))}
      {index === 0 && design.style.fins > 0 && <Fins design={design} radius={radius} length={length} />}
      {burning && (
        <group position={[0, -nozzleHeight * 0.35, 0]}>
          <Flame radius={radius * 0.8} length={Math.max(length * 0.55, radius * 7)} color={flame} />
        </group>
      )}
    </group>
  )
}

function Fins({ design, radius, length }) {
  const { fins, finShape: kind, accent } = design.style
  const height = Math.min(length * 0.3, radius * 4)
  const shape = useMemo(() => finShape(kind, radius * 1.25, height), [kind, radius, height])
  const depth = radius * 0.09
  return Array.from({ length: fins }, (_, i) => (
    <group key={i} rotation={[0, (2 * Math.PI * i) / fins + Math.PI / 4, 0]}>
      <mesh position={[radius * 0.97, radius * 0.5, -depth / 2]}>
        <extrudeGeometry args={[shape, { depth, bevelEnabled: false }]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.22} roughness={0.55} />
      </mesh>
    </group>
  ))
}

/** 페어링 한쪽. 두 쪽을 맞대면 노즈콘 하나가 된다 */
function NoseHalf({ design, radius, length, below, half }) {
  const { nose, body, accent } = design.style
  const barrel = length * 0.38
  const geometry = useMemo(() => new LatheGeometry(noseProfile(nose, radius, length - barrel), 32, half * Math.PI, Math.PI), [nose, radius, length, barrel, half])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <group>
      {below < radius * 0.98 && (
        <mesh position={[0, -radius * 0.25, 0]}>
          <cylinderGeometry args={[radius, below, radius * 0.5, 32, 1, true, half * Math.PI, Math.PI]} />
          <meshStandardMaterial color={body} emissive={body} emissiveIntensity={0.25} roughness={0.5} side={DoubleSide} />
        </mesh>
      )}
      <mesh position={[0, barrel / 2, 0]}>
        <cylinderGeometry args={[radius, radius, barrel, 32, 1, true, half * Math.PI, Math.PI]} />
        <meshStandardMaterial color={body} emissive={body} emissiveIntensity={0.25} roughness={0.5} side={DoubleSide} />
      </mesh>
      <mesh position={[0, barrel, 0]} geometry={geometry}>
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.25} roughness={0.5} side={DoubleSide} />
      </mesh>
    </group>
  )
}

/** 탐사선: 임무 모듈, 접시 안테나, 전력 장치, 착륙 다리. 크기는 반지름 0.5 정도로 맞춘다 */
export function CraftModel({ design, burning = false, stowed = false }) {
  const wings = useRef(null)
  useFrame((_, delta) => {
    // 페어링 안에서는 전지판을 접고 있다가 홀로 날기 시작하면 편다
    if (!wings.current) return
    const x = wings.current.scale.x
    wings.current.scale.x = x + ((stowed ? 0.3 : 1) - x) * Math.min(delta * 1.5, 1)
  })
  const { body, accent, flame } = design.style
  const solar = design.power.startsWith('solar')
  const large = design.power.endsWith('Large')
  const landing = design.mission === 'land'
  const paint = (color, extra = {}) => <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.28} roughness={0.55} {...extra} />
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.2, 0.2, 0.3, 8]} />
        {paint('#c9a14a', { metalness: 0.6, roughness: 0.4 })}
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.212, 0.212, 0.07, 8]} />
        {paint(accent)}
      </mesh>
      {design.shield !== 'none' && (
        <mesh position={[0, -0.12, 0]}>
          <cylinderGeometry args={[0.25, 0.25, design.shield === 'heavy' ? 0.1 : 0.05, 24]} />
          {paint('#8d949c', { metalness: 0.7 })}
        </mesh>
      )}
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.19, 0.04, 0.09, 32, 1, true]} />
        {paint(body, { side: DoubleSide })}
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.16, 6]} />
        {paint(body)}
      </mesh>
      <group ref={wings} scale={[stowed ? 0.3 : 1, 1, 1]}>
      {solar ? (
        [-1, 1].map((side) => (
          <group key={side} position={[side * (large ? 0.56 : 0.42), 0, 0]}>
            <mesh>
              <boxGeometry args={[large ? 0.64 : 0.36, 0.24, 0.012]} />
              {paint('#1d3f86', { metalness: 0.3, roughness: 0.3 })}
            </mesh>
            {[-1, 0, 1].map((k) => (
              <mesh key={k} position={[k * (large ? 0.2 : 0.11), 0, 0]}>
                <boxGeometry args={[0.008, 0.245, 0.018]} />
                {paint('#cfd8e6')}
              </mesh>
            ))}
          </group>
        ))
      ) : (
        <group position={[0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.012, 0.012, 0.46, 6]} />
            {paint('#b8bec6')}
          </mesh>
          {(large ? [-0.2, -0.08] : [-0.2]).map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.1, 10]} />
              {paint('#3c4148')}
            </mesh>
          ))}
        </group>
      )}
      </group>
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.035, 0.08, 0.1, 20, 1, true]} />
        {paint('#5a5450', { side: DoubleSide })}
      </mesh>
      {landing &&
        [0, 1, 2, 3].map((i) => (
          <group key={i} rotation={[0, (Math.PI * i) / 2 + Math.PI / 4, 0]}>
            <mesh position={[0.25, -0.2, 0]} rotation={[0, 0, 0.6]}>
              <cylinderGeometry args={[0.012, 0.012, 0.3, 6]} />
              {paint('#b8bec6')}
            </mesh>
            <mesh position={[0.335, -0.325, 0]}>
              <cylinderGeometry args={[0.04, 0.045, 0.015, 12]} />
              {paint(accent)}
            </mesh>
          </group>
        ))}
      {burning && (
        <group position={[0, -0.24, 0]}>
          <Flame radius={0.07} length={0.55} color={design.craftEngine === 'ion' ? '#6fb7ff' : flame} />
        </group>
      )}
    </group>
  )
}

/** 떨어져 나가는 부품: 뒤로 처지며 빙글빙글 돌다가 사라진다. out은 옆으로 밀려나는 방향 */
function Separating({ gone, length, out = null, spin = 0.5, children }) {
  const group = useRef(null)
  const age = useRef(gone ? Infinity : 0)
  useFrame((_, delta) => {
    if (!group.current) return
    if (!gone) age.current = 0
    else if (!simClock.paused) age.current += delta
    const a = age.current
    group.current.visible = a < DEBRIS_SECONDS
    if (a >= DEBRIS_SECONDS) return
    const side = out ? length * (0.12 * a + 0.1 * a * a) : 0
    group.current.position.set((out?.[0] ?? 0) * side, -length * (0.12 * a + 0.22 * a * a), (out?.[1] ?? 0) * side)
    group.current.rotation.set(spin * 0.4 * a * a, 0, (out ? -out[0] : 0.6) * spin * 0.4 * a * a)
    group.current.scale.setScalar(Math.min((DEBRIS_SECONDS - a) / 1.2, 1))
  })
  return <group ref={group}>{children}</group>
}

const DEBRIS_SECONDS = 6

/**
 * @param {object} rocket rocketStats의 결과 (lengths, fairingLength)
 * @param {number} dropped 떨어져 나간 아랫단 수. 모든 단이 떨어지면 탐사선만 남는다
 * @param {boolean} fairing 노즈콘(페어링)이 탐사선을 덮고 있는지
 */
export default function ShipModel({ design, rocket, dropped = 0, boosters = design.booster !== 'none', fairing = true, burning = false }) {
  const { style, name, stages, diameter } = design
  const root = useRef(null)
  const payload = useRef(null)
  const radii = stages.map((stage) => stageDiameter(stage, design) / 2)
  // 짧고 가느다란 윗단은 페어링 안에 들어간 것처럼 같은 굵기로 잇는다
  const noseRadius = Math.max(diameter / 2, ...radii)
  const key = JSON.stringify([style.body, style.accent, style.pattern, name, rocket.lengths.map((l) => l.toFixed(1)), diameter])
  const textures = useMemo(
    () => stages.map((_, i) => bodyTexture(style, name, i, rocket.lengths[i] / (2 * Math.PI * radii[i]))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 무늬에 영향을 주는 값만 모은 key로 다시 그린다
    [key],
  )
  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures])

  const total = rocket.length
  const bases = rocket.lengths.map((_, i) => rocket.lengths.slice(0, i).reduce((a, b) => a + b, 0))
  const top = rocket.lengths.reduce((a, b) => a + b, 0)
  const alone = dropped >= stages.length
  const booster = BOOSTERS[design.booster]

  // 원점은 남은 로켓의 바닥. 단이 떨어지면 새 바닥으로 부드럽게 옮긴다.
  // 홀로 남은 탐사선은 잘 보이도록 크게 키운다.
  const bottom = alone ? top : bases[dropped]
  const stowedScale = (noseRadius * 0.9) / 0.38
  const goal = alone ? { y: top + total * 0.25, scale: total * 0.75 } : { y: top + stowedScale * 0.36, scale: stowedScale }
  const [start] = useState({ bottom, goal }) // 처음에는 움직임 없이 제자리에서 시작한다
  useFrame((_, delta) => {
    const ease = Math.min(delta * 2.2, 1)
    if (root.current) root.current.position.y += (-bottom - root.current.position.y) * ease
    if (payload.current) {
      payload.current.position.y += (goal.y - payload.current.position.y) * ease
      payload.current.scale.setScalar(payload.current.scale.x + (goal.scale - payload.current.scale.x) * ease)
    }
  })

  return (
    <group scale={1 / total}>
      <group ref={root} position={[0, -start.bottom, 0]}>
        {stages.map((stage, i) => (
          <group key={i} position={[0, bases[i], 0]}>
            <Separating gone={i < dropped} length={rocket.lengths[i]}>
              <Stage
                design={design}
                stage={stage}
                index={i}
                length={rocket.lengths[i]}
                radius={radii[i]}
                above={i + 1 < stages.length ? radii[i + 1] : noseRadius}
                texture={textures[i]}
                burning={burning && i === dropped}
                flame={style.flame}
                joined={i > dropped}
              />
            </Separating>
          </group>
        ))}
        {!fairing && (
          <group ref={payload} position={[0, start.goal.y, 0]} scale={start.goal.scale}>
            <CraftModel design={design} burning={burning && alone} stowed={!alone} />
          </group>
        )}
        <group position={[0, top, 0]}>
          {[0, 1].map((half) => (
            <Separating key={half} gone={!fairing} length={rocket.fairingLength} out={[half ? -1 : 1, 0]}>
              <NoseHalf design={design} radius={noseRadius} length={rocket.fairingLength} below={radii[stages.length - 1]} half={half} />
            </Separating>
          ))}
        </group>
        {design.booster !== 'none' &&
          Array.from({ length: design.boosterCount }, (_, i) => {
            const angle = (2 * Math.PI * i) / design.boosterCount
            const out = [Math.cos(angle), Math.sin(angle)]
            const r = radii[0] + booster.diameter / 2
            const length = booster.length
            return (
              <group key={i} position={[r * out[0], 0, r * out[1]]}>
                <Separating gone={!boosters} length={length} out={out}>
                  <mesh position={[0, length / 2, 0]}>
                    <cylinderGeometry args={[booster.diameter / 2, booster.diameter / 2, length, 24]} />
                    <meshStandardMaterial color={style.body} emissive={style.body} emissiveIntensity={0.25} roughness={0.6} />
                  </mesh>
                  <mesh position={[0, length + booster.diameter * 0.6, 0]}>
                    <coneGeometry args={[booster.diameter / 2, booster.diameter * 1.2, 24]} />
                    <meshStandardMaterial color={style.accent} emissive={style.accent} emissiveIntensity={0.25} roughness={0.6} />
                  </mesh>
                  {burning && boosters && <Flame radius={booster.diameter * 0.5} length={length * 0.6} color={style.flame} />}
                </Separating>
              </group>
            )
          })}
      </group>
    </group>
  )
}
