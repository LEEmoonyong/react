varying vec3 vDirection;
varying vec3 vHaze; // 같은 방위 지평선 하늘의 색

void main() {
  vDirection = normalize(position);
  vec3 level = normalize(vec3(vDirection.x, 0.035, vDirection.z));
  vec3 rayleigh;
  vec3 mie;
  scatter(level, rayleigh, mie);
  vHaze = skyColor(level, rayleigh, mie);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
