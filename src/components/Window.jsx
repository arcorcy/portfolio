/**
 * Window chrome for Experiences: the three dead buttons and the tip they answer
 * with. The windows themselves sit in a fixed bento since 13/12/2026, so there
 * is no drag, stack or lean left here.
 */
import { useState } from 'react'
import { motion } from 'framer-motion'
import { EASE } from '../lib/motion.jsx'

/* Half the shot radius. A window frame at this size wants a tighter corner than a
   card does, and it is the same halving the case study cover uses. */
export const FRAME_RADIUS = 'rounded-[calc(var(--radius-shot)/2)]'

/* ------------------------------------------------------------------
   The three buttons in the corner.

   2.5 rather than 3, and gap-1 rather than 1.5: these frames are drawn at a
   fraction of the size of the thing they imitate, so chrome copied at its real
   proportions reads as oversized furniture. The whole of the drawn chrome is
   pitched a notch down from that, here and in both sections' bars.

   None of them does anything, and that is the joke: they are there to be tried.
   All three are therefore the same switched-off colour. There used to be a lime
   one that opened the window full screen, and it earned the accent by being the
   only one that acted; now that nothing acts, a lime dot would only be one more
   place the accent turns up for nothing.
   ------------------------------------------------------------------ */
const DOTS = [
  { id: 'close', label: 'Close the window' },
  { id: 'minimize', label: 'Minimize the window' },
  { id: 'expand', label: 'Open the window full screen' },
]

export function Dots({ onRefuse, onRest, dark = false }) {
  return (
    /* self-center rather than the row's items-end: a tab strip is flush with the
       bottom of its own strip, and dots sitting on that line straddled the border
       under it. */
    <div className="flex shrink-0 items-center gap-1 self-center">
      {DOTS.map((dot) => (
        <button
          key={dot.id}
          type="button"
          aria-label={dot.label}
          /* aria-disabled rather than disabled: they stay reachable, so the tip
             can answer a keyboard too. */
          aria-disabled
          data-cursor="hover"
          onMouseEnter={onRefuse}
          onFocus={onRefuse}
          onMouseLeave={onRest}
          onBlur={onRest}
          className={`h-2.5 w-2.5 rounded-full transition-transform duration-300 hover:scale-110 ${
            dark ? 'bg-white/20' : 'bg-paper-deep'
          }`}
        />
      ))}
    </div>
  )
}

/* The tip is placed from the button's own box rather than guessed at. TIP_HEIGHT
   is not a guess either: it is this tip's own box, one line of text-sm at 20px on
   two lots of 0.5rem of padding, measured at 34px. EDGE is what it keeps off the
   viewport. */
const TIP_HEIGHT = 36
const TIP_GAP = 12
const EDGE = 8

export function Tip({ tip, children }) {
  const above = tip.side === 'above'

  return (
    <motion.p
      /* fixed, and outside the frame: a window clips its own corners, and above a
         button sitting in the chrome is above the window itself. */
      className="pointer-events-none fixed z-[110] whitespace-nowrap rounded-full bg-ink px-4 py-2 text-sm text-white"
      style={{
        left: tip.x,
        top: tip.y,
        x: above ? '-50%' : 0,
        y: above ? '-100%' : '-50%',
      }}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25, ease: EASE }}
    >
      {children}
    </motion.p>
  )
}

/* Above the button where there is room, beside it where there is not. One of these
   serves a whole section: only one dot can be pointed at a time. */
export function useRefusalTip() {
  const [tip, setTip] = useState(null)

  function onRefuse(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const above = box.top >= TIP_HEIGHT + TIP_GAP + EDGE

    setTip({
      side: above ? 'above' : 'beside',
      x: above ? box.left + box.width / 2 : box.right + TIP_GAP,
      y: above ? box.top - TIP_GAP : box.top + box.height / 2,
    })
  }

  return { tip, onRefuse, onRest: () => setTip(null) }
}
