import { ORBITING_IDS } from '../data/bodies.js'

// 프레임마다 SimulationDriver가 채우는 씬 좌표. React state를 거치지 않는다.
export const bodyPositions = new Map(ORBITING_IDS.map((id) => [id, { x: 0, y: 0, z: 0 }]))
