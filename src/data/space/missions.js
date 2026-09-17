// 탐사선 임무 정보와 주요 사건. 시각은 UTC(달력), 출처: NASA/JPL 임무 페이지.
// 근접 통과 시각은 행성에 가장 가까웠던 때다.

export const MISSIONS = {
  voyager1: {
    launchMassKg: 825.5,
    agency: 'NASA',
    signalEnded: null,
    description:
      '1977년 발사되어 목성과 토성을 지난 뒤, 2012년 사람이 만든 물체로는 처음으로 태양권을 벗어나 성간 공간에 들어갔습니다. 지금도 지구와 교신하는, 가장 멀리 있는 탐사선입니다.',
    events: [
      { date: [1977, 9, 5, 12, 56], label: '발사' },
      { date: [1979, 3, 5, 12, 5], label: '목성 최근접 — 이오의 화산 발견', planet: 'jupiter' },
      { date: [1980, 11, 12, 23, 46], label: '토성 최근접 — 타이탄 근접 관측', planet: 'saturn' },
      { date: [1990, 2, 14, 4, 48], label: '"창백한 푸른 점" 지구 사진 촬영' },
      { date: [2004, 12, 16, 0, 0], label: '말단 충격파 통과 (약 94 AU)' },
      { date: [2012, 8, 25, 0, 0], label: '태양권계면 통과 — 성간 공간 진입 (약 121 AU)' },
    ],
  },
  voyager2: {
    launchMassKg: 825.5,
    agency: 'NASA',
    signalEnded: null,
    description:
      '목성·토성·천왕성·해왕성을 모두 방문한 유일한 탐사선입니다. 약 175년마다 오는 행성 배치를 이용해 행성의 중력으로 방향과 속도를 바꾸며(중력 도움) 이어 날아갔습니다.',
    events: [
      { date: [1977, 8, 20, 14, 29], label: '발사' },
      { date: [1979, 7, 9, 22, 29], label: '목성 최근접', planet: 'jupiter' },
      { date: [1981, 8, 26, 3, 24], label: '토성 최근접', planet: 'saturn' },
      { date: [1986, 1, 24, 17, 59], label: '천왕성 최근접 — 새 위성 10개 발견', planet: 'uranus' },
      { date: [1989, 8, 25, 3, 56], label: '해왕성 최근접 — 대흑점·트리톤 관측', planet: 'neptune' },
      { date: [2007, 8, 30, 0, 0], label: '말단 충격파 통과 (약 84 AU)' },
      { date: [2018, 11, 5, 0, 0], label: '태양권계면 통과 — 성간 공간 진입 (약 119 AU)' },
    ],
  },
  newHorizons: {
    launchMassKg: 478,
    agency: 'NASA',
    signalEnded: null,
    description:
      '명왕성을 처음으로 가까이에서 관측한 탐사선입니다. 발사 때 지구를 떠난 물체 중 가장 빨랐고, 목성의 중력 도움을 받아 9년 반 만에 명왕성에 닿았습니다.',
    events: [
      { date: [2006, 1, 19, 19, 0], label: '발사' },
      { date: [2007, 2, 28, 5, 43], label: '목성 최근접 — 중력 도움', planet: 'jupiter' },
      { date: [2015, 7, 14, 11, 49], label: '명왕성 최근접 — 하트 모양 평원 발견', planet: 'pluto' },
      { date: [2019, 1, 1, 5, 33], label: '카이퍼 벨트 천체 아로코스 근접 통과' },
    ],
  },
  pioneer10: {
    launchMassKg: 258,
    agency: 'NASA',
    signalEnded: [2003, 1, 23],
    description:
      '처음으로 소행성대를 건너 목성을 가까이에서 관측한 탐사선입니다. 외계 지적 생명체에게 보내는 금속판(파이어니어 명판)을 싣고 있습니다.',
    events: [
      { date: [1972, 3, 3, 1, 49], label: '발사' },
      { date: [1973, 12, 4, 2, 25], label: '목성 최근접 — 첫 목성 근접 관측', planet: 'jupiter' },
      { date: [2003, 1, 23, 0, 0], label: '마지막 신호 수신' },
    ],
  },
  pioneer11: {
    launchMassKg: 259,
    agency: 'NASA',
    signalEnded: [1995, 9, 30],
    description: '목성을 지난 뒤 처음으로 토성을 가까이에서 관측해, 뒤따르는 보이저가 토성 고리 근처를 안전하게 지날 수 있는지 확인했습니다.',
    events: [
      { date: [1973, 4, 6, 2, 11], label: '발사' },
      { date: [1974, 12, 3, 5, 22], label: '목성 최근접', planet: 'jupiter' },
      { date: [1979, 9, 1, 16, 31], label: '토성 최근접 — 첫 토성 근접 관측', planet: 'saturn' },
      { date: [1995, 9, 30, 0, 0], label: '임무 종료 (마지막 교신)' },
    ],
  },
}
