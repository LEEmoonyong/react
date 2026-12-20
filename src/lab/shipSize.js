import { AU_KM } from '../astro/constants.js'

// 우주선 모형의 씬 길이. 실제 크기(수십 m)로는 보이지 않으므로 크게 그린다.
export const shipSceneSize = (mode) => (mode === 'real' ? 900 / AU_KM : 0.045)
