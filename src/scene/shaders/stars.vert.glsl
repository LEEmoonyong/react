#include <common>
#include <logdepthbuf_pars_vertex>

attribute vec3 starColor;
attribute float size;
attribute float brightness;

uniform float uPixelRatio;
uniform float uFade; // 태양계에서 아주 멀어지면(은하 모형이 보일 때) 천구 별을 흐리게
uniform float uGround; // 1이면 지표면 관측: 대기를 지나온 별빛
uniform vec3 uUp;      // 천구 좌표로 본 천정 방향
uniform float uTime;

varying vec3 vColor;
varying float vBrightness;

void main() {
  vColor = starColor;
  vBrightness = brightness * uFade;
  float scale = 1.0;
  if (uGround > 0.5) {
    // 낮게 뜬 별일수록 두꺼운 공기를 지나 어둡고 붉어지며 더 반짝인다
    float s = max(dot(normalize(position), uUp), 0.0);
    float airMass = 1.0 / (s + 0.025 * exp(-11.0 * s));
    float dimming = pow(10.0, -0.4 * 0.17 * (airMass - 1.0));
    vColor *= mix(vec3(1.0, 0.68, 0.42), vec3(1.0), sqrt(dimming));
    float seed = fract(sin(dot(position.xy, vec2(0.0129898, 0.078233))) * 43758.5453) * 6.2832;
    float twinkle = sin(uTime * 7.0 + seed) * 0.6 + sin(uTime * 12.7 + seed * 3.1) * 0.4;
    vBrightness *= dimming * (1.0 + min(0.035 * airMass, 0.38) * twinkle);
    // 밝은 별은 눈부심이 번지고, 어두운 별은 가는 점으로 남는다
    float bright = clamp((size - 2.6) / 4.0, 0.0, 1.0);
    vBrightness *= 1.9 + 2.6 * bright;
    scale = 1.5 + 0.4 * bright;
  }
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = size * scale * uPixelRatio;
  #include <logdepthbuf_vertex>
}
