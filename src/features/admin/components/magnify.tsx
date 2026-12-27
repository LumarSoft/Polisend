'use client'

import { createContext, useContext, useRef, type PointerEvent, type ReactNode } from 'react'
import { motion, motionValue, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring } from 'framer-motion'

/**
 * Magnification, as in the Mac's dock: in a column of icons, the one under the mouse grows and the ones around it grow
 * less the further they are. Only the icons grow: rows, texts and what is clicked stay in place. For a mouse only, and
 * off with «reduce motion».
 *
 *     const magnify = useMagnify()
 *     <div {...magnify.props}>
 *       <MagnifyColumn value={magnify.height}>… <Magnified to={1.5} reach={93}><Icon /></Magnified> …</MagnifyColumn>
 *     </div>
 *
 * Its value is how high the mouse is in the window while it is over the column; Infinity when it is not.
 */
export const MagnifyColumn = createContext(motionValue(Infinity))

export function useMagnify() {
  const height = useMotionValue(Infinity)
  const reduced = useReducedMotion()
  const rest = () => height.set(Infinity)

  return {
    height,
    props: {
      onPointerMove: (event: PointerEvent) => {
        if (event.pointerType === 'mouse' && !reduced) height.set(event.clientY)
      },
      onPointerLeave: rest,
      // Scrolling moves the icons under a mouse that is still.
      onScroll: rest,
    },
  }
}

/** Quick to follow the mouse, with no bounce. */
const SPRING = { stiffness: 320, damping: 26, mass: 0.4 }

interface MagnifiedProps {
  /** Its size with the mouse on it: 1.5 is half as big again. */
  to: number
  /** From how many pixels away it starts to grow. */
  reach: number
  children: ReactNode
}

export function Magnified({ to, reach, children }: MagnifiedProps) {
  const icon = useRef<HTMLSpanElement>(null)
  const size = useMotionValue(1)
  const scale = useSpring(size, SPRING)

  useMotionValueEvent(useContext(MagnifyColumn), 'change', mouse => {
    const box = icon.current?.getBoundingClientRect()
    const away = box ? Math.abs(mouse - (box.top + box.height / 2)) : Infinity
    size.set(away < reach ? 1 + (to - 1) * (1 - away / reach) : 1)
  })

  return (
    <motion.span ref={icon} style={{ scale }} className="grid shrink-0">
      {children}
    </motion.span>
  )
}
