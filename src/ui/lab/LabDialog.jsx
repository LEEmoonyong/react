import { useLabStore } from '../../lab/labStore.js'
import { useSimStore } from '../../store/useSimStore.js'
import Dialog from '../common/Dialog.jsx'
import BuildTab from './BuildTab.jsx'
import RecordsTab from './RecordsTab.jsx'
import './lab.css'

// 우주선 실험실: 만들기(설계·발사)와 발사 기록.

export default function LabDialog() {
  const tab = useLabStore((state) => state.tab)
  const count = useLabStore((state) => state.missions.length)
  const { setTab } = useLabStore.getState()
  return (
    <Dialog title="우주선 실험실" onClose={useSimStore.getState().closeDialog} className="lab-dialog">
      <div className="lab-tabs" role="tablist" aria-label="실험실">
        <button type="button" role="tab" aria-selected={tab === 'build'} className={tab === 'build' ? 'is-active' : ''} onClick={() => setTab('build')}>
          만들기
        </button>
        <button type="button" role="tab" aria-selected={tab === 'records'} className={tab === 'records' ? 'is-active' : ''} onClick={() => setTab('records')}>
          발사 기록 {count > 0 && count}
        </button>
        <details className="lab-how">
          <summary>어떻게 계산하나요?</summary>
          <div>
            <p>
              <b>경로</b> 화면 속 행성의 실제 위치로 람베르트 문제(두 지점을 정해진 시간에 잇는 궤도)를 풀고, 지구 탈출과 도착 구간을 이어 붙입니다.
              실제 임무의 첫 설계 단계와 같은 방법입니다. 다른 행성의 중력을 빌리는 스윙바이는 넣지 않았습니다.
            </p>
            <p>
              <b>로켓</b> 치올콥스키 로켓 방정식을 단마다 적용하고, 중력·공기 저항 손실과 지구 자전의 도움을 더합니다. 엔진 값은 공개 자료를 반올림한 근사값입니다.
            </p>
            <p>
              <b>성공 확률</b> 발사부터 도착까지 모든 위험을 하나씩 피할 확률의 곱입니다. 여유 속도, 열, 착지 속도, 전력은 계산한 값에서 나오고,
              엔진 고장과 충돌 같은 우연한 사고의 확률은 실제 경향을 본떠 게임에 맞게 정한 값입니다. 유성체 충돌은 현실보다 훨씬 잦게 했습니다.
            </p>
            <p>
              <b>추천 설계도</b> 잘 되는 설계를 하나 구한 뒤 값을 조금씩 바꿔 보며 성공 확률이 높게 유지되는 범위를 찾습니다. 여러 값을 함께 바꿔도 대부분 잘 되도록 범위를 좁혀 두었습니다.
            </p>
          </div>
        </details>
      </div>
      {tab === 'build' ? <BuildTab /> : <RecordsTab />}
    </Dialog>
  )
}
