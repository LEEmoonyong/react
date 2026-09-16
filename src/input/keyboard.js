// 비행·카메라 조작용 키 상태.
// event.code(KeyW, ArrowUp)로 판별한다. event.key는 한글 입력 상태에서 'ㅈ' 같은 값이 들어와 WASD가 동작하지 않는다.
// 시간·표시 단축키(P, L, O 등)는 각자의 훅이 따로 처리하고, 여기서는 "누르고 있는" 키만 다룬다.

export const pressedKeys = new Set()

/** 이 키들은 페이지 스크롤을 막는다 (비행 중 Space·방향키로 화면이 움직이지 않게) */
const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

/** 글자를 입력하거나 키로 조작하는 컨트롤에 포커스가 있으면 키를 양보한다 */
export function isKeyboardControl(el) {
  if (!el) return false
  if (el.isContentEditable) return true
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

export function handleKeyDown(event, activeElement, keys = pressedKeys) {
  if (event.ctrlKey || event.altKey || event.metaKey) return false
  if (isKeyboardControl(activeElement)) return false
  keys.add(event.code)
  return SCROLL_KEYS.has(event.code)
}

export function handleKeyUp(event, keys = pressedKeys) {
  keys.delete(event.code)
}

export function isPressed(code, keys = pressedKeys) {
  return keys.has(code)
}

/** 창이 포커스를 잃으면 keyup이 오지 않으므로 모두 뗀 것으로 본다 (Alt+Tab 뒤 키가 눌린 채로 남는 문제) */
export function attachKeyboard(target = window, doc = document) {
  const onKeyDown = (event) => {
    if (handleKeyDown(event, doc.activeElement)) event.preventDefault()
  }
  const onKeyUp = (event) => handleKeyUp(event)
  const releaseAll = () => pressedKeys.clear()
  const onVisibility = () => {
    if (doc.hidden) releaseAll()
  }
  target.addEventListener('keydown', onKeyDown)
  target.addEventListener('keyup', onKeyUp)
  target.addEventListener('blur', releaseAll)
  doc.addEventListener('visibilitychange', onVisibility)
  return () => {
    target.removeEventListener('keydown', onKeyDown)
    target.removeEventListener('keyup', onKeyUp)
    target.removeEventListener('blur', releaseAll)
    doc.removeEventListener('visibilitychange', onVisibility)
    releaseAll()
  }
}
