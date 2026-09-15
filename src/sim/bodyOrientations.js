import { Quaternion } from 'three'
import { BODY_IDS } from '../data/bodies.js'

// 프레임마다 SimulationDriver가 채우는 천체 방향(자전축 기울기 + 자전각).
// 로컬 +Y가 자전축 북극, +X가 본초자오선(경도 0도), -Z가 동경 90도다.
// three.js SphereGeometry에 등장방형 텍스처를 입히면 경도 0도가 +X에 오므로 그대로 맞는다.
export const bodyOrientations = new Map(BODY_IDS.map((id) => [id, new Quaternion()]))
