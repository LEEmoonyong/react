import { SearchMoonPhase, Seasons } from 'astronomy-engine'
import { JD_J2000 } from '../astro/constants.js'
import { calendarToJd, jdFromDate, jdToCalendar } from '../astro/time.js'

// 가이드 투어. 단계마다 시간·표시·카메라를 정해 두고, 설명을 읽으며 "다음"으로 넘어간다.
//
// 단계 형식 (tourRunner.js가 적용한다)
//   title, text        제목과 설명 (text의 빈 줄은 문단 구분)
//   time               { at(nowJdUT) → jdUT, rate } — at이 있으면 그 시각으로 옮기고, rate(초/초)가 있으면 그 속도로 재생한다.
//                      rate가 없으면 일시정지한다.
//   display            표시 설정 (scaleMode, showAxes 등)
//   camera             { id, view } 자동 비행 (view는 OrbitCameraRig의 viewDirection 참고)
//   select             정보 패널에 보여 줄 천체 id, null이면 닫기
//   overlay            교육용 오버레이, null이면 끄기

const DAY = 86_400

const yearOf = (jdUT) => jdToCalendar(jdUT).year
const seasonJd = (jdUT, key) => jdFromDate(Seasons(yearOf(jdUT))[key].date)
const utc = (year, month, day, hour = 0, minute = 0) => calendarToJd({ year, month, day, hour, minute })

/** jdUT 이후 처음 오는 달의 위상(0 삭, 90 상현, 180 망, 270 하현)의 JD */
function nextMoonPhase(targetDeg, afterJdUT, limitDays = 40) {
  const found = SearchMoonPhase(targetDeg, afterJdUT - JD_J2000, limitDays)
  return jdFromDate(found.date)
}
/** 지금보다 앞선 가장 최근의 삭 */
const lastNewMoon = (nowJdUT) => nextMoonPhase(0, nowJdUT - 30)

const WIDE_SOLAR_SYSTEM = { id: 'sun', view: { from: 'north', elevationDeg: 70, distance: 30 } }

const BASE_DISPLAY = { scaleMode: 'educational', cameraMode: 'orbit', showOrbits: true, showLabels: true }

