// 관측지 둘레의 풍경: 겹겹의 산 능선, 앞쪽 숲, 발밑의 들판. 특정 장소가 아니라 상상한 지형이다.
uniform vec3 uSunColor; // 지표에 닿는 햇빛
uniform vec3 uAmbient;  // 하늘에서 내려오는 빛
uniform float uRelief;  // 1: 산과 숲, 0: 평평한 지평선
uniform float uSnow;    // 극지방의 눈밭

varying vec3 vDirection;
varying vec3 vHaze;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 6; i++) {
    sum += weight * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3;
    weight *= 0.5;
  }
  return sum;
}

/** 방위를 원 위의 점으로 바꿔 노이즈를 읽으면 한 바퀴 돌아도 이음매가 없다 */
float ridge(vec2 circle, float frequency, float seed) {
  float n = fbm(circle * frequency + seed);
  float peaks = 1.0 - abs(2.0 * fbm(circle * frequency * 1.7 + seed + 40.0) - 1.0);
  return mix(n, peaks * peaks, 0.45);
}

/** 침엽수 한 줄의 실루엣. 나무 안이면 1 */
float trees(float azimuth, float altitude, float count, float tallest, float seed, float pixel) {
  float x = azimuth / (2.0 * PI) * count;
  float unit = 360.0 / count; // 한 칸의 각도
  float inside = 0.0;
  for (int k = -2; k <= 2; k++) {
    float cell = floor(x) + float(k);
    float id = mod(cell, count);
    float grove = smoothstep(0.25, 0.80, fbm(vec2(cos(id / count * 2.0 * PI), sin(id / count * 2.0 * PI)) * 7.0 + seed));
    float tall = tallest * (0.35 + 0.65 * hash(vec2(id, seed))) * mix(0.30, 1.0, grove);
    float center = cell + 0.5 + (hash(vec2(id, seed + 3.0)) - 0.5) * 0.8;
    float y = clamp((altitude + 0.5) / (tall + 0.5), 0.0, 1.0);
    // 가지가 층층이 처진 모양
    float layer = fract(y * (6.0 + 4.0 * hash(vec2(seed, id))) + hash(vec2(id, seed + 5.0)));
    float halfWidth = tall * mix(0.17, 0.30, hash(vec2(id, seed + 9.0))) * (1.0 - y) * (0.62 + 0.38 * (1.0 - layer)) + 0.012 * step(y, 0.999);
    float d = abs(x - center) * unit;
    inside = max(inside, (1.0 - smoothstep(halfWidth - pixel, halfWidth + pixel, d)) * (1.0 - smoothstep(tall - pixel, tall + pixel, altitude)));
  }
  return inside;
}

void main() {
  vec3 dir = normalize(vDirection);
  float azimuth = atan(dir.x, -dir.z);
  vec2 circle = vec2(sin(azimuth), -cos(azimuth));
  float altitude = degrees(asin(clamp(dir.y, -1.0, 1.0)));
  float pixel = max(fwidth(altitude), 1e-4);

  vec3 light = uAmbient + uSunColor * 0.55;
  vec3 color = vHaze;
  float alpha = 0.0;

  // 먼 산일수록 높고 하늘색에 묻힌다
  if (uRelief > 0.0) {
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      float top = (0.5 + mix(4.4, 1.5, f / 3.0) * ridge(circle, 2.2 + f * 1.5, 11.0 + f * 23.0)) * uRelief;
      float cover = 1.0 - smoothstep(top - pixel, top + pixel, altitude);
      float haze = mix(0.86, 0.30, f / 3.0);
      // 골짜기로 내려갈수록 옅은 안개
      haze = mix(haze, min(haze + 0.22, 0.95), smoothstep(top, 0.0, altitude));
      float forest = 0.75 + 0.5 * noise(vec2(azimuth * 180.0, altitude * 14.0) * (0.6 + f * 0.4));
      vec3 slope = mix(vec3(0.050, 0.075, 0.034), vec3(0.34), uSnow) * forest * light;
      color = mix(color, mix(slope, vHaze * 0.92, haze), cover);
      alpha = max(alpha, cover);
    }
    float far = trees(azimuth, altitude, 1100.0, 1.0 * uRelief, 5.0, pixel);
    color = mix(color, mix(vec3(0.016, 0.026, 0.012) * light, vHaze, 0.16), far);
    // 나무 사이를 메우는 숲. 윗선은 활엽수처럼 둥글고 고르지 않다
    float canopy = (0.35 + 1.5 * fbm(circle * 16.0 + 70.0) * (0.55 + 0.45 * noise(circle * 130.0)) + 0.12 * noise(circle * 420.0)) * uRelief;
    float woods = 1.0 - smoothstep(canopy - pixel, canopy + pixel, altitude);
    float leaves = 0.55 + 0.9 * noise(vec2(azimuth * 420.0, altitude * 9.0));
    color = mix(color, mix(vec3(0.020, 0.032, 0.013) * leaves * light, vHaze, 0.08), woods);
    float near = trees(azimuth, altitude, 470.0, 2.5 * uRelief, 31.0, pixel);
    color = mix(color, vec3(0.010, 0.016, 0.008) * light, near);
    alpha = max(alpha, max(far, max(woods, near)));
  }

  // 들판: 눈높이에서 내려다본 평면
  float field = 1.0 - smoothstep(-pixel, pixel, altitude + 0.25 * uRelief);
  if (field > 0.0) {
    float distance = 1.6 / max(-dir.y, 0.002);
    vec2 p = dir.xz * distance;
    float detail = exp(-distance / 22.0);
    float patches = fbm(p * 0.07 + 3.0);
    float blades = fbm(p * vec2(5.0, 5.0)) * detail + 0.5 * (1.0 - detail);
    vec3 grass = mix(vec3(0.046, 0.070, 0.022), vec3(0.120, 0.112, 0.048), patches) * (0.45 + 1.1 * blades);
    vec3 ground = mix(grass, vec3(0.55) * (0.85 + 0.3 * patches), uSnow) * light;
    color = mix(color, mix(ground, vHaze * 0.8, 0.45 * (1.0 - exp(-distance / 160.0))), field);
    alpha = max(alpha, field);
  }

  gl_FragColor = vec4(color, alpha);
  #include <logdepthbuf_fragment>
}
