// Motion system. One place for timing so the whole app moves the same way.
// - Entrances ease out (fast start, gentle settle); exits are quicker than entrances.
// - Small distances (8-12px): motion should orient, not perform.
// - Springs only for things under the finger (press, nav indicator).
// - Safety actions (quick exit) never animate.
import type { Transition, Variants } from "motion/react";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN = [0.4, 0, 1, 1] as const;

export const DUR = { micro: 0.14, ui: 0.24, enter: 0.34, exit: 0.16 };

export const pressSpring: Transition = { type: "spring", stiffness: 520, damping: 32, mass: 0.6 };
export const indicatorSpring: Transition = { type: "spring", stiffness: 420, damping: 36 };

/** Screen-to-screen: content rises 10px and fades in; leaves quickly with no travel. */
export const screen: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DUR.enter, ease: EASE_OUT, when: "beforeChildren", staggerChildren: 0.05 },
  },
  exit: { opacity: 0, transition: { duration: DUR.exit, ease: EASE_IN } },
};

/** Children of a screen enter one after another (capped by how few items a screen has). */
export const rise: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE_OUT } },
};

export const bubble = (mine: boolean): Variants => ({
  initial: { opacity: 0, y: 8, scale: 0.98, x: mine ? 6 : -6 },
  animate: { opacity: 1, y: 0, scale: 1, x: 0, transition: { duration: DUR.ui, ease: EASE_OUT } },
});
