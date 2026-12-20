import { create } from 'zustand'
import { DEFAULT_SITE } from '../data/observerSites.js'
import { GALAXY_KEY } from '../sim/galaxyScene.js'

const DISPLAY_KEYS = [
  'scaleMode',
  'cameraMode',
  'showOrbits',
  'showLabels',
  'showConstellations',
  'showGrid',
  'showCelestialLines',
  'showAxes',
  'showAsteroidBelt',
  'showNearEarth',
  'showKuiperBelt',
  'showSpacecraftPaths',
  'showHeliosphere',
  'showNearbyStars',
  'showGalaxy',
  'showGalacticGrid',
  'showExoplanets',
  'showHorizonGrid',
  'showLandscape',
  'showAtmosphere',
  'realisticLight',
]

// 화면 설정과 선택 상태. 시뮬레이션 시각은 sim/simClock.js의 가변 시계가 다룬다.
export const useSimStore = create((set) => ({
  scaleMode: 'educational',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',

  showOrbits: true,
  showLabels: true,
  showConstellations: true,
  showGrid: true,
  showCelestialLines: true,
  showAxes: false,
  /** 소천체 점 무리: 소행성대·트로이군 / 근지구 소행성 / 카이퍼 벨트·켄타우루스 */
  showAsteroidBelt: true,
  showNearEarth: false,
  showKuiperBelt: true,
  /** 외태양계: 탐사선 궤적, 태양권 경계 개략도 */
  showSpacecraftPaths: true,
  showHeliosphere: true,
  /** 근처 항성(100광년 이내)을 실제 3D 위치에 */
  showNearbyStars: true,
  /** 우리 은하 3D 모형 (실제 스케일에서만 그린다) */
  showGalaxy: true,
  /** 천구에 은하 적도·은하 중심 방향 */
  showGalacticGrid: false,
  /** 외계행성계 (주인 별 가까이 가거나 고르면 궤도·행성) */
  showExoplanets: true,
  realisticLight: false,

  /** 카메라 모드: orbit(대상 주위 회전) | fly(자유 비행) | ground(지표면에서 하늘 보기) */
  cameraMode: 'orbit',
  /** 자유 비행 시점 방식: true면 수평 고정(롤 없음), false면 6DOF(Q/E 롤) */
  horizonLock: true,
  invertY: false,
  /** 터치 조작판(가상 조이스틱). 터치 화면이면 처음부터 켠다 */
  showTouchControls:
    typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0),
  /** 자유 비행 속도 단계 (휠로 1.25배씩) */
  speedLevel: 1,

  /** 정보 패널에 보이는 천체 */
  selectedId: null,
  /** 마우스를 올린 천체 (궤도선 강조) */
  hoveredId: null,
  /** 카메라가 따라가는 천체 */
  followId: null,
  /** 자동 비행 요청 { id, seq, view }. seq가 바뀔 때마다 비행을 새로 시작한다 (view는 OrbitCameraRig 참고) */
  gotoRequest: null,

  /** 열린 대화 상자: 'help' | 'about' | 'site' | 'events' | 'lab' | null */
  dialog: null,
  searchOpen: false,
  /** 왼쪽 천체 목록. 좁은 화면(태블릿 세로 등)에서는 닫힌 채로 시작한다 */
  sidebarOpen: typeof window === 'undefined' || window.innerWidth >= 900,
  /** 진행 중인 가이드 투어 { id, step } */
  tour: null,
  /** 교육용 오버레이 (예: 화성 역행 시선) */
  overlay: null,

  /** 지표면 관측: 관측지 { id, name, latitude, longitude, height, timeZone } */
  observerSite: DEFAULT_SITE,
  showHorizonGrid: false,
  /** 산·숲 풍경. 끄면 평평한 지평선 */
  showLandscape: true,
  /** 낮 하늘(대기) 표현. 끄면 낮에도 별이 보인다 */
  showAtmosphere: true,
  /** 지표면 관측 시점 이동 요청 { azimuth, altitude, seq } */
  groundLookRequest: null,

  setScaleMode: (scaleMode) => set({ scaleMode }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  // V: 궤도 ⇄ 자유 비행. 지표면 관측 중에 누르면 궤도 모드로 돌아간다
  toggleCameraMode: () => set((state) => ({ cameraMode: state.cameraMode === 'orbit' ? 'fly' : 'orbit' })),
  toggleHorizonLock: () => set((state) => ({ horizonLock: !state.horizonLock })),
  toggleTouchControls: () => set((state) => ({ showTouchControls: !state.showTouchControls })),
  setSpeedLevel: (speedLevel) => set({ speedLevel }),
  // 휠·+/- 키: 한 단계에 ×1.25, 0.001~1000 범위
  stepSpeedLevel: (steps) =>
    set((state) => ({ speedLevel: Math.min(Math.max(state.speedLevel * 1.25 ** steps, 1e-3), 1e3) })),
  setTimeZone: (timeZone) => set({ timeZone }),

  select: (id) => set({ selectedId: id }),
  clearSelection: () => set({ selectedId: null, followId: null }),
  setHovered: (hoveredId) => set({ hoveredId }),
  setFollowId: (followId) => set({ followId }),
  /**
   * 천체로 자동 비행.
   * @param {string} id
   * @param {{select?: boolean, view?: object}} [options] select=false면 정보 패널을 열지 않는다
   */
  goto: (id, { select = true, view = null } = {}) =>
    set((state) => ({
      ...(select ? { selectedId: id } : {}),
      // 은하 모형은 실제 스케일에만 있다
      ...(id === GALAXY_KEY ? { scaleMode: 'real', showGalaxy: true } : {}),
      gotoRequest: { id, seq: (state.gotoRequest?.seq ?? 0) + 1, view },
    })),

  openDialog: (dialog) => set({ dialog, searchOpen: false }),
  closeDialog: () => set({ dialog: null }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),

  startTour: (id) => set({ tour: { id, step: 0 }, dialog: null, searchOpen: false }),
  setTourStep: (step) => set((state) => (state.tour ? { tour: { ...state.tour, step } } : {})),
  endTour: () => set({ tour: null, overlay: null }),
  setOverlay: (overlay) => set({ overlay }),
  setObserverSite: (observerSite) =>
    set(observerSite.timeZone ? { observerSite, timeZone: observerSite.timeZone } : { observerSite }),
  toggleHorizonGrid: () => set((state) => ({ showHorizonGrid: !state.showHorizonGrid })),
  toggleLandscape: () => set((state) => ({ showLandscape: !state.showLandscape })),
  toggleAtmosphere: () => set((state) => ({ showAtmosphere: !state.showAtmosphere })),
  lookAtSky: (azimuth, altitude) =>
    set((state) => ({ groundLookRequest: { azimuth, altitude, seq: (state.groundLookRequest?.seq ?? 0) + 1 } })),
  /** 표시 설정을 한꺼번에 바꾼다 (투어용). 알 수 없는 키는 무시한다 */
  applyDisplay: (display) =>
    set(Object.fromEntries(Object.entries(display).filter(([key]) => DISPLAY_KEYS.includes(key)))),

  toggleOrbits: () => set((state) => ({ showOrbits: !state.showOrbits })),
  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),
  toggleConstellations: () => set((state) => ({ showConstellations: !state.showConstellations })),
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleCelestialLines: () => set((state) => ({ showCelestialLines: !state.showCelestialLines })),
  toggleAxes: () => set((state) => ({ showAxes: !state.showAxes })),
  toggleAsteroidBelt: () => set((state) => ({ showAsteroidBelt: !state.showAsteroidBelt })),
  toggleNearEarth: () => set((state) => ({ showNearEarth: !state.showNearEarth })),
  toggleKuiperBelt: () => set((state) => ({ showKuiperBelt: !state.showKuiperBelt })),
  toggleSpacecraftPaths: () => set((state) => ({ showSpacecraftPaths: !state.showSpacecraftPaths })),
  toggleHeliosphere: () => set((state) => ({ showHeliosphere: !state.showHeliosphere })),
  toggleNearbyStars: () => set((state) => ({ showNearbyStars: !state.showNearbyStars })),
  toggleGalaxy: () => set((state) => ({ showGalaxy: !state.showGalaxy })),
  toggleGalacticGrid: () => set((state) => ({ showGalacticGrid: !state.showGalacticGrid })),
  toggleExoplanets: () => set((state) => ({ showExoplanets: !state.showExoplanets })),
  toggleRealisticLight: () => set((state) => ({ realisticLight: !state.realisticLight })),
}))
