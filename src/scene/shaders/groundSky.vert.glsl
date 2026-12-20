// 산란 적분은 꼭짓점마다 하고, 해 둘레처럼 급하게 변하는 위상 함수만 조각 셰이더에서 곱한다
varying vec3 vDirection;
varying vec3 vRayleigh;
varying vec3 vMie;

void main() {
  vDirection = normalize(position);
  scatter(normalize(vec3(vDirection.x, max(vDirection.y, 0.0), vDirection.z)), vRayleigh, vMie);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
