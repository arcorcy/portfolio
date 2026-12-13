import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Headline, EASE } from '../lib/motion.jsx'
import { work } from '../data/content.js'
import { projects } from '../data/projects.js'
import Study from './Study.jsx'

/* ------------------------------------------------------------------
   The title, which starts life as a teaser at the foot of the hero: it
   turns up three seconds in to invite the scroll, then grows and rises
   into its own place as the page moves.

   The same element throughout, never a copy. Its finished state is simply
   no transform at all, which is why it lands exactly where it belongs
   without the destination ever being measured: only its resting centre
   is, and that is read off a wrapper the transform never touches, since
   measuring the moving element would feed its own offset back in.
   ------------------------------------------------------------------ */
const TEASER_DELAY = 3000
const TEASER_AT = 0.92 // where it waits in the viewport, top down
const LAND_AT = 0.3 // where the growth finishes, same scale
const TEASER_SCALE = 0.3

/* The nudge under the teaser. Sized for the scale it is drawn at, not the one
   it is written at: inside the shrinking wrapper, 64px reads as 19px. */
function Nudge({ opacity }) {
  return (
    <motion.svg
      width="40"
      height="64"
      viewBox="0 0 40 64"
      fill="none"
      aria-hidden="true"
      /* Out of the flow, so the space it needs is never charged to the layout
         it leaves behind. pointer-events-none because at rest it is an
         invisible 40x64 box sitting over the top of the strip. */
      className="pointer-events-none absolute left-1/2 top-full mt-5 text-ink"
      // The centring translate goes through Framer, which owns the transform.
      style={{ opacity, x: '-50%' }}
    >
      <path
        d="M20 4C12 18 28 32 20 48"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M12 40.5L20 50l8-9.5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </motion.svg>
  )
}

