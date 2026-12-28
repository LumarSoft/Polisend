"use client";

import { useEffect } from "react";

/** Where each piece falls: along the top and the sides, clear of the text in the middle. */
const PIECES = [
  { x: 24, y: 22, turn: -20 },
  { x: 58, y: 44, turn: 35 },
  { x: 20, y: 68, turn: 60 },
  { x: 90, y: 16, turn: 12 },
  { x: 126, y: 28, turn: -40 },
  { x: 164, y: 14, turn: 25 },
  { x: 200, y: 28, turn: 70 },
  { x: 236, y: 16, turn: -15 },
  { x: 264, y: 44, turn: 40 },
  { x: 298, y: 24, turn: -55 },
  { x: 302, y: 70, turn: 15 },
];
const COLORS = [
  "fill-ember",
  "fill-amber-400",
  "fill-rose-400",
  "fill-sky-400",
];

// The app's color, amber, rose and sky, like the pieces above. The library only takes hex.
const SHOW_COLORS = ["#7c5cf0", "#fbbf24", "#fb7185", "#38bdf8"];

/**
 * The animation: one cannon on each side, fired twice. The library draws it on its own canvas, over the dialog and
 * without taking clicks. It is loaded only when the greeting shows, and does nothing for reduced motion.
 */
function useConfettiShow(): void {
  useEffect(() => {
    let unmounted = false;
    let stop: (() => void) | undefined;

    import("canvas-confetti")
      .then(({ default: confetti }) => {
        if (unmounted) return;
        const shoot = () => {
          const shot = {
            spread: 65,
            // Fewer and slower on a phone: they stay on the screen and the text can be read.
            particleCount: window.innerWidth < 640 ? 35 : 70,
            startVelocity: Math.min(65, 25 + window.innerWidth / 30),
            colors: SHOW_COLORS,
            zIndex: 1000,
            disableForReducedMotion: true,
          };
          void confetti({ ...shot, angle: 60, origin: { x: 0, y: 0.75 } });
          void confetti({ ...shot, angle: 120, origin: { x: 1, y: 0.75 } });
        };
        shoot();
        const secondShot = setTimeout(shoot, 700);
        stop = () => {
          clearTimeout(secondShot);
          confetti.reset();
        };
      })
      // Not loaded (offline, say): the greeting is complete without it.
      .catch(() => undefined);

    return () => {
      unmounted = true;
      stop?.();
    };
  }, []);
}

/** Decorative confetti behind the top of the New Year greeting. */
export function NewYearConfetti() {
  useConfettiShow();

  return (
    <svg
      aria-hidden
      viewBox="0 0 320 96"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-24 w-full"
    >
      {PIECES.map((piece, i) => (
        <rect
          key={piece.x}
          x={piece.x - 5}
          y={piece.y - 2.5}
          width={10}
          height={5}
          rx={1.5}
          transform={`rotate(${piece.turn} ${piece.x} ${piece.y})`}
          className={COLORS[i % COLORS.length]}
        />
      ))}
    </svg>
  );
}
