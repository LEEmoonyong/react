#include <common>
#include <logdepthbuf_pars_vertex>

// 우리 은하 모형의 별 구름·먼지 입자. 크기는 실제 길이(AU)라 멀어지면 작아진다.
// - 화면에서 너무 작으면 최소 크기로 두고 넓이만큼 어둡게 한다 (반짝임 방지, 전체 밝기 유지)
// - 카메라가 구름 안에 들어가거나 너무 크게 보이면 흐리게 해 화면을 덮지 않게 한다

attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;

uniform float uProjScale; // 거리 1에서 길이 1이 차지하는 픽셀 수 (드로잉 버퍼 기준)
uniform float uOpacity;
uniform float uMinSize;
uniform float uMaxSize;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float dist = max(-mvPosition.z, 1.0);
  float size = aSize * uProjScale / dist;
  float alpha = aAlpha * uOpacity;
  if (size < uMinSize) {
    alpha *= (size / uMinSize) * (size / uMinSize);
    size = uMinSize;
  }
  if (size > uMaxSize) {
    alpha *= (uMaxSize / size) * (uMaxSize / size);
    size = uMaxSize;
  }
  alpha *= smoothstep(aSize, aSize * 4.0, dist);

  vColor = aColor;
  vAlpha = alpha;
  gl_PointSize = size;
  #include <logdepthbuf_vertex>
}
