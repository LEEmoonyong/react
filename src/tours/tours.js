import { SearchMoonPhase, Seasons } from 'astronomy-engine'
import { JD_J2000 } from '../astro/constants.js'
import { eclipticToScene } from '../astro/frames.js'
import { calendarToJd, jdFromDate, jdToCalendar } from '../astro/time.js'
import { GALAXY_KEY, galacticDirectionScene } from '../sim/galaxyScene.js'
import { getNearbyStars } from '../sim/nearbyStars.js'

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

const HOUR = 3_600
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

// 보이저 2호 그랜드 투어 (사건 시각은 data/space/missions.js와 같다)
const voyagerDisplay = {
  ...BASE_DISPLAY,
  showAxes: false,
  showSpacecraftPaths: true,
  showHeliosphere: true,
  showAsteroidBelt: false,
  showKuiperBelt: false,
}
const flybyStep = (title, text, date, planet, distance) => ({
  title,
  text,
  time: { at: () => utc(...date) },
  camera: { id: planet, view: { from: 'sun', elevationDeg: 25, distance } },
  select: 'voyager2',
})

TOURS.push({
  id: 'voyager2',
  title: '보이저 2호의 그랜드 투어',
  summary: '거대 행성 네 곳을 모두 지나 성간 공간까지 간 여정',
  steps: [
    {
      title: '1977년 8월 20일 — 발사',
      text: '보이저 2호는 1977년 8월 20일 미국 케이프커내버럴에서 발사되었습니다. 목성·토성·천왕성·해왕성이 한쪽에 모이는 약 175년 만의 배치를 이용해, 한 행성의 중력으로 다음 행성으로 방향을 바꾸는 "그랜드 투어"를 떠났습니다.\n\n노란 모형과 푸른 선이 보이저 2호와 그 궤적입니다. 밝은 부분은 지나온 길입니다.',
      time: { at: () => utc(1977, 8, 21) },
      display: voyagerDisplay,
      camera: { id: 'sun', view: { from: 'north', elevationDeg: 65, distance: 70 } },
      select: 'voyager2',
      overlay: null,
    },
    flybyStep(
      '1979년 7월 9일 — 목성',
      '발사 2년 만에 목성에 닿았습니다. 대적점과 목성의 고리, 이오의 화산 활동을 관측했습니다.\n\n목성의 중력이 탐사선을 끌어당겼다 놓으며 속도와 방향을 바꿔 토성으로 보냈습니다(중력 도움).',
      [1979, 7, 9, 22, 29],
      'jupiter',
      4,
    ),
    flybyStep(
      '1981년 8월 26일 — 토성',
      '토성의 고리와 위성들을 관측했습니다. 먼저 간 보이저 1호는 타이탄을 보려고 궤도면을 벗어났지만, 보이저 2호는 천왕성으로 가는 길을 택했습니다.',
      [1981, 8, 26, 3, 24],
      'saturn',
      5,
    ),
    flybyStep(
      '1986년 1월 24일 — 천왕성',
      '지금까지 천왕성을 가까이에서 본 유일한 탐사선입니다. 새 위성 10개와 고리 2개를 찾았고, 자전축이 거의 누운 행성의 자기장을 처음 측정했습니다.',
      [1986, 1, 24, 17, 59],
      'uranus',
      3,
    ),
    flybyStep(
      '1989년 8월 25일 — 해왕성',
      '해왕성의 대흑점과 초속 600 m에 이르는 바람, 위성 트리톤의 질소 간헐천을 관측했습니다. 탐사선이 지나간 가장 먼 행성입니다.\n\n교육용 스케일에서는 행성을 크게 그려서, 근접 통과하는 동안 탐사선을 행성 구 바깥으로 옮겨 보여 줍니다.',
      [1989, 8, 25, 3, 56],
      'neptune',
      3,
    ),
    {
      title: '2018년 11월 5일 — 성간 공간으로',
      text: '태양에서 약 119 AU 떨어진 곳에서 태양풍이 성간 물질과 만나는 경계(태양권계면)를 지났습니다. 보라색 점선이 그 경계의 개략도입니다.\n\n보이저 1호(2012년)에 이어 두 번째로 성간 공간에 들어간 탐사선입니다.',
      time: { at: () => utc(2018, 11, 5) },
      camera: { id: 'sun', view: { from: 'north', elevationDeg: 35, distance: 260 } },
    },
    {
      title: '지금의 보이저 2호',
      text: '보이저 2호는 지금도 지구와 교신하고 있습니다. 오른쪽 정보 패널의 "전파 도달 시간"은 명령이 탐사선에 닿는 데 걸리는 시간입니다.\n\n탐사선에는 지구의 소리와 사진을 담은 황금 레코드가 실려 있습니다.',
      time: { at: (now) => now },
      // 안테나가 지구(≈ 태양 쪽)를 향하므로 옆에서 비스듬히 봐야 모형 모양이 보인다
      camera: { id: 'voyager2', view: { from: 'sunSide', elevationDeg: 30, distanceFactor: 12 } },
      select: 'voyager2',
    },
  ],
})

