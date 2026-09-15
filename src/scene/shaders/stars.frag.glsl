#include <common>
#include <logdepthbuf_pars_fragment>

varying vec3 vColor;
varying float vBrightness;

void main() {
  // 가장자리로 갈수록 부드럽게 사라지는 원판
  float d = length(gl_PointCoord - 0.5);
  float glow = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, glow * glow * vBrightness);
  #include <logdepthbuf_fragment>
}
