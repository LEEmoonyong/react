#include <common>
#include <logdepthbuf_pars_vertex>

attribute vec3 starColor;
attribute float size;
attribute float brightness;

uniform float uPixelRatio;
uniform float uFade; // 태양계에서 아주 멀어지면(은하 모형이 보일 때) 천구 별을 흐리게

varying vec3 vColor;
varying float vBrightness;

void main() {
  vColor = starColor;
  vBrightness = brightness * uFade;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = size * uPixelRatio;
  #include <logdepthbuf_vertex>
}
