// 버튼을 마우스로 누른 뒤 포커스가 남아 있으면 Space(상승)가 버튼을 다시 누른다. 누른 직후 포커스를 뺀다.
export const blurOnPointerUp = (event) => event.currentTarget.blur()