// 알파 센타우리로 (근처 항성은 실제 스케일에서 본다)
const ALPHA_CENTAURI = 'star:71456'
const LIGHT_YEAR = 63_241.077

TOURS.push({
  id: 'alpha-centauri',
  title: '가장 가까운 별, 알파 센타우리',
  summary: '태양계를 떠나 4.3광년 떨어진 이웃 별까지',
  steps: [
    {
      title: '태양계의 끝',
      text: '실제 크기로 본 태양계입니다. 점선은 태양풍이 닿는 경계(태양권계면, 약 120 AU)의 개략도예요.\n\n보이저 1호가 50년 가까이 날아 이 경계를 넘었지만, 가장 가까운 별까지는 그보다 2,000배 이상 더 가야 합니다.',
      time: { at: (now) => now },
      display: {
        ...BASE_DISPLAY,
        scaleMode: 'real',
        showNearbyStars: true,
        showHeliosphere: true,
        showSpacecraftPaths: true,
        showAsteroidBelt: false,
        showKuiperBelt: false,
        showGrid: false,
        showAxes: false,
      },
      camera: { id: 'sun', view: { from: 'north', elevationDeg: 55, distance: 450 } },
      select: null,
      overlay: null,
    },
    {
      title: '태양 주변 20광년',
      text: '태양에서 20광년 안에는 별이 100개쯤 있습니다. 대부분은 맨눈으로 보이지 않는 어둡고 붉은 왜성이에요.\n\n노란 이름표는 밤하늘에서 잘 알려진 별들입니다. 시리우스(8.6광년)와 프로키온(11.5광년)도 이웃입니다.',
      camera: { id: 'sun', view: { from: 'north', elevationDeg: 50, distance: 20 * LIGHT_YEAR } },
    },
    {
      title: '알파 센타우리',
      text: '태양에서 약 4.3광년 떨어진 알파 센타우리는 별 세 개가 묶인 항성계입니다. 태양과 비슷한 A, 조금 작은 B, 그리고 더 가까운 적색왜성 프록시마 센타우리가 있어요.\n\n빛으로 4년 넘게 걸리고, 초속 17 km인 보이저 1호로는 약 7만 5천 년이 걸립니다.',
      camera: { id: ALPHA_CENTAURI },
      select: ALPHA_CENTAURI,
    },
    {
      title: '알파 센타우리에서 본 태양',
      text: '알파 센타우리 곁에서 태양 쪽을 돌아보았습니다. 태양은 카시오페이아자리의 W 모양 옆에서 0.5등급쯤의 밝은 별로 보입니다.\n\n가까운 별들은 자리가 조금씩 옮겨 가지만, 멀리 있는 별들로 이루어진 별자리는 4광년쯤 움직여서는 거의 그대로예요.',
      camera: {
        id: 'sun',
        // 태양에서 알파 센타우리 쪽으로, 알파 센타우리보다 조금 태양 쪽에서 태양을 바라본다
        view: () => {
          const star = getNearbyStars().byKey.get(ALPHA_CENTAURI)
          if (!star) return { from: 'north', distance: 4.3 * LIGHT_YEAR }
          const p = eclipticToScene(star.position)
          return { direction: [p.x, p.y, p.z], distance: star.distanceAU - 2000 }
        },
      },
      select: 'sun',
    },
  ],
})

// 은하 좌표 방향(대상에서 카메라 쪽)
const galactic = (l, b) => {
  const p = galacticDirectionScene(l, b)
  return [p.x, p.y, p.z]
}

