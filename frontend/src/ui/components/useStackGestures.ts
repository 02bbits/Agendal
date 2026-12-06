import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  animate,
  useMotionValue,
  useTransform,
  type Transition,
} from "motion/react";

type ToastId = string | number;

/** Pulling the stack down further than this closes every toast. */
export const SWIPE_ALL_PX = 60;
/** A sideways swipe this far has moved the next toast all the way to the front. */
export const SWIPE_PROGRESS_PX = 180;

/** What a swipe on one toast does to the whole stack (UX-04). */
export interface StackGestures {
  /** A toast starts being swiped sideways */
  swipeStart: (id: ToastId) => void;
  /** It moved: the toasts behind follow, in step */
  swipeMove: (dx: number) => void;
  /** It is going away: the toasts behind finish moving up while it flies off */
  swipeAway: () => void;
  /** The swipe fell short: everything goes back */
  swipeCancel: () => void;
  /** The finger pulls the whole stack down; past SWIPE_ALL_PX every toast closes */
  moveDown: (dy: number) => void;
  releaseDown: (dy: number) => void;
  /** The finger moved, so the tap that ends it isn't a tap on the stack */
  swiped: () => void;
}

/**
 * The swipes that change the whole stack on a phone: the toast being swiped away (and how far, so
 * the ones behind move up in step), and the pull down that closes them all. Pulled down, the stack
 * follows the finger and fades; past SWIPE_ALL_PX it drops away and stays there until its toasts
 * have finished closing, so none comes back into view on the way out.
 */
export function useStackGestures(
  ids: readonly ToastId[],
  onDismiss: (id: ToastId) => void,
  swiped: () => void,
  spring: Transition,
) {
  const [swiping, setSwiping] = useState<ToastId | null>(null);
  const progress = useMotionValue(0);
  const stackY = useMotionValue(0);
  const stackFade = useTransform(stackY, [0, 160], [1, 0.25]);
  const current = useRef<readonly ToastId[]>([]);

  // A swiped toast that has closed is no longer "being swiped"
  const swipingId = swiping !== null && ids.includes(swiping) ? swiping : null;

  useEffect(() => {
    // A new toast while the stack is still down (it came before the old ones finished closing)
    if (ids.length > 0 && current.current.length === 0) stackY.set(0);
    current.current = ids;
    // The swiped toast has gone and the others stand where it moved them: start the next swipe at 0
    if (swipingId === null) progress.set(0);
  });

  const gestures = useMemo<StackGestures>(
    () => ({
      swipeStart: (id) => setSwiping(id),
      swipeMove: (dx) =>
        progress.set(Math.min(1, Math.abs(dx) / SWIPE_PROGRESS_PX)),
      swipeAway: () =>
        void animate(progress, 1, { duration: 0.18, ease: "easeOut" }),
      swipeCancel: () =>
        void animate(progress, 0, spring).then(() => setSwiping(null)),
      moveDown: (dy) => stackY.set(dy),
      releaseDown: (dy) => {
        if (dy > SWIPE_ALL_PX) {
          void animate(stackY, dy + 160, {
            duration: 0.18,
            ease: "easeIn",
          }).then(() => current.current.forEach((id) => onDismiss(id)));
          return;
        }
        void animate(stackY, 0, spring);
      },
      swiped,
    }),
    [progress, stackY, onDismiss, swiped, spring],
  );

  // Back in place only once the closed toasts have left the screen
  const onExitComplete = useCallback(() => {
    if (current.current.length === 0) stackY.set(0);
  }, [stackY]);

  return { gestures, swipingId, progress, stackY, stackFade, onExitComplete };
}
