#include <common>
#include <logdepthbuf_pars_fragment>

// 황도면(y = 0) 무한 그리드. 카메라 높이에 따라 간격(10의 거듭제곱)을 바꾸며 교차 페이드한다.
uniform vec3 uCamera;
uniform vec3 uColor;
uniform float uOpacity;

varying vec3 vWorld;

float gridLine(vec2 p, float spacing) {
  vec2 coord = p / spacing;
  vec2 width = fwidth(coord);
  vec2 g = abs(fract(coord - 0.5) - 0.5) / width;
  return 1.0 - min(min(g.x, g.y), 1.0);
}

void main() {
  // 카메라 높이만 쓰면 멀리서 비스듬히 볼 때 그리드가 사라지므로 원점까지의 거리도 반영한다
  float height = max(abs(uCamera.y), 1e-4);
  float scale = max(height, length(uCamera) * 0.25);
  float lod = log(scale) / log(10.0);
  float level = floor(lod);
  float t = fract(lod);
  float fine = pow(10.0, level - 1.0);
  float coarse = fine * 10.0;

  float alpha = max(gridLine(vWorld.xz, fine) * (1.0 - t) * 0.45, gridLine(vWorld.xz, coarse) * 0.8);
  float distance = length(vWorld.xz - uCamera.xz);
  float reach = max(height * 14.0, length(uCamera) * 1.6);
  alpha *= 1.0 - smoothstep(reach * 0.25, reach, distance);

  if (alpha <= 0.001) discard;
  gl_FragColor = vec4(uColor, alpha * uOpacity);
  #include <logdepthbuf_fragment>
}
