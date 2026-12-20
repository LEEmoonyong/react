import { useEffect, useState } from 'react'

const known = new Map()

/** 임무마다 실을 수 있는 최대 탑재량 (kg). 계산하는 동안이거나 임무를 고르지 않았으면 null */
export function usePayloadLimit(destination, mission, startDay) {
  const key = destination && mission ? [destination, mission, startDay].join('|') : null
  const [, refresh] = useState(0)
  useEffect(() => {
    if (!key || known.has(key)) return
    const worker = new Worker(new URL('../../lab/payloadLimit.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      known.set(data.key, data.limit)
      refresh((count) => count + 1)
      worker.terminate()
    }
    worker.postMessage({ key, destination, mission, startDay })
    return () => worker.terminate() // 다른 임무를 고르면 하던 계산을 멈춘다
  }, [key, destination, mission, startDay])
  return known.get(key) ?? null
}
