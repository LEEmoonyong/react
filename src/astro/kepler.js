import { DEG, normalizeDeg180 } from './math.js'

/**
 * 궤도 요소 표의 한 행에서 시각 T의 요소값을 구한다.
 * @param {{a:number[], e:number[], I:number[], L:number[], varpi:number[], Omega:number[]}} row
 *   각 항목은 [J2000 값, 세기당 변화율]. a는 AU, 각도는 도.
 * @param {number} T J2000부터의 율리우스 세기(TT)
 */
export function elementsAt(row, T) {
  return {
    a: row.a[0] + row.a[1] * T,
    e: row.e[0] + row.e[1] * T,
    I: row.I[0] + row.I[1] * T,
    L: row.L[0] + row.L[1] * T,
    varpi: row.varpi[0] + row.varpi[1] * T,
    Omega: row.Omega[0] + row.Omega[1] * T,
  }
}

/**
 * 케플러 방정식 E − e·sin E = M 을 뉴턴–랩슨으로 푼다. 타원 궤도(0 ≤ e < 1), 라디안.
 * 초기값은 e < 0.8이면 M + e·sin M, 이심률이 큰 궤도는 Danby의 M + 0.85·e·sign(sin M).
 */
export function solveKepler(M, e) {
  let E = e < 0.8 ? M + e * Math.sin(M) : M + 0.85 * e * Math.sign(Math.sin(M))
  for (let i = 0; i < 50; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    E -= dE
    if (Math.abs(dE) < 1e-12) break
  }
  return E
}

/**
 * 쌍곡선 케플러 방정식 e·sinh H − H = M 을 뉴턴–랩슨으로 푼다 (e > 1), 라디안.
 * M이 커도 수렴하도록 초기값은 asinh(M / e)를 쓴다 (|M|이 크면 H ≈ ln(2|M|/e)와 거의 같다).
 */
export function solveKeplerHyperbolic(M, e) {
  let H = Math.asinh(M / e)
  for (let i = 0; i < 100; i++) {
    const dH = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1)
    H -= dH
    if (Math.abs(dH) < 1e-12 * Math.max(1, Math.abs(H))) break
  }
  return H
}

/** 궤도면 좌표(x′는 근일점 방향) → J2000 황도 좌표. ω, I, Ω는 라디안. */
export function orbitalPlaneToEcliptic(xp, yp, omega, I, Omega, out = {}) {
  const cw = Math.cos(omega)
  const sw = Math.sin(omega)
  const cO = Math.cos(Omega)
  const sO = Math.sin(Omega)
  const cI = Math.cos(I)
  const sI = Math.sin(I)
  out.x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp
  out.y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp
  out.z = sw * sI * xp + cw * sI * yp
  return out
}

/**
 * 케플러 요소 → 태양 중심 J2000 황도 좌표(AU).
 * @param {{a:number, e:number, I:number, omega:number, Omega:number, M:number}} el
 *   a는 AU, I(경사)·omega(근일점 인수)·Omega(승교점 경도)·M(평균근점이각)은 도.
 *   쌍곡선 궤도(e > 1)는 a < 0이고 M은 쌍곡선 평균근점이각(360도로 되돌리지 않는다).
 */
export function positionFromElements(el, out = {}) {
  if (el.e > 1) {
    const H = solveKeplerHyperbolic(el.M * DEG, el.e)
    const scale = Math.abs(el.a)
    const xh = scale * (el.e - Math.cosh(H))
    const yh = scale * Math.sqrt(el.e * el.e - 1) * Math.sinh(H)
    return orbitalPlaneToEcliptic(xh, yh, el.omega * DEG, el.I * DEG, el.Omega * DEG, out)
  }
  const E = solveKepler(normalizeDeg180(el.M) * DEG, el.e)
  const xp = el.a * (Math.cos(E) - el.e)
  const yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E)
  return orbitalPlaneToEcliptic(xp, yp, el.omega * DEG, el.I * DEG, el.Omega * DEG, out)
}

/**
 * JPL Standish 표의 케플러 요소.
 * @param {object} row elementsAt에 넘기는 표의 한 행
 * @param {number} T J2000부터의 율리우스 세기(TT)
 * @param {{b:number, c:number, s:number, f:number}} [extra] Table 2b의 평균근점이각 보정항
 */
export function standishElements(row, T, extra) {
  const el = elementsAt(row, T)
  let M = el.L - el.varpi
  if (extra) {
    const fT = extra.f * T * DEG
    M += extra.b * T * T + extra.c * Math.cos(fT) + extra.s * Math.sin(fT)
  }
  return {
    a: el.a,
    e: el.e,
    I: el.I,
    omega: el.varpi - el.Omega,
    Omega: el.Omega,
    M: normalizeDeg180(M),
  }
}

/** JPL Standish 표 방식의 행성 위치. 인자는 standishElements와 같다. */
export function standishPosition(row, T, extra, out = {}) {
  return positionFromElements(standishElements(row, T, extra), out)
}

/**
 * 기준 시각의 접촉 궤도 요소를 2체 문제(평균 운동)로 전파한 위치.
 * @param {{epochJD:number, a:number, e:number, I:number, omega:number, Omega:number, M0:number, n:number}} el
 *   M0는 기준 시각의 평균근점이각(도), n은 평균 운동(도/일)
 * @param {number} jdTT
 */
export function propagateMeanMotion(el, jdTT, out = {}) {
  return positionFromElements(
    { a: el.a, e: el.e, I: el.I, omega: el.omega, Omega: el.Omega, M: el.M0 + el.n * (jdTT - el.epochJD) },
    out,
  )
}
