#include <common>
#include <logdepthbuf_pars_vertex>

attribute vec3 starColor;
attribute float size;
attribute float brightness;

uniform float uPixelRatio;

varying vec3 vColor;
varying float vBrightness;

void main() {
  vColor = starColor;
  vBrightness = brightness;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = size * uPixelRatio;
  #include <logdepthbuf_vertex>
}
