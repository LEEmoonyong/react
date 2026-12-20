// 최대 탑재량은 설계를 여러 번 만들어 봐야 알 수 있어 몇 초 걸린다. 화면이 멈추지 않게 따로 계산한다.
import { maxPayload } from './blueprint.js'

self.onmessage = ({ data: { key, destination, mission, startDay } }) => {
  self.postMessage({ key, limit: maxPayload(destination, mission, startDay) })
}
