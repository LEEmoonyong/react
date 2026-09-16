# 3D 태양계 시뮬레이터

React + Three.js로 만드는 교육용 3D 우주 시뮬레이터입니다. 실제 시각이나 원하는 날짜의
천체 위치를 보여 주고, 궤도 카메라와 자유 비행으로 태양계를 관찰합니다.

전체 설계와 단계별 계획은 [PLAN.md](PLAN.md)에 있습니다.

## 실행

```bash
npm install
npm run dev
```

## 명령

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm test` | 단위 테스트 1회 실행 |
| `npm run test:watch` | 단위 테스트 감시 모드 |
| `npm run lint` | oxlint 검사 |
| `node scripts/fetch-textures.mjs` | Solar System Scope 텍스처를 받아 WebP로 변환해 `public/textures/` 재생성 |
| `node scripts/fetch-sky-data.mjs` | d3-celestial에서 별·별자리 데이터를 받아 `src/data/sky/` 재생성 |
| `node scripts/fetch-small-body-elements.mjs` | JPL Horizons에서 왜소행성 궤도 요소를 받아 `src/data/smallBodyElements.js` 재생성 |

## 주요 기술

`three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`,
`zustand`, `astronomy-engine`, `vitest`

React는 `~19.2.8`로 고정되어 있습니다. `@react-three/fiber` 9.7이 React 19.3 미만만
지원하기 때문입니다.
