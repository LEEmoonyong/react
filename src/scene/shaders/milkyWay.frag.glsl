#include <common>
#include <logdepthbuf_pars_fragment>

// 은하 좌표로 그리는 은하수 띠. 실제 사진 텍스처는 6단계에서 선택적으로 바꿀 수 있다.
uniform vec3 uGalNorth;
uniform vec3 uGalCenter;
uniform vec3 uGalEast;
uniform float uIntensity;
uniform float uFade;

varying vec3 vDirection;

float hash31(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float valueNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x),
        mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x),
        mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

void main() {
  vec3 d = normalize(vDirection);
  float b = asin(clamp(dot(d, uGalNorth), -1.0, 1.0)); // 은위
  float l = atan(dot(d, uGalEast), dot(d, uGalCenter)); // 은경, 은하 중심이 0

  float n = valueNoise(d * 7.0) * 0.6 + valueNoise(d * 21.0) * 0.4;
  float width = 0.12 + 0.05 * n;
  float band = exp(-(b * b) / (width * width)) * (0.45 + 0.55 * exp(-(l * l) / 2.2));
  float bulge = exp(-(l * l) / 0.3 - (b * b) / 0.05);
  float dustLane = 1.0 - 0.5 * exp(-(b * b) / 0.0015) * smoothstep(0.35, 0.75, valueNoise(d * 12.0));

  float intensity = (band * (0.55 + 0.45 * n) + 0.6 * bulge) * dustLane * uIntensity * uFade;
  gl_FragColor = vec4(vec3(0.62, 0.68, 0.84) * intensity, 1.0);
  #include <logdepthbuf_fragment>
}
