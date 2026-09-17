// 지표면 관측 모드의 관측지. 위도·경도는 도(북위·동경 +), height는 해발 고도(m).
// 서울은 한국천문연구원 출몰시각 계산 기준점(북위 37°34′, 동경 126°59′)이다.

export const OBSERVER_SITES = [
  { id: 'seoul', name: '서울', latitude: 37.566666, longitude: 126.983333, height: 0, timeZone: 'Asia/Seoul' },
  { id: 'busan', name: '부산', latitude: 35.1796, longitude: 129.0756, height: 0, timeZone: 'Asia/Seoul' },
  { id: 'daejeon', name: '대전', latitude: 36.3504, longitude: 127.3845, height: 0, timeZone: 'Asia/Seoul' },
  { id: 'gwangju', name: '광주', latitude: 35.1595, longitude: 126.8526, height: 0, timeZone: 'Asia/Seoul' },
  { id: 'jeju', name: '제주', latitude: 33.4996, longitude: 126.5312, height: 0, timeZone: 'Asia/Seoul' },
  { id: 'bohyunsan', name: '보현산천문대', latitude: 36.1647, longitude: 128.9767, height: 1124, timeZone: 'Asia/Seoul' },
  { id: 'tokyo', name: '도쿄', latitude: 35.6762, longitude: 139.6503, height: 0, timeZone: 'Asia/Tokyo' },
  { id: 'greenwich', name: '런던 그리니치', latitude: 51.4779, longitude: -0.0015, height: 0, timeZone: 'Europe/London' },
  { id: 'newYork', name: '뉴욕', latitude: 40.7128, longitude: -74.006, height: 0, timeZone: 'America/New_York' },
  { id: 'sydney', name: '시드니', latitude: -33.8688, longitude: 151.2093, height: 0, timeZone: 'Australia/Sydney' },
  { id: 'singapore', name: '싱가포르 (적도 부근)', latitude: 1.3521, longitude: 103.8198, height: 0, timeZone: 'Asia/Singapore' },
  { id: 'northPole', name: '북극점', latitude: 90, longitude: 0, height: 0, timeZone: 'UTC' },
  { id: 'southPole', name: '남극점', latitude: -90, longitude: 0, height: 0, timeZone: 'UTC' },
]

export const DEFAULT_SITE = OBSERVER_SITES[0]
