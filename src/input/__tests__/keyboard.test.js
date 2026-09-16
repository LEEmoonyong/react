import { describe, expect, it } from 'vitest'
import { attachKeyboard, handleKeyDown, handleKeyUp, isKeyboardControl, isPressed, pressedKeys } from '../keyboard.js'

const key = (code, extra = {}) => ({ code, key: 'x', ctrlKey: false, altKey: false, metaKey: false, ...extra })

describe('키보드 상태', () => {
  it('한글 입력 상태(event.key가 ㅈ)여도 event.code로 W를 인식한다', () => {
    const keys = new Set()
    handleKeyDown(key('KeyW', { key: 'ㅈ' }), null, keys)
    expect(isPressed('KeyW', keys)).toBe(true)
    handleKeyUp(key('KeyW', { key: 'ㅈ' }), keys)
    expect(isPressed('KeyW', keys)).toBe(false)
  })

  it('입력칸·선택 상자에 포커스가 있으면 키를 무시한다', () => {
    const keys = new Set()
    handleKeyDown(key('KeyW'), { tagName: 'INPUT' }, keys)
    handleKeyDown(key('KeyA'), { tagName: 'SELECT' }, keys)
    expect(keys.size).toBe(0)
    expect(isKeyboardControl({ tagName: 'BUTTON' })).toBe(false)
  })

  it('Ctrl 조합은 비행 키로 쓰지 않는다 (Ctrl+W는 브라우저 탭 닫기)', () => {
    const keys = new Set()
    handleKeyDown(key('KeyW', { ctrlKey: true }), null, keys)
    expect(keys.size).toBe(0)
  })

  it('Space와 방향키는 페이지 스크롤을 막아야 한다고 알린다', () => {
    const keys = new Set()
    expect(handleKeyDown(key('Space'), null, keys)).toBe(true)
    expect(handleKeyDown(key('ArrowUp'), null, keys)).toBe(true)
    expect(handleKeyDown(key('KeyW'), null, keys)).toBe(false)
  })

  it('창이 포커스를 잃으면 눌린 키를 모두 뗀다', () => {
    const listeners = {}
    const target = {
      addEventListener: (type, fn) => (listeners[type] = fn),
      removeEventListener: () => {},
    }
    const doc = { activeElement: null, hidden: false, addEventListener: () => {}, removeEventListener: () => {} }
    const detach = attachKeyboard(target, doc)
    listeners.keydown({ ...key('KeyD'), preventDefault: () => {} })
    expect(isPressed('KeyD')).toBe(true)
    listeners.blur()
    expect(pressedKeys.size).toBe(0)
    detach()
  })
})
