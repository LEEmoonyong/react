uniform float uDay;

varying vec3 vDirection;
varying vec3 vRayleigh;
varying vec3 vMie;

void main() {
  vec3 dir = normalize(vDirection);
  vec3 color = skyColor(dir, vRayleigh, vMie);
  // 어두운 그러데이션의 띠 무늬를 줄인다
  color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 700.0;
  // 뒤의 별은 하늘이 밝을수록, 지평선에 가까울수록 묻힌다
  float bright = smoothstep(0.015, 0.16, dot(color, vec3(0.2126, 0.7152, 0.0722)));
  float murk = 0.55 * exp(-max(dir.y, 0.0) * 14.0);
  gl_FragColor = vec4(max(color, 0.0), max(max(bright, murk), smoothstep(0.0, 0.5, uDay) * 0.99));
  #include <logdepthbuf_fragment>
}
