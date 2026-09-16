#include <common>
#include <logdepthbuf_pars_fragment>

// 지구 표면: 낮 텍스처는 태양빛을 받은 만큼 밝히고, 밤 쪽에만 도시 불빛을 보이며,
// 바다에만 태양 반사광을 더한다.
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uSpecular;
uniform vec3 uSunPosition;
uniform float uAmbient;
uniform float uSunIntensity;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vPositionWorld;

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 L = normalize(uSunPosition - vPositionWorld);
  vec3 V = normalize(cameraPosition - vPositionWorld);
  float ndl = dot(N, L);

  vec3 day = texture2D(uDay, vUv).rgb;
  vec3 night = texture2D(uNight, vUv).rgb;
  float ocean = texture2D(uSpecular, vUv).r;

  // 명암 경계를 약간 부드럽게 (대기에 의한 박명)
  float daylight = smoothstep(-0.08, 0.12, ndl);
  vec3 color = day * (max(ndl, 0.0) * uSunIntensity + uAmbient);
  color += night * (1.0 - daylight) * 1.3;

  vec3 H = normalize(L + V);
  float glint = pow(max(dot(N, H), 0.0), 60.0) * ocean * step(0.0, ndl);
  color += vec3(1.0, 0.94, 0.82) * glint * 0.5 * uSunIntensity;

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <logdepthbuf_fragment>
}
