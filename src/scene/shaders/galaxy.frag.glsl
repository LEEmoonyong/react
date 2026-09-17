#include <common>
#include <logdepthbuf_pars_fragment>

varying vec3 vColor;
varying float vAlpha;

void main() {
  // 가운데가 밝은 가우스 모양 구름
  vec2 c = gl_PointCoord - 0.5;
  float falloff = exp(-dot(c, c) * 14.0);
  if (falloff < 0.02) discard;
  gl_FragColor = vec4(vColor, vAlpha * falloff);
  #include <logdepthbuf_fragment>
}
