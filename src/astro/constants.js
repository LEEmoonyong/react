// 천문 상수. 단위는 이름 끝에 표기한다.

/** 1 천문단위(AU), km — IAU 2012 정의값 */
export const AU_KM = 149_597_870.7

/** 광속, km/s — 정의값 */
export const C_KM_S = 299_792.458

/** 하루의 초 */
export const SECONDS_PER_DAY = 86_400

/** 율리우스 세기의 일수 */
export const DAYS_PER_JULIAN_CENTURY = 36_525

/** J2000.0 기준 시각(2000-01-01 12:00 TT)의 율리우스일 */
export const JD_J2000 = 2_451_545.0

/** Unix 시각 0(1970-01-01 00:00 UTC)의 율리우스일 */
export const JD_UNIX_EPOCH = 2_440_587.5

/** J2000 평균 황도경사, 도 — IAU 2006: 84381.406″ */
export const OBLIQUITY_J2000_DEG = 84_381.406 / 3600

/** 태양 중력 상수 GM, km³/s² */
export const GM_SUN_KM3_S2 = 1.32712440018e11

/** 태양 중력 상수 GM, AU³/일² — 상태 벡터에서 궤도 요소를 구할 때 쓴다 */
export const GM_SUN_AU3_D2 = (GM_SUN_KM3_S2 * SECONDS_PER_DAY ** 2) / AU_KM ** 3