TOURS.push({
  id: 'milky-way',
  title: '우리 은하 속 태양의 자리',
  summary: '이웃 별들에서 10만 광년 은하 전체까지 멀어져 보기',
  steps: [
    {
      title: '태양 주변 100광년',
      text: '태양에서 100광년 안의 별 약 4천 개를 실제 위치에 그렸습니다. 이만큼 멀어져도 우리 은하의 아주 작은 조각일 뿐이에요.\n\n지금부터 천 배 넘게 더 멀어져 은하 전체를 보겠습니다.',
      time: { at: (now) => now },
      display: {
        ...BASE_DISPLAY,
        scaleMode: 'real',
        showNearbyStars: true,
        showGalaxy: true,
        showGalacticGrid: false,
        showHeliosphere: false,
        showSpacecraftPaths: false,
        showAsteroidBelt: false,
        showKuiperBelt: false,
        showGrid: false,
        showAxes: false,
      },
      camera: { id: 'sun', view: { direction: galactic(150, 40), distance: 160 * LIGHT_YEAR } },
      select: null,
      overlay: null,
    },
    {
      title: '오리온 팔 속의 태양',
      text: '9천 광년 위에서 내려다본 태양 근처입니다. 태양은 별이 모인 긴 띠, 오리온 팔(국부 팔) 안에 있습니다.\n\n더 멀어지면 밤하늘의 별과 은하수 대신 은하 모형이 나타납니다. 점 하나하나는 별 수백만 개가 모인 구름이에요.',
      camera: { id: 'sun', view: { direction: galactic(160, 70), distance: 9_000 * LIGHT_YEAR } },
    },
    {
      title: '위에서 본 우리 은하',
      text: '은하 북극 쪽 13만 광년 위에서 본 우리 은하입니다. 가운데 막대에서 나선팔이 감겨 나가고, 노란 동그라미가 태양입니다.\n\n태양은 은하 중심에서 약 2만 6,600광년 떨어져 있고, 초속 236 km로 2억 1,200만 년에 한 바퀴 돕니다.',
      camera: { id: GALAXY_KEY, view: { direction: galactic(0, 90), distance: 135_000 * LIGHT_YEAR } },
      select: GALAXY_KEY,
    },
    {
      title: '옆에서 본 우리 은하',
      text: '옆에서 보면 원반은 두께가 1천 광년쯤으로 아주 납작하고, 가운데만 볼록합니다. 가운데를 가르는 어두운 띠는 먼지예요.\n\n우리는 이 원반 안에 있어서, 밤하늘에서는 원반이 하늘을 한 바퀴 두르는 은하수 띠로 보입니다.',
      // 은경 96°는 황도 북극(화면 위쪽)을 은하면에 내린 방향이라, 이쪽에서 보면 원반이 화면에 수평으로 누워 보인다
      camera: { id: GALAXY_KEY, view: { direction: galactic(96.4, 4), distance: 110_000 * LIGHT_YEAR } },
    },
    {
      title: '은하 중심, 궁수자리 A*',
      text: '은하 중심에는 태양 질량의 약 430만 배인 블랙홀 궁수자리 A*가 있습니다. 가까운 별들이 이 보이지 않는 천체를 십수 년 주기로 돕니다.\n\n노랗게 빛나는 막대는 나이 든 별이 많은 곳이고, 푸른 나선팔에서는 새 별이 태어납니다.',
      camera: { id: GALAXY_KEY, view: { direction: galactic(180, 40), distance: 16_000 * LIGHT_YEAR } },
    },
    {
      title: '지구에서 본 은하 중심',
      text: '태양계로 돌아와 태양 너머 은하 중심 쪽을 보았습니다. 보라색 선이 은하 적도, 노란 원이 은하 중심 방향이에요.\n\n은하 중심은 궁수자리에 있어서, 여름밤 남쪽 하늘의 궁수자리 쪽 은하수가 가장 두껍고 밝습니다.',
      display: { showGalacticGrid: true, showConstellations: true, showOrbits: false, showLabels: false },
      // 태양 뒤(은하 반중심 쪽)에서 태양 너머 은하 중심 방향을 본다
      camera: { id: 'sun', view: { direction: galactic(180, -3), distance: 40 } },
      select: GALAXY_KEY,
    },
  ],
})

// 외계행성 투어에 쓰는 별·행성 key (public/data/exoplanets.json, nearby-stars.json)
const PROXIMA = 'star:70666'
const PEGASI_51 = 'star:112997'
const TRAPPIST_1 = 'star:x-trappist-1'

