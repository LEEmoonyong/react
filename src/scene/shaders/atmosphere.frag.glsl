#include <common>
#include <logdepthbuf_pars_fragment>

// 대기 테두리 빛. 가장자리(시선과 표면이 스치는 곳)일수록 밝고, 밤 쪽으로 갈수록 사라진다.
uniform vec3 uSunPosition;
uniform vec3 uColor;
uniform float uStrength;

varying vec3 vNormalWorld;
varying vec3 vPositionWorld;

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 L = normalize(uSunPosition - vPositionWorld);
  vec3 V = normalize(cameraPosition - vPositionWorld);

  float rim = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  float lit = smoothstep(-0.3, 0.35, dot(N, L));
  float intensity = rim * lit * uStrength;

  gl_FragColor = vec4(uColor * intensity, intensity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <logdepthbuf_fragment>
}
