// 시작 화면 배경: 밤의 지구 너머로 해가 뜨는 모습. 구를 식으로 바로 풀어 한 장만 그린다.
// 좌표는 지구 중심이 원점, 지구 반지름이 1, x 오른쪽·y 위·z 보는 사람 쪽.
precision highp float;

uniform vec2 uCenter;  // 지구 중심 (픽셀, 아래가 0)
uniform float uRadius; // 지구 반지름 (픽셀)
uniform float uPixelRatio;
uniform mat3 uToEarth; // 화면 좌표 → 지구 고정 좌표 (x 본초자오선, y 동경 90도, z 북극)
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uClouds;

out vec4 outColor;

const float PI = 3.14159265;
const vec3 SUN = vec3(0.215, 0.300, -0.930); // 지구 뒤 오른쪽 위

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float stars(vec2 px) {
  vec2 cell = floor(px / 30.0);
  if (hash(cell) > 0.2) return 0.0;
  vec2 offset = vec2(hash(cell + 7.1), hash(cell + 3.7)) * 0.8 + 0.1;
  float d = length(px - (cell + offset) * 30.0);
  float brightness = 0.12 + 0.75 * pow(hash(cell + 11.9), 5.0);
  return brightness * smoothstep(1.4, 0.2, d);
}

void main() {
  vec3 sun = normalize(SUN);
  vec2 sunward = normalize(sun.xy);
  vec2 p = (gl_FragCoord.xy - uCenter) / uRadius;
  float r = length(p);
  float pixel = 1.0 / uRadius;
  float disk = 1.0 - smoothstep(1.0 - pixel, 1.0 + pixel, r);
  // 가장자리를 따라 해 쪽이면 1, 반대쪽이면 -1
  float toward = dot(p / max(r, 1e-4), sunward);

  // ── 지표 ──
  vec3 normal = vec3(p, sqrt(max(1.0 - r * r, 0.0)));
  vec3 e = uToEarth * normal;
  vec2 uv = vec2(atan(e.y, e.x) / (2.0 * PI) + 0.5, asin(clamp(e.z, -1.0, 1.0)) / PI + 0.5);
  // 동경 180도에서 u가 1 → 0으로 뛰므로 기울기는 이어진 쪽에서 구한다
  float shifted = fract(uv.x + 0.5);
  vec2 dx = vec2(abs(dFdx(uv.x)) < abs(dFdx(shifted)) ? dFdx(uv.x) : dFdx(shifted), dFdx(uv.y));
  vec2 dy = vec2(abs(dFdy(uv.x)) < abs(dFdy(shifted)) ? dFdy(uv.x) : dFdy(shifted), dFdy(uv.y));
  vec3 day = textureGrad(uDay, uv, dx, dy).rgb;
  vec3 night = textureGrad(uNight, uv, dx, dy).rgb;
  float cloud = textureGrad(uClouds, uv, dx, dy).r;

  float light = dot(normal, sun);
  float daylight = smoothstep(-0.02, 0.34, light);
  vec3 lit = mix(day, vec3(0.95), cloud * 0.85) * daylight * mix(vec3(1.0, 0.62, 0.42), vec3(1.0), daylight);

  // 도시 불빛만 골라 밝힌다. 바탕의 어두운 땅은 윤곽이 보일 만큼만 남긴다
  float city = pow(max(max(night.r, night.g) - 0.07, 0.0), 1.15);
  vec3 dark = day * vec3(0.035, 0.05, 0.085) + cloud * vec3(0.012, 0.017, 0.028);
  dark += vec3(1.0, 0.72, 0.4) * city * 1.5 * (1.0 - cloud * 0.55);
  vec3 ground = dark * (1.0 - smoothstep(-0.12, 0.1, light)) + lit;

  // 지구 안쪽 가장자리의 공기
  float rim = pow(1.0 - normal.z, 3.2);
  float airLight = smoothstep(-0.35, 1.0, toward);
  ground += vec3(0.22, 0.5, 1.0) * rim * mix(0.10, 0.85, airLight * airLight);

  // ── 하늘 ──
  float height = max(r - 1.0, 0.0);
  float haze = exp(-height / 0.010) * 0.85 + exp(-height / 0.045) * 0.22;
  vec3 sky = vec3(stars(gl_FragCoord.xy / uPixelRatio)) * (1.0 - min(haze, 1.0));
  sky += mix(vec3(0.16, 0.42, 1.0), vec3(0.62, 0.82, 1.0), exp(-height / 0.006)) * haze * mix(0.10, 1.0, airLight * airLight);

  vec3 color = mix(sky, ground, disk);

  // 막 떠오르는 해
  float glow = length(p - sunward * 1.002);
  float above = mix(0.35, 1.0, 1.0 - disk);
  color += vec3(1.0, 0.95, 0.88) * exp(-glow / 0.012) * 1.6 * above;
  color += vec3(1.0, 0.66, 0.40) * exp(-glow / 0.07) * 0.55 * above;
  color += vec3(0.45, 0.60, 1.0) * exp(-glow / 0.28) * 0.16;

  color = 1.0 - exp(-color * 1.35);
  // 어두운 그러데이션의 띠 무늬를 줄인다
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(color, 1.0);
}
