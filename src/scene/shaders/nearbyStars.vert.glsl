#include <common>
#include <logdepthbuf_pars_vertex>

// 근처 항성: 카메라 기준 상대 좌표로 그리고, 카메라에서의 실제 거리로 겉보기 등급을 다시 구한다.
// 위치를 32비트 실수 두 개(high, low)로 나눠 받아 (high − 카메라 high) + (low − 카메라 low)로 빼므로
// 수백만 AU 떨어진 곳에서도 떨림이 없다. 기준 구현: src/astro/stars.js (splitHighLow, apparentMagnitude)

attribute vec3 aHigh;
attribute vec3 aLow;
attribute vec3 aRealAU;  // 실제 거리(AU)로 된 위치 (씬 축) — 밝기 계산용
attribute float aAbsMag;
attribute vec3 aColor;

uniform vec3 uCameraHigh;
uniform vec3 uCameraLow;
uniform vec3 uCameraRealAU;
uniform float uPixelRatio;

varying vec3 vColor;
varying float vBrightness;

const float PARSEC_AU = 206264.806;

void main() {
  vec3 relative = (aHigh - uCameraHigh) + (aLow - uCameraLow);
  // viewMatrix의 회전만 쓴다 (w = 0이면 이동이 빠진다)
  vec4 mvPosition = vec4((viewMatrix * vec4(relative, 0.0)).xyz, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float parsecs = max(length(aRealAU - uCameraRealAU), 1e-3) / PARSEC_AU;
  float magnitude = aAbsMag + 5.0 * log(parsecs) / log(10.0) - 5.0;
  // skyMath.js의 magnitudeToSize·magnitudeToAlpha와 같은 식, 아주 가까운 별은 더 크게(최대 28px)
  float size = clamp(1.6 + 5.0 * pow(10.0, -0.2 * (magnitude + 1.5)), 1.6, 28.0);
  float alpha = clamp(0.38 + pow(10.0, -0.4 * (magnitude - 1.5)), 0.38, 1.0);
  alpha *= 1.0 - smoothstep(6.0, 7.5, magnitude); // 맨눈 한계(6등급)보다 어두우면 사라진다

  vColor = aColor;
  vBrightness = alpha;
  gl_PointSize = size * uPixelRatio;
  #include <logdepthbuf_vertex>
}
