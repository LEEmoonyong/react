import { useSimStore } from '../../store/useSimStore.js'
import Dialog from '../common/Dialog.jsx'

const link = (href, text) => (
  <a href={href} target="_blank" rel="noreferrer">
    {text}
  </a>
)

// 출처(CC BY 4.0 표기 포함)와 계산 방식·정확도 안내
export default function AboutDialog() {
  const closeDialog = useSimStore((state) => state.closeDialog)

  return (
    <Dialog title="출처와 계산 방식" onClose={closeDialog} className="about-dialog">
      <section>
        <h3>데이터와 이미지 출처</h3>
        <ul>
          <li>
            행성·태양·달 텍스처: {link('https://www.solarsystemscope.com/textures/', 'Solar System Scope')} —{' '}
            {link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. WebP로 변환하고 크기를 줄였습니다.
          </li>
          <li>
            별·별자리: {link('https://github.com/ofrohn/d3-celestial', 'd3-celestial')}(BSD-3-Clause), 원본 XHIP
            (Anderson &amp; Francis 2012). 별자리 한국어 이름은 한국천문학회 표기를 따랐습니다.
          </li>
          <li>
            근처 항성(100광년 안 약 4천 개)의 3D 위치·밝기·분광형:{' '}
            {link('https://github.com/astronexus/HYG-Database', 'HYG 데이터베이스 v4.1')}(David Nash) —{' '}
            {link('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}. 100광년 안의 별만 골라 필요한 열만
            남긴 파생 데이터(nearby-stars.json)도 같은 라이선스를 따릅니다.
          </li>
          <li>
            외계행성(100광년 안 약 530개)의 공전 주기·궤도·크기·질량·발견 정보:{' '}
            {link('https://exoplanetarchive.ipac.caltech.edu/', 'NASA Exoplanet Archive')} (Planetary Systems Composite
            Parameters). This research has made use of the NASA Exoplanet Archive, which is operated by the California
            Institute of Technology, under contract with the National Aeronautics and Space Administration under the
            Exoplanet Exploration Program. 생명 가능 지대는 Kopparapu 외 2014의 보수적 기준.
          </li>
          <li>
            우리 은하 모형: 태양–은하 중심 거리 8.15 kpc·원운동 속도 236 km/s·나선팔 로그 나선 꼴(Reid 외 2019), 태양의
            은하면 위 높이(Bennett &amp; Bovy 2019), 막대 기울기(Wegg 외 2015), 궁수자리 A* 질량(GRAVITY 2022), 나선팔 접선
            방향 검증값(Vallée 2016). 은하 좌표 변환 행렬은 Hipparcos 목록 1권의 J2000 값.
          </li>
          <li>
            행성 궤도 요소: JPL {link('https://ssd.jpl.nasa.gov/planets/approx_pos.html', 'Approximate Positions of the Planets')}{' '}
            (Standish). 왜소행성 궤도 요소·검증 기준값: {link('https://ssd.jpl.nasa.gov/horizons/', 'JPL Horizons')}.
          </li>
          <li>
            소행성대·근지구 소행성·목성 트로이군·켄타우루스·카이퍼 벨트 목록(약 3.8만 개):{' '}
            {link('https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html', 'JPL Small-Body Database')}. 대표 소천체와 혜성의
            궤도 요소는 JPL Horizons.
          </li>
          <li>
            탐사선 궤적(보이저 1·2호, 뉴호라이즌스, 파이어니어 10·11호): JPL Horizons. 임무 사건: NASA/JPL 임무 자료. 태양권
            경계는 보이저가 지난 거리와 IBEX의 성간풍 방향에 맞춘 개략도입니다.
          </li>
          <li>
            지표면 관측의 해·달 출몰 시각 검증: 한국천문연구원 천문우주지식정보 "해/달 출몰시각"(서울, 2026년). 대기 굴절은
            표준 대기(지평선에서 약 34′)로 계산합니다.
          </li>
          <li>
            정밀 위치·자전·달·갈릴레이 위성, 일식·월식·행성의 충·최대 이각 검색:{' '}
            {link('https://github.com/cosinekitty/astronomy', 'Astronomy Engine')}(MIT).
          </li>
          <li>자전축 모델: IAU WGCCRE 2015 보고서. 물리량: NASA Planetary Fact Sheet, JPL 위성 물리 상수.</li>
        </ul>
      </section>

      <section>
        <h3>계산 방식과 정확도</h3>
        <ul>
          <li>
            서기 1000–3000년의 행성·명왕성·달 위치는 Astronomy Engine(VSOP87 등)으로 계산합니다. 그 밖의 기간은 JPL 평균
            궤도 요소를 쓰며, 오차가 커지면 정보 패널에 안내가 나옵니다.
          </li>
          <li>
            세레스·에리스·하우메아·마케마케는 1700–2300년의 JPL Horizons 궤도 요소를 가까운 시점부터 계산합니다.
          </li>
          <li>
            점으로 보이는 소천체는 궤도 요소 한 벌(2026년 기준)로만 계산해 분포를 보여 주는 용도입니다. 수십 년 전후로 가면
            목성 인력의 영향으로 수 도까지 어긋날 수 있습니다. 목록에 이름이 있는 소행성·혜성은 JPL Horizons의 여러 시점
            궤도 요소로 정밀하게 계산합니다.
          </li>
          <li>
            <strong>교육용 스케일</strong>은 전체를 한 화면에 담으려고 거리를 제곱근으로 줄이고 천체를 크게 키웠습니다.
            방향과 순서는 맞지만 크기와 거리의 비율은 실제와 다릅니다. <strong>실제 스케일</strong>은 1 AU를 1로 둔 실제
            비율입니다.
          </li>
          <li>
            <strong>천문 현상 달력</strong>의 일식·월식은 Astronomy Engine의 검색 함수로 찾고, 관측지에서 보이는지는 그
            시각의 달 고도(월식)와 그 지점의 일식 진행(일식)으로 판단합니다. 달과 행성의 근접은 6시간 간격으로 훑어 가장
            가까워지는 때를 1분 정밀도로 좁힙니다.
          </li>
          <li>
            <strong>외계행성</strong>은 태양계 행성과 같은 케플러 방정식으로 움직입니다. 궤도 기울기는 지구에서 본 하늘
            기준이라 통과 행성은 지구 쪽에서 보면 옆으로 누워 있고, 하늘에서 궤도가 향한 방향(승교점 경도)은 알 수 없어 한
            방향으로 그렸습니다. 통과 시각이 알려진 행성은 그 시각을 기준으로 위치를 계산합니다.
          </li>
          <li>
            <strong>우리 은하</strong>는 실제 스케일에서만 보이는 개략도입니다. 태양에서 1,500광년 넘게 멀어지면 천구의
            은하수·별이 흐려지고 3D 모형이 나타납니다. 네 나선팔은 기울기 12.5°의 로그 나선으로, 태양에서 본 팔의 접선
            방향이 관측과 6° 안에서 맞지만, 은하 반대편은 관측이 어려워 대칭을 가정했습니다. 점 하나는 별 수백만 개가 모인
            구름이며 실제 별 위치가 아닙니다.
          </li>
          <li>
            근처 항성은 연주 시차로 구한 거리에 놓고, 카메라에서의 거리로 겉보기 등급을 다시 계산합니다. 교육용 스케일에서는
            별까지의 거리도 제곱근으로 줄어듭니다. 별의 크기는 광도로 어림한 값입니다.
          </li>
          <li>
            별은 J2000 위치에 고정되어 있고 고유 운동은 반영하지 않습니다. 빛이 오는 데 걸리는 시간과 광행차는 계산하지
            않습니다.
          </li>
        </ul>
      </section>
    </Dialog>
  )
}
