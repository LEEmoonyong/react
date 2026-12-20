import { jdToCalendar } from '../../astro/time.js'

export const dateText = (jd) => {
  const c = jdToCalendar(jd + 1e-6)
  return `${c.year}. ${c.month}. ${c.day}.`
}

export const durationText = (days) => (days < 10 ? `${days.toFixed(1)}일` : days < 730 ? `${Math.round(days)}일` : `${(days / 365.25).toFixed(1)}년`)