TOURS.push({
  id: 'exoplanets',
  title: '다른 별의 행성들',
  summary: '가장 가까운 외계행성부터 일곱 행성의 트라피스트-1까지',
  steps: [
    {
      title: '가장 가까운 외계행성, 프록시마 b',
      text: '태양에서 가장 가까운 별 프록시마 센타우리(4.2광년) 둘레에도 행성이 있습니다. 프록시마 b는 11.2일마다 별을 돌고, 지구보다 조금 무겁습니다.\n\n어두운 적색왜성이라 별에 아주 가까워도(0.05 AU) 생명 가능 지대(초록 띠) 안에 들어갑니다. 2016년 별이 흔들리는 것을 재어 찾았어요.',
      time: { at: (now) => now, rate: DAY },
      display: {
        ...BASE_DISPLAY,
        scaleMode: 'real',
        showNearbyStars: true,
        showExoplanets: true,
        showHeliosphere: false,
        showSpacecraftPaths: false,
        showAsteroidBelt: false,
        showKuiperBelt: false,
        showGrid: false,
        showAxes: false,
      },
      camera: { id: PROXIMA, view: { from: 'north', distance: 0.25 } },
      select: 'planet:proxima-cen:b',
      overlay: null,
    },
    {
      title: '처음 찾은 뜨거운 목성, 페가수스자리 51 b',
      text: '페가수스자리 51 b는 1995년 처음 찾은, 태양 같은 별의 외계행성입니다. 목성만 한 행성이 수성보다 훨씬 가까이에서 4.2일에 한 바퀴 돌아요.\n\n이런 \'뜨거운 목성\'은 예상 밖이라 행성이 만들어지는 이론을 바꾸었고, 발견자들은 2019년 노벨 물리학상을 받았습니다. 시간은 1초에 하루씩 흐릅니다.',
      time: { rate: DAY },
      camera: { id: PEGASI_51, view: { from: 'north', distance: 0.22 } },
      select: 'planet:51-peg:b',
    },
    {
      title: '일곱 행성, 트라피스트-1',
      text: '40광년 떨어진 트라피스트-1에는 지구만 한 행성 일곱 개가 있습니다. 모두 수성 궤도보다 훨씬 안쪽에 모여 1.5일~19일마다 돕니다.\n\n별이 태양보다 2,000배 가까이 어두워서 e·f·g 세 행성이 생명 가능 지대에 들어갑니다. 궤도선 색은 행성 크기에 따른 종류를 나타내요.',
      time: { rate: 6 * HOUR },
      camera: { id: TRAPPIST_1, view: { from: 'north', distance: 0.16 } },
      select: TRAPPIST_1,
    },
    {
      title: '지구에서 보면 옆으로 누운 궤도',
      text: '이번에는 지구 쪽에서 트라피스트-1을 보았습니다. 궤도들이 한 줄로 누워 있지요.\n\n그래서 행성이 차례로 별 앞을 지나가며 별빛을 조금씩 가립니다. 이 \'통과\'로 일곱 행성을 모두 찾았고, 공전 주기와 크기를 알아냈습니다.',
      time: { rate: HOUR },
      camera: {
        id: TRAPPIST_1,
        // 트라피스트-1에서 태양 쪽으로 조금 떨어져 별을 본다
        view: () => {
          const star = getNearbyStars().byKey.get(TRAPPIST_1)
          if (!star) return { from: 'north', distance: 0.16 }
          const p = eclipticToScene(star.position)
          const length = Math.hypot(p.x, p.y, p.z)
          return { direction: [-p.x / length, -p.y / length, -p.z / length], distance: 0.14 }
        },
      },
    },
    {
      title: '생명 가능 지대의 트라피스트-1 e',
      text: '생명 가능 지대 한가운데 있는 트라피스트-1 e입니다. 크기와 질량이 지구와 비슷하고 6.1일마다 한 바퀴 돌아요.\n\n정보 패널의 \'케플러 제3법칙으로 주기 확인\'을 열면, 별 질량과 궤도 크기로 계산한 주기가 관측값과 맞는 것을 볼 수 있습니다. 태양계 행성과 같은 법칙입니다.',
      time: { rate: 6 * HOUR },
      camera: { id: 'planet:trappist-1:e' },
      select: 'planet:trappist-1:e',
    },
  ],
})

export const tourById = (id) => TOURS.find((tour) => tour.id === id) ?? null
