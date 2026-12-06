import { useEffect, useRef } from "react";
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  type MotionValue,
  type Transition,
} from "motion/react";
import type { StackSlot } from "./toastStackLayout";

interface Place {
  y: number;
  scale: number;
  text: number;
}

const mix = (from: number, to: number, progress: number) =>
  from + (to - from) * progress;

/** Between its place now and its place once the toast in front is gone, `progress` of the way. */
function placeAt(
  slot: StackSlot,
  promote: StackSlot | undefined,
  progress: number,
): Place {
  const to = promote ?? slot;
  return {
    y: mix(slot.y, to.y, progress),
    scale: mix(slot.scale, to.scale, progress),
    text: mix(slot.contentOpacity, to.contentOpacity, progress),
  };
}

interface SlotMotionOptions {
  slot: StackSlot;
  /** Its place once the toast being swiped is gone; undefined when none is being swiped */
  promote: StackSlot | undefined;
  /** How far the swiped toast is gone, 0 to 1 */
  progress: MotionValue<number>;
  /** A new toast rises from this far below its place */
  enterOffset: number;
  spring: Transition;
  reducedMotion: boolean;
}

/**
 * A toast's place in the stack as motion values (UX-04). It springs to `slot` when the stack changes,
 * and while the toast in front is swiped it moves toward `promote` in step with the swipe: a little
 * for a short swipe, nearly all the way when the swiped toast is nearly gone.
 */
export function useSlotMotion({
  slot,
  promote,
  progress,
  enterOffset,
  spring,
  reducedMotion,
}: SlotMotionOptions) {
  const y = useMotionValue(reducedMotion ? slot.y : slot.y + enterOffset);
  const scale = useMotionValue(slot.scale);
  const text = useMotionValue(slot.contentOpacity);
  const target = useRef({ slot, promote });

  const setNow = (place: Place) => {
    for (const value of [y, scale, text]) value.stop();
    y.set(place.y);
    scale.set(place.scale);
    text.set(place.text);
  };

  // The stack changed: spring to the new place (counting a swipe in progress)
  useEffect(() => {
    const swipeBegan = promote !== undefined && !target.current.promote;
    target.current = { slot, promote };
    const place = placeAt(slot, promote, progress.get());
    // Reduced motion, or a swipe that just began: be where the swipe says now, no spring to catch up
    if (reducedMotion || swipeBegan) {
      for (const value of [y, scale, text]) value.stop();
      y.set(place.y);
      scale.set(place.scale);
      text.set(place.text);
      return;
    }
    const runs = [
      animate(y, place.y, spring),
      animate(scale, place.scale, spring),
      animate(text, place.text, { duration: 0.16 }),
    ];
    return () => runs.forEach((run) => run.stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the place's numbers, not the objects
  }, [
    slot.y,
    slot.scale,
    slot.contentOpacity,
    promote?.y,
    promote?.scale,
    promote?.contentOpacity,
    reducedMotion,
  ]);

  // The swipe moved: follow it at once, without a spring
  useMotionValueEvent(progress, "change", (value) => {
    const { slot: now, promote: next } = target.current;
    if (next) setNow(placeAt(now, next, value));
  });

  return { y, scale, text };
}
