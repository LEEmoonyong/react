// CC BY 4.0 텍스처는 앱 안에 출처를 밝혀야 한다. 10단계에서 "정보" 창으로 옮긴다.
export default function Credits() {
  return (
    <div className="credits">
      텍스처{' '}
      <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
        Solar System Scope
      </a>{' '}
      (CC BY 4.0) · 별{' '}
      <a href="https://github.com/ofrohn/d3-celestial" target="_blank" rel="noreferrer">
        d3-celestial
      </a>
      /XHIP · 궤도 JPL
    </div>
  )
}
