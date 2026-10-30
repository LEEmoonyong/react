import { KEYMAP } from '../../input/keymap.js'
import { useSimStore } from '../../store/useSimStore.js'
import { TOURS } from '../../tours/tours.js'
import Dialog from '../common/Dialog.jsx'

export default function HelpDialog() {
  const { closeDialog, startTour } = useSimStore.getState()

  return (
    <Dialog title="사용 안내" onClose={closeDialog} className="help-dialog">
      <p className="help-intro">
        태양계 천체의 실제 위치를 시간에 따라 보여 주는 3D 시뮬레이터입니다. 천체를 클릭하면 정보가, 더블클릭하면 그
        천체로 날아갑니다. 아래 시간 패널로 과거와 미래로 갈 수 있고, <kbd>V</kbd>를 누르면 우주선처럼 자유롭게 날아다닐
        수 있습니다. 위쪽 <strong>천문 현상</strong>에서 앞으로 일어날 일식·월식과 행성의 충을 찾아 그 시각의 하늘로 갈
        수 있습니다.
      </p>

      <section className="help-tours">
        <h3>가이드 투어</h3>
        <div className="help-tour-list">
          {TOURS.map((tour) => (
            <button key={tour.id} type="button" onClick={() => startTour(tour.id)}>
              <strong>{tour.title}</strong>
              <span>{tour.summary}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="help-keymap">
        {KEYMAP.map(({ group, keys }) => (
          <section key={group}>
            <h3>{group}</h3>
            <dl>
              {keys.map(([key, action]) => (
                <div key={key}>
                  <dt>
                    <kbd>{key}</kbd>
                  </dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="help-footer">
        이 안내는 <kbd>H</kbd>나 오른쪽 위 <kbd>?</kbd> 버튼으로 다시 볼 수 있습니다.
      </p>
    </Dialog>
  )
}
