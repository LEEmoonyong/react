// 지표면에서 본 하늘 빛. 공기(레일리)·먼지(미) 산란과 오존 흡수를 시선을 따라 한 번 적분한다.
// 길이 단위는 km. 하늘 구(groundSky)와 지형의 안개 색(landscape)이 함께 쓴다.
uniform vec3 uSunDirection;
uniform vec3 uMoonDirection;
uniform float uMoonLight; // 0(삭·달 없음)~1(보름달이 떠 있음)
uniform float uExposure;  // 해가 진 뒤 눈이 어둠에 익숙해지는 만큼
uniform float uTwilight;

const float EARTH = 6360.0;
const float TOP = 6440.0;
const vec3 RAYLEIGH = vec3(5.8e-3, 13.5e-3, 33.1e-3);
const float MIE = 1.5e-3;
const vec3 OZONE = vec3(0.9e-3, 2.9e-3, 0.12e-3);

float exitDistance(vec3 origin, vec3 dir) {
  float b = dot(origin, dir);
  return -b + sqrt(max(b * b - dot(origin, origin) + TOP * TOP, 0.0));
}

vec3 airDensity(vec3 p) {
  float h = max(length(p) - EARTH, -15.0);
  return vec3(exp(-h / 8.0), exp(-h / 1.2), max(1.0 - abs(h - 25.0) / 15.0, 0.0));
}

vec3 extinction(vec3 depth) {
  return exp(-min(RAYLEIGH * depth.x + vec3(MIE * 1.1 * depth.y) + OZONE * depth.z, vec3(80.0)));
}

/** 시선을 따라 모인 햇빛. 위상 함수를 곱하기 전의 레일리·미 성분 */
void scatter(vec3 dir, out vec3 rayleigh, out vec3 mie) {
  vec3 origin = vec3(0.0, EARTH + 0.2, 0.0);
  float reach = exitDistance(origin, dir);
  vec3 depth = vec3(0.0);
  rayleigh = vec3(0.0);
  mie = vec3(0.0);
  float previous = 0.0;
  for (int i = 1; i <= 20; i++) {
    float s = float(i) / 20.0;
    float next = reach * s * s; // 짙은 아래쪽 공기를 촘촘히
    float step = next - previous;
    vec3 p = origin + dir * (previous + step * 0.5);
    vec3 density = airDensity(p) * step;
    depth += density * 0.5;
    // 해 쪽 길이 땅속을 지나면 밀도가 치솟아 저절로 어두워진다 (지구 그림자)
    float sunReach = exitDistance(p, uSunDirection) / 8.0;
    vec3 sunDepth = vec3(0.0);
    for (int j = 0; j < 8; j++) sunDepth += airDensity(p + uSunDirection * (float(j) + 0.5) * sunReach) * sunReach;
    vec3 light = extinction(depth + sunDepth);
    rayleigh += light * density.x;
    mie += light * density.y;
    depth += density * 0.5;
    previous = next;
  }
  rayleigh *= RAYLEIGH;
  mie *= MIE;
}

vec3 skyColor(vec3 dir, vec3 rayleigh, vec3 mie) {
  float mu = dot(dir, uSunDirection);
  float g = 0.76;
  float phaseR = 0.0597 * (1.0 + mu * mu);
  float phaseM = 0.1194 * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  vec3 color = (rayleigh * phaseR + mie * phaseM) * 24.0 * uExposure;
  // 여러 번 흩어진 빛까지 더한 실제 하늘은 한 번 산란보다 색이 짙다
  color = max(mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 1.3), 0.0);

  float up = max(dir.y, 0.0);
  float low = exp(-up * 5.0);
  // 한 번 산란으로는 너무 빨리 어두워지는 박명의 푸른빛을 채운다
  color += vec3(0.016, 0.032, 0.085) * uTwilight * (0.55 + 0.45 * low);
  // 밤하늘도 완전히 검지 않다: 대기광은 지평선 쪽에서 더 밝다
  color += vec3(0.0011, 0.0016, 0.0030) + vec3(0.0045, 0.0056, 0.0075) * low;
  // 달빛은 햇빛처럼 흩어져 하늘을 옅은 푸른색으로 만든다
  float moonMu = max(dot(dir, uMoonDirection), 0.0);
  color += uMoonLight * (vec3(0.0030, 0.0055, 0.0115) * (0.7 + 0.8 * low) + vec3(0.030, 0.034, 0.040) * pow(moonMu, 24.0) * 0.45);
  return 1.0 - exp(-color);
}
