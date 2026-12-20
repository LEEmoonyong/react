#include <common>
#include <logdepthbuf_pars_fragment>

// 은하 좌표로 그리는 은하수 띠. 실제 사진 텍스처는 6단계에서 선택적으로 바꿀 수 있다.
uniform vec3 uGalNorth;
uniform vec3 uGalCenter;
uniform vec3 uGalEast;
uniform float uIntensity;
uniform float uFade;
uniform float uGround; // 1이면 지표면 관측: 어두운 곳에서 맨눈으로 본 모습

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

float fbm(vec3 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += weight * valueNoise(p);
    p = p * 2.13 + 5.7;
    weight *= 0.5;
  }
  return sum;
}

/** 별구름과 암흑대가 얽힌 은하수 */
vec3 nakedEyeBand(vec3 d, float l, float b) {
  float warp = (fbm(d * 4.0) - 0.5) * 0.16;
  float bw = b + warp;
  float toCenter = exp(-(l * l) / 1.3);
  float width = mix(0.13, 0.20, toCenter);
  float band = exp(-(bw * bw) / (width * width)) * (0.34 + 0.9 * toCenter);
  float clouds = smoothstep(0.22, 0.78, fbm(d * 9.0 + 2.0));
  float lane = exp(-(bw * bw) / 0.0035) * smoothstep(0.36, 0.62, fbm(d * 7.0 + 9.0)) * (0.35 + 0.65 * toCenter);
  // 하나하나 보이지 않는 별이 모인 결
  float grain = 0.72 + 0.5 * valueNoise(d * 190.0) + 2.6 * pow(valueNoise(d * 420.0 + 3.0), 9.0);
  float light = band * (0.35 + 0.9 * clouds) * (1.0 - 0.8 * lane);
  return mix(vec3(0.60, 0.70, 0.95), vec3(1.0, 0.90, 0.78), toCenter * exp(-(b * b) / 0.03)) * light * grain;
}

void main() {
  vec3 d = normalize(vDirection);
  float b = asin(clamp(dot(d, uGalNorth), -1.0, 1.0)); // 은위
  float l = atan(dot(d, uGalEast), dot(d, uGalCenter)); // 은경, 은하 중심이 0

  if (uGround > 0.5) {
    gl_FragColor = vec4(nakedEyeBand(d, l, b) * 0.075 * uFade, 1.0);
    #include <logdepthbuf_fragment>
    return;
  }

  float n = valueNoise(d * 7.0) * 0.6 + valueNoise(d * 21.0) * 0.4;
  float width = 0.12 + 0.05 * n;
  float band = exp(-(b * b) / (width * width)) * (0.45 + 0.55 * exp(-(l * l) / 2.2));
  float bulge = exp(-(l * l) / 0.3 - (b * b) / 0.05);
  float dustLane = 1.0 - 0.5 * exp(-(b * b) / 0.0015) * smoothstep(0.35, 0.75, valueNoise(d * 12.0));

  float intensity = (band * (0.55 + 0.45 * n) + 0.6 * bulge) * dustLane * uIntensity * uFade;
  gl_FragColor = vec4(vec3(0.62, 0.68, 0.84) * intensity, 1.0);
  #include <logdepthbuf_fragment>
}
