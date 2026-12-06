import { useRef } from "react";
import { WIDE_SCREEN } from "./useMediaQuery";

/** A finger that moved further than this swiped; it didn't tap. */
export const TAP_SLOP_PX = 8;

export interface ToastSwipeHandlers {
  /** A finger is on the toast: hold the timers */
  onStart: () => void;
  /** Sideways moves this toast */
  onSideways: (dx: number) => void;
  onSidewaysEnd: (dx: number) => void;
  /** Down moves the whole stack */
  onDown: (dy: number) => void;
  onDownEnd: (dy: number) => void;
  /** Lifted without a sideways or downward swipe; `moved` when the finger still moved (e.g. up) */
  onRelease: (moved: boolean) => void;
}

/**
 * Touch gestures on a toast on a phone (UX-04). Once the finger moves past the slop, the gesture
 * locks to one way: sideways swipes this toast, down swipes the whole stack, up does nothing. A press
 * on Undo, Retry or Close stays that button's tap, and a wide screen has no swipe.
 */
export function useToastSwipe(handlers: ToastSwipeHandlers) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const way = useRef<"sideways" | "down" | "none" | null>(null);
  const last = useRef({ dx: 0, dy: 0 });

  const wideScreen = () =>
    typeof window.matchMedia === "function" &&
    window.matchMedia(WIDE_SCREEN).matches;

  const onTouchStart = (e: React.TouchEvent) => {
    if (wideScreen() || (e.target as Element).closest?.("button")) return;
    const touch = e.touches[0]!;
    start.current = { x: touch.clientX, y: touch.clientY ?? 0 };
    way.current = null;
    last.current = { dx: 0, dy: 0 };
    handlers.onStart();
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!start.current) return;
    const touch = e.touches[0]!;
    const dx = touch.clientX - start.current.x;
    const dy = (touch.clientY ?? start.current.y) - start.current.y;
    last.current = { dx, dy };
    if (way.current === null) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= TAP_SLOP_PX) return;
      way.current =
        Math.abs(dx) >= Math.abs(dy) ? "sideways" : dy > 0 ? "down" : "none";
    }
    if (way.current === "sideways") handlers.onSideways(dx);
    else if (way.current === "down") handlers.onDown(Math.max(0, dy));
  };

  const onTouchEnd = () => {
    if (!start.current) return;
    start.current = null;
    const { dx, dy } = last.current;
    if (way.current === "sideways") handlers.onSidewaysEnd(dx);
    else if (way.current === "down") handlers.onDownEnd(Math.max(0, dy));
    else handlers.onRelease(way.current === "none");
  };

  return {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel: onTouchEnd,
  };
}