export const TOURS = [
  {
    id: 'seasons',
    title: '계절은 왜 생길까?',
    summary: '기울어진 자전축과 공전으로 여름과 겨울이 생기는 까닭',
    steps: [
      {
        title: '지구는 기울어진 채 태양을 돕니다',
        text: '지구는 1년에 한 번 태양 주위를 돌고(공전), 하루에 한 번 스스로 돕니다(자전).\n\n자전축은 공전 궤도면에 대해 약 23.4° 기울어져 있고, 1년 내내 거의 같은 방향(북극성 쪽)을 가리킵니다.',
        time: { at: (now) => seasonJd(now, 'jun_solstice') },
        display: { ...BASE_DISPLAY, showAxes: true },
        camera: WIDE_SOLAR_SYSTEM,
        select: null,
        overlay: null,
      },
      {
        title: '6월 하지 — 북반구의 여름',
        text: '북극이 태양 쪽으로 기울어 있습니다. 북반구는 햇빛을 높은 각도로, 더 오래 받아 여름이 됩니다. 북극 주변은 하루 종일 해가 지지 않아요.\n\n같은 날 남반구는 햇빛이 비스듬히 들고 낮이 짧아 겨울입니다.',
        time: { at: (now) => seasonJd(now, 'jun_solstice') },
        camera: { id: 'earth', view: { from: 'sunSide', distanceFactor: 7 } },
      },
      {
        title: '12월 동지 — 북반구의 겨울',
        text: '반년 뒤 지구는 태양의 반대편에 있습니다. 자전축은 같은 방향을 가리키므로 이번에는 남극이 태양 쪽을 향합니다.\n\n남반구가 여름, 북반구가 겨울이 됩니다.',
        time: { at: (now) => seasonJd(now, 'dec_solstice') },
        camera: { id: 'earth', view: { from: 'sunSide', distanceFactor: 7 } },
      },
      {
        title: '3월 춘분 — 낮과 밤이 같아요',
        text: '춘분과 추분에는 자전축이 태양 쪽으로도, 반대쪽으로도 기울지 않습니다. 낮과 밤의 경계가 북극과 남극을 지나서 지구 어디서나 낮과 밤의 길이가 거의 같습니다.',
        time: { at: (now) => seasonJd(now, 'mar_equinox') },
        camera: { id: 'earth', view: { from: 'sunSide', distanceFactor: 7 } },
      },
      {
        title: '1년을 돌려 봅시다',
        text: '지금 시간이 1주/초로 흐르고 있습니다. 공전하는 동안 태양을 향하는 반구가 번갈아 바뀌는 것이 계절의 원인입니다.\n\n태양과의 거리 때문이 아니에요. 지구는 1월 초에 태양과 가장 가깝지만(근일점) 그때 북반구는 겨울입니다.',
        time: { at: (now) => seasonJd(now, 'mar_equinox'), rate: 7 * DAY },
        camera: WIDE_SOLAR_SYSTEM,
      },
    ],
  },
  {
    id: 'mars-retrograde',
    title: '화성은 왜 거꾸로 갈까?',
    summary: '지구가 화성을 앞지를 때 생기는 역행 운동',
    steps: [
      {
        title: '밤하늘에서 뒷걸음질하는 화성',
        text: '화성은 보통 별들 사이를 서쪽에서 동쪽으로 조금씩 옮겨 갑니다. 그런데 몇 달 동안은 거꾸로 가는 것처럼 보일 때가 있습니다. 이것을 역행이라고 합니다.\n\n노란 선은 지구에서 화성을 바라보는 시선이고, 지구를 둘러싼 흐린 원은 별이 있는 먼 밤하늘을 나타냅니다.',
        time: { at: () => utc(2026, 11, 1) },
        // 하늘 원이 지구를 중심으로 하므로 지구를 따라가며 위에서 본다. 그리드·별자리는 자취를 가리지 않게 끈다
        display: {
          ...BASE_DISPLAY,
          showAxes: false,
          showGrid: false,
          showConstellations: false,
          showAsteroidBelt: false,
          showKuiperBelt: false,
        },
        camera: { id: 'earth', view: { from: 'north', elevationDeg: 80, distance: 50 } },
        select: null,
        overlay: { type: 'sightline', from: 'earth', to: 'mars', startJdUT: utc(2026, 11, 1), endJdUT: utc(2027, 6, 1) },
      },
      {
        title: '시간을 흘려 보세요',
        text: '시간이 1주/초로 흐릅니다. 시선 끝이 하늘 원 위에 남기는 노란 자취를 지켜보세요.\n\n지구가 화성보다 빨리 돌기 때문에 1월 중순쯤 자취가 멈칫하더니 거꾸로 움직입니다.',
        time: { rate: 7 * DAY },
      },
      {
        title: '2027년 2월 19일 — 충',
        text: '태양–지구–화성이 일직선에 놓이는 순간입니다(충). 안쪽 궤도를 도는 지구가 화성을 앞지르고 있어요.\n\n고속도로에서 빠른 차가 느린 차를 추월할 때 느린 차가 뒤로 밀려나는 것처럼 보이는 것과 같은 원리입니다. 이 무렵 화성은 지구와 가깝고 가장 밝습니다.',
        time: { at: () => utc(2027, 2, 19, 15, 44) },
      },
      {
        title: '다시 앞으로',
        text: '2027년의 역행은 1월 12일부터 4월 3일까지 약 80일입니다. 4월 초 화성은 다시 멈칫한 뒤 원래 방향으로 나아갑니다.\n\n목성·토성 같은 바깥 행성도 지구가 앞지를 때마다 같은 이유로 역행합니다.',
        time: { at: () => utc(2027, 4, 3), rate: 7 * DAY },
      },
    ],
  },
  {
    id: 'moon-phases',
    title: '달의 모양은 왜 바뀔까?',
    summary: '태양빛을 받는 달을 지구에서 보는 각도가 바뀌며 생기는 위상',
    steps: [
      {
        title: '달은 스스로 빛나지 않아요',
        text: '달은 태양빛을 반사해 빛납니다. 태양을 향한 절반은 늘 밝고, 반대쪽 절반은 어둡습니다.\n\n위에서 내려다본 지구와 달입니다. 지금은 달이 태양과 지구 사이에 있는 삭(신월) 무렵이에요.',
        time: { at: (now) => lastNewMoon(now) },
        display: { ...BASE_DISPLAY, showAxes: false },
        camera: { id: 'earth', view: { from: 'north', elevationDeg: 80, distance: 3.2 } },
        select: 'moon',
        overlay: null,
      },
      {
        title: '한 달을 돌려 봅시다',
        text: '시간이 1일/초로 흐릅니다. 달은 약 29.5일마다 태양 기준으로 지구를 한 바퀴 돕니다.\n\n지구에서 보이는 밝은 부분의 비율이 바뀌는 것을 오른쪽 정보 패널의 "위상"에서 함께 보세요.',
        time: { at: (now) => lastNewMoon(now), rate: DAY },
      },
      {
        title: '상현달',
        text: '달이 태양에서 90° 떨어졌습니다. 지구에서 보면 밝은 면과 어두운 면이 반씩 보입니다. 북반구에서는 오른쪽 절반이 밝은 반달이에요.\n\n지금 화면은 지구 쪽에서 달을 바라본 모습입니다.',
        time: { at: (now) => nextMoonPhase(90, lastNewMoon(now)) },
        camera: { id: 'moon', view: { from: 'fromParent', distanceFactor: 6 } },
      },
      {
        title: '보름달',
        text: '지구가 태양과 달 사이에 있어 달의 밝은 면 전체가 보입니다.\n\n세 천체가 정확히 일직선에 놓이면 지구 그림자가 달을 가리는 월식이 일어납니다.',
        time: { at: (now) => nextMoonPhase(180, lastNewMoon(now)) },
        camera: { id: 'moon', view: { from: 'fromParent', distanceFactor: 6 } },
      },
      {
        title: '다시 삭',
        text: '달이 다시 태양과 지구 사이로 왔습니다. 밝은 면이 지구 반대쪽을 향해 거의 보이지 않아요. 정확히 일직선이면 일식이 일어납니다.\n\n달의 궤도가 지구 공전 궤도면에 약 5° 기울어져 있어서 일식과 월식은 매달이 아니라 1년에 몇 번만 일어납니다.',
        time: { at: (now) => nextMoonPhase(0, nextMoonPhase(180, lastNewMoon(now))) },
        camera: { id: 'moon', view: { from: 'fromParent', distanceFactor: 6 } },
      },
    ],
  },
]

export const tourById = (id) => TOURS.find((tour) => tour.id === id) ?? null