function Teaser({ reduce }) {
  const home = useRef(null)
  const [geometry, setGeometry] = useState(null)
  const [shown, setShown] = useState(reduce)
  /* The link only exists while the teaser is still a teaser. Past that the href
     is dropped rather than the clicks blocked: an anchor with no href is not a
     link at all, so nothing is focusable or announced, and the heading stays
     selectable. Blocking pointer events would have taken that away too. */
  const [live, setLive] = useState(!reduce)
  const { scrollY } = useScroll()

  useLayoutEffect(() => {
    if (reduce) return undefined

    function measure() {
      const el = home.current
      if (!el) return
      const vh = window.innerHeight
      /* Where the title rests on the page, worked out as if its panel were not
         pinned: the section's own top, which never sticks, plus how far down the
         panel the title sits, which sticking does not change. Read straight off
         the title's box, a load or a resize landing mid-pin measured the stuck
         position and threw the teaser hundreds of pixels off.

         The centre, not the top: a scale about the centre leaves it put, so the
         aim holds whatever size the teaser is drawn at. */
      const section = el.closest('section')
      const panel = section.firstElementChild
      const centre =
        section.getBoundingClientRect().top +
        window.scrollY +
        (el.getBoundingClientRect().top - panel.getBoundingClientRect().top) +
        el.offsetHeight / 2
      const over = Math.max(1, centre - LAND_AT * vh)
      setGeometry({ from: TEASER_AT * vh - centre, over })
      // Settled here too, not only on scroll: a resize moves the threshold, and
      // waiting for the next scroll to notice would leave it stale.
      setLive(window.scrollY < over)
    }

    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [reduce])

  /* Three seconds, or the first scroll, whichever comes first: someone who
     scrolls straight away should not be left waiting for a teaser. The same
     listener settles the link, off the browser's own scroll events rather than
     off the animated scroll value: whether a link exists is state, not motion,
     and it should not depend on a frame having been rendered. */
  useEffect(() => {
    if (reduce) return undefined

    const timer = setTimeout(() => setShown(true), TEASER_DELAY)

    function onScroll() {
      setShown(true)
      if (geometry) setLive(window.scrollY < geometry.over)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [reduce, geometry])

  function progress(v) {
    if (!geometry) return 1
    const t = Math.min(1, Math.max(0, v / geometry.over))
    return 1 - (1 - t) ** 3
  }

  const y = useTransform(scrollY, (v) => (geometry ? geometry.from * (1 - progress(v)) : 0))
  const scale = useTransform(scrollY, (v) => TEASER_SCALE + (1 - TEASER_SCALE) * progress(v))
  // The nudge belongs to the teaser, so it leaves as the title takes its size.
  const nudge = useTransform(scrollY, (v) => (geometry ? 1 - progress(v) : 0))

  return (
    <div ref={home}>
      <motion.div
        style={reduce ? undefined : { y, scale }}
        /* Spelled out rather than left to animate on its own: without an
           explicit initial, the first opacity is only written on the first
           frame, so the title can flash at full strength before its turn. */
        initial={{ opacity: reduce ? 1 : 0 }}
        animate={{ opacity: shown ? 1 : 0 }}
        transition={{ duration: 0.8, ease: EASE }}
      >
        {/* relative for the nudge, which hangs off the bottom of the title
            rather than sitting under it in the flow: it belongs to the hero and
            fades out for good, and 84px of dead space between the title and the
            cards is what it left behind once it had gone. */}
        <a
          href={live ? '#work' : undefined}
          data-cursor={live ? 'link' : undefined}
          className="relative block"
        >
          {/* No exit: this title stays put when it scrolls off (asked on
              13/12/2026), unlike the other section titles. */}
          <Headline lines={work.title} className="display-lg text-center" shown={shown} />
          {!reduce && <Nudge opacity={nudge} />}
        </a>
      </motion.div>
    </div>
  )
}

/* ------------------------------------------------------------------
   The grid: two cards per project, the shot and the words, in a
   checkerboard. Even projects put the shot on the left, odd ones on the
   right, so the eye zigzags down the page instead of running down one
   column of pictures. Below md it is one column, shot first every time:
   a checkerboard of one column is just a list with the order scrambled.
   ------------------------------------------------------------------ */

/* The arrow in the corner of a text card. White on paper at rest, ink when
   the card is pointed at: it is what says the card opens, so it is what
   answers the hover. Never lime, the accent has its five places already. */
function Corner({ lit }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute right-6 top-6 flex h-14 w-14 items-center justify-center rounded-full transition-colors duration-300 ${
        lit ? 'bg-ink text-white' : 'bg-white text-ink'
      }`}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path
          d="M5 13L13 5M6 5h7v7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

/* Both cards share one hover: pointing at either lights the arrow, so the
   pair reads as one project and not as two tiles. The shot itself stays put. */
function Pair({ project, index, onOpen, reduce }) {
  const [hover, setHover] = useState(false)
  const flip = index % 2 === 1
  const hoverProps = {
    onPointerEnter: () => setHover(true),
    onPointerLeave: () => setHover(false),
  }
  const enter = (delay) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 40 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: '0px 0px -10% 0px' },
          transition: { duration: 0.8, delay, ease: EASE },
        }

  /* One row per project, its own grid: `order` only swaps the two cards
     inside it, where on the shared grid it would have reshuffled every card. */
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-8">
      {/* The shot. A click target for the pointer, but out of the tab order and
          the accessibility tree: the text card next to it is the one button, so
          a keyboard or a screen reader meets each project once. */}
      <motion.div
        {...enter(0)}
        {...hoverProps}
        aria-hidden="true"
        onClick={() => onOpen(project)}
        data-cursor="link"
        className={`relative aspect-[4/3] cursor-pointer overflow-hidden rounded-panel md:aspect-square ${
          flip ? 'md:order-2' : ''
        }`}
        // An inline var: the mat key comes from the data (see Study.jsx).
        style={{ backgroundColor: `var(--color-mat-${project.mat})` }}
      >
        {/* The shot sits in from the top left and runs off the other two edges,
            so an interface keeps its header and its left rail, the two parts
            that say what it is. */}
        <img
          src={project.cover}
          alt=""
          loading="lazy"
          className="absolute left-[10%] top-[12%] h-full w-[110%] max-w-none rounded-tl-shot object-cover object-left-top shadow-[0_24px_60px_-24px_rgba(1,1,2,0.35)]"
        />
      </motion.div>

      <motion.button
        {...enter(reduce ? 0 : 0.08)}
        {...hoverProps}
        type="button"
        onClick={() => onOpen(project)}
        data-cursor="link"
        className={`relative flex flex-col justify-center rounded-panel bg-paper p-8 text-left sm:p-12 md:aspect-square ${
          flip ? 'md:order-1' : ''
        }`}
      >
        <Corner lit={hover} />
        <span className="block pr-16 text-[clamp(1.4rem,2vw,1.9rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-ink">
          {project.title}
        </span>
        <span className="mt-5 block text-[clamp(1.05rem,1.4vw,1.35rem)] leading-[1.5] text-mute">
          {project.subtitle}
        </span>
        <span className="sr-only">. {work.open}</span>
      </motion.button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
export default function Work() {
  const reduce = useReducedMotion()
  const [study, setStudy] = useState(null)

  /* The page behind is sealed for exactly as long as a study is open: no
     scrolling, and inert takes it out of the tab order and the accessibility
     tree in one attribute. Released the moment the study closes rather than
     when its exit animation ends, so a stalled animation can never strand the
     page. */
  useEffect(() => {
    if (!study) return undefined

    const root = document.getElementById('root')
    const html = document.documentElement

    /* Locked on html, not on body: when html is `overflow: visible`, the
       body's own overflow does not reach the viewport. The scrollbar's gutter
       is paid back as padding so a platform with classic scrollbars does not
       jump. */
    const wasOverflow = html.style.overflow
    const wasPadding = html.style.paddingRight
    const bar = window.innerWidth - html.clientWidth
    html.style.overflow = 'hidden'
    if (bar > 0) html.style.paddingRight = `${bar}px`
    root?.setAttribute('inert', '')

    return () => {
      html.style.overflow = wasOverflow
      html.style.paddingRight = wasPadding
      root?.removeAttribute('inert')
    }
  }, [study])

  const open = (project) => project.study && setStudy(project)

  return (
    <section id="work" className="relative">
      {/* The first child is the panel the teaser measures itself against.
          z-10 so the grid, painted after the section, stays under it. */}
      <div className="gutter relative z-10 pt-24 lg:pt-32">
        <Teaser reduce={reduce} />

        <div className="mt-16 flex flex-col gap-5 md:gap-8 lg:mt-24">
          {projects.map((project, i) => (
            <Pair key={project.id} project={project} index={i} onOpen={open} reduce={reduce} />
          ))}
        </div>
      </div>

      <AnimatePresence>
        {study && <Study key={study.id} project={study} onClose={() => setStudy(null)} />}
      </AnimatePresence>
    </section>
  )
}
