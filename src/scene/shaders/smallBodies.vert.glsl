#include <common>
#include <logdepthbuf_pars_vertex>

// 소천체 수만 개의 위치를 GPU에서 케플러 방정식으로 계산한다.
// 기준 구현: src/astro/smallBodyField.js (catalogPosition) — 식을 바꾸면 함께 바꿀 것.

attribute vec3 aShape;  // a(AU), e, 기준 시각의 평균근점이각 M0(라디안)
attribute vec3 aAngles; // 경사 i, 승교점 경도 Ω, 근일점 인수 ω (라디안)

uniform float uDays;            // 기준 시각부터 흐른 일수(TT)
uniform float uEducational;     // 1이면 교육용 스케일(거리를 제곱근으로 압축)
uniform float uEarthOrbitUnits; // 교육용 스케일에서 1 AU의 씬 거리
uniform float uSize;
uniform float uPixelRatio;

const float GAUSS_K = 0.01720209895;

void main() {
  float a = aShape.x;
  float e = aShape.y;
  float n = GAUSS_K / pow(a, 1.5);
  float M = mod(aShape.z + n * uDays, 6.283185307179586);

  // 뉴턴–랩슨. 이심률이 큰 궤도는 Danby의 초기값으로 수렴을 돕는다
  float E = e < 0.8 ? M + e * sin(M) : M + 0.85 * e * sign(sin(M));
  for (int k = 0; k < 12; k++) {
    E -= (E - e * sin(E) - M) / (1.0 - e * cos(E));
  }

  float xp = a * (cos(E) - e);
  float yp = a * sqrt(1.0 - e * e) * sin(E);

  float cI = cos(aAngles.x);
  float sI = sin(aAngles.x);
  float cO = cos(aAngles.y);
  float sO = sin(aAngles.y);
  float cw = cos(aAngles.z);
  float sw = sin(aAngles.z);
  vec3 ecliptic = vec3(
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp
  );

  // 황도 좌표(Z가 북극) → 씬 좌표(Y가 위): (x, z, -y)
  float r = length(ecliptic);
  float scale = mix(1.0, uEarthOrbitUnits * sqrt(r) / max(r, 1e-6), uEducational);
  vec3 scenePosition = vec3(ecliptic.x, ecliptic.z, -ecliptic.y) * scale;

  vec4 mvPosition = modelViewMatrix * vec4(scenePosition, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uPixelRatio;
  #include <logdepthbuf_vertex>
}
