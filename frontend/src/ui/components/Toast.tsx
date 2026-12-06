import { WIDE_SCREEN } from "./useMediaQuery";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { now } from "../../lib/clock";
import { t } from "../copy";
import { XIcon } from "./icons";
import { stackHeight, stackSlot, type StackSlot } from "./toastStackLayout";
import { useElementHeights } from "./useElementHeights";

/** One spring for every move in the stack, so toasts land together. */
const SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.9,
} as const;
/** A new toast rises from this far below its place. */
const ENTER_OFFSET_PX = 48;
/** A swipe further than this closes the toast. */
const SWIPE_DISMISS_PX = 70;
/** A finger that moved further than this swiped; it didn't tap. */
const TAP_SLOP_PX = 8;

export const TOAST_DURATION_MS = 5000;

export interface ToastData {
  /** Each toast has its own id; up to three show at once (UX-04, #168). */
  id: string | number;
  message: string;
  /** Leading icon, e.g. a check for "Completed …". Decorative. */
  icon?: ReactNode;
  /** Usually Undo or Retry, from the copy catalog. */
  actionLabel?: string;
  onAction?: () => void;
}

export interface ToastProps {
  toast: ToastData | null;
  onDismiss: (id: ToastData["id"]) => void;
  /** Errors that block an action are assertive; everything else is polite (UX-60). */
  assertive?: boolean;
  duration?: number;
}

interface ToastAlertProps {
  toast: ToastData;
  duration: number;
  onDismiss: (id: ToastData["id"]) => void;
  /** The stack's one pause: hover, focus or a touch on any toast holds every timer. */
  paused: boolean;
  pause: () => void;
  resume: () => void;
  /** Its place in the stack */
  slot: StackSlot;
  /** Ref that measures the toast's own height */
  measureRef: (el: HTMLElement | null) => void;
  reducedMotion: boolean;
  /** The finger moved the card, so the tap that ends it isn't a tap on the stack */
  onSwiped: () => void;
}

/**
 * Closes the toast after `duration`, counting only the time it is not paused: a pause keeps what
 * is left, so the countdown bar and the timer always agree.
 */
function useToastTimer(
  id: ToastData["id"],
  duration: number,
  paused: boolean,
  onDismiss: (id: ToastData["id"]) => void,
) {
  const left = useRef(duration);
  useEffect(() => {
    if (paused) return;
    const startedAt = now().getTime();
    const timer = setTimeout(() => onDismiss(id), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(0, left.current - (now().getTime() - startedAt));
    };
  }, [id, paused, onDismiss]);
}

function ToastAlert({
  toast,
  duration,
  onDismiss,
  paused,
  pause,
  resume,
  slot,
  measureRef,
  reducedMotion,
  onSwiped,
}: ToastAlertProps) {
  // The swipe moves the whole card (not its text inside the clipped card) and fades it out
  const dragX = useMotionValue(0);
  const dragFade = useTransform(dragX, (x) =>
    Math.max(0.2, 1 - Math.abs(x) / 200),
  );
  const dragOffsetRef = useRef(0);
  const dragStartRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);

  useToastTimer(toast.id, duration, paused, onDismiss);

  // A press on Undo/Retry is a tap, not a drag: capturing it would send the click to the toast, not the button
  const onAction = (e: React.SyntheticEvent) =>
    (e.target as Element).closest?.("button") !== null;

  const isDesktop = () => {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
    ) {
      return window.matchMedia(WIDE_SCREEN).matches;
    }
    return false;
  };

  const moveTo = (diff: number) => {
    dragOffsetRef.current = diff;
    dragX.set(diff);
  };

  // Past 70 px the card flies off the way it was swiped, then closes; short of it, it springs back
  const endSwipe = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const offset = dragOffsetRef.current;
    dragOffsetRef.current = 0;
    if (Math.abs(offset) > SWIPE_DISMISS_PX) {
      onSwiped();
      const away = Math.sign(offset) * window.innerWidth;
      void animate(dragX, away, { duration: 0.18, ease: "easeOut" }).then(() =>
        onDismiss(toast.id),
      );
      return;
    }
    if (Math.abs(offset) > TAP_SLOP_PX) onSwiped();
    void animate(dragX, 0, SPRING);
    resume();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isDesktop() || onAction(e)) return;
    pause();
    dragStartRef.current = e.touches[0].clientX;
    dragOffsetRef.current = 0;
    isDraggingRef.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingRef.current || dragStartRef.current === null) return;
    moveTo(e.touches[0].clientX - dragStartRef.current);
  };

  const handleTouchEnd = endSwipe;

  const handlePointerDown = (e: React.PointerEvent) => {
    // Swipe is only enabled for touch/pen on mobile, disabled for mouse and desktop
    if (
      e.pointerType === "mouse" ||
      isDesktop() ||
      (e.button !== undefined && e.button !== 0) ||
      onAction(e)
    ) {
      return;
    }
    pause();
    dragStartRef.current = e.clientX ?? 0;
    dragOffsetRef.current = 0;
    isDraggingRef.current = true;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // Ignored in test environments
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current || dragStartRef.current === null) return;
    moveTo((e.clientX ?? 0) - dragStartRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignored if capture already lost
    }
    endSwipe();
  };

  const runAction = () => {
    toast.onAction?.();
    onDismiss(toast.id);
  };

  return (
    // The card: moves, scales and takes the front toast's height while it is behind (toastStackLayout)
    <motion.div
      className="pointer-events-auto absolute inset-x-0 bottom-0 origin-bottom overflow-hidden rounded-field bg-neutral shadow-md"
      style={{ zIndex: slot.zIndex, x: dragX }}
      initial={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, y: slot.y + ENTER_OFFSET_PX, scale: slot.scale }
      }
      animate={{
        opacity: 1,
        y: slot.y,
        scale: slot.scale,
        height: slot.height ?? "auto",
      }}
      exit={{
        opacity: 0,
        scale: reducedMotion ? 1 : slot.scale - 0.06,
        transition: { duration: reducedMotion ? 0.12 : 0.2 },
      }}
      transition={reducedMotion ? { duration: 0 } : SPRING}
    >
      {/* A toast behind the front one hides its text until the stack opens */}
      <motion.div
        initial={false}
        animate={{ opacity: slot.contentOpacity }}
        transition={{ duration: reducedMotion ? 0 : 0.16 }}
      >
        <motion.div
          ref={measureRef}
          className="alert flex min-h-11 w-full max-w-full touch-pan-y select-none items-center gap-3 rounded-field border-0 bg-transparent py-2 pl-4 pr-4 text-callout text-neutral-content shadow-none md:w-[380px] md:pr-2"
          style={{ opacity: dragFade }}
          onMouseEnter={pause}
          onMouseLeave={resume}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onFocus={pause}
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            )
              resume();
          }}
        >
          {toast.icon && (
            <span className="inline-flex shrink-0" aria-hidden="true">
              {toast.icon}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate" title={toast.message}>
            {toast.message}
          </span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              className="focus-ring min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-field border-0 bg-transparent px-3 text-callout font-semibold text-neutral-content"
              onClick={runAction}
            >
              <span className="link-swipe">{toast.actionLabel}</span>
            </button>
          )}
          <button
            type="button"
            aria-label={t("common.close")}
            className="focus-ring -ml-[13px] hidden size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-neutral-content/70 transition-colors hover:text-neutral-content md:inline-flex"
            onClick={() => onDismiss(toast.id)}
          >
            <XIcon size={18} aria-hidden="true" />
          </button>
        </motion.div>
        {/* Time left before it closes; it stops whenever the timer is paused */}
        <span
          aria-hidden="true"
          data-testid="toast-countdown"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] origin-left bg-neutral-content/50"
          style={{
            animation: `toast-countdown ${duration}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      </motion.div>
    </motion.div>
  );
}

/** How many toasts show at once (#168): a fourth drops the oldest. */
export const MAX_TOASTS = 3;

export interface ToastStackProps {
  /** Oldest first, as they were shown; at most MAX_TOASTS are drawn. */
  toasts: readonly ToastData[];
  onDismiss: (id: ToastData["id"]) => void;
  /** Errors that block an action are assertive; everything else is polite (UX-60). */
  assertive?: boolean;
  duration?: number;
}

/**
 * Always-mounted live region with up to three toasts (#168), stacked: the newest in front, the older
 * ones behind it, smaller, with their top edge showing. Hover or focus opens the stack into a list on
 * a computer; on a phone a tap opens it and another closes it. Each shows for 5 s; hover, focus,
 * touch or an open stack pauses them all, and they start again after (UX-04, WCAG 2.2.1). Screen
 * readers hear each new toast once, not the whole stack again. With reduced motion the stack is
 * always open and nothing slides.
 */
export function ToastStack({
  toasts,
  onDismiss,
  assertive = false,
  duration = TOAST_DURATION_MS,
}: ToastStackProps) {
  const regionRef = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState(false);
  const pause = useCallback(() => setHeld(true), []);
  const resume = useCallback(() => {
    if (!regionRef.current?.contains(document.activeElement)) setHeld(false);
  }, []);
  const reducedMotion = useReducedMotion() ?? false;
  const newestFirst = toasts.slice(-MAX_TOASTS).reverse();
  const { opened, stackProps, ignoreNextTap } = useStackOpening(
    newestFirst.length,
  );
  const expanded = reducedMotion || opened;
  const { heights: measured, measure } = useElementHeights<ToastData["id"]>();
  const heights = newestFirst.map((toast) => measured.get(toast.id) ?? 0);

  return (
    <div
      ref={regionRef}
      className="toast toast-bottom toast-center md:[--toast-x:0px] md:[inset-inline:1rem_auto] items-center md:items-start bottom-[calc(1.75rem+env(safe-area-inset-bottom,0px))] md:bottom-4 pointer-events-none z-[110] w-full max-w-[600px] whitespace-normal px-gutter"
      role={assertive ? "alert" : "status"}
      aria-live={assertive ? "assertive" : "polite"}
      aria-atomic="false"
    >
      {/* Takes the pointer itself, gaps included: moving between open toasts never closes the stack */}
      <motion.div
        className="pointer-events-auto relative w-full md:w-[380px]"
        data-expanded={expanded}
        initial={false}
        animate={{ height: stackHeight(heights, expanded) }}
        transition={reducedMotion ? { duration: 0 } : SPRING}
        {...stackProps}
      >
        <AnimatePresence initial={false}>
          {newestFirst.map((toast, index) => (
            <ToastAlert
              key={toast.id}
              toast={toast}
              duration={duration}
              onDismiss={onDismiss}
              paused={held || opened}
              pause={pause}
              resume={resume}
              slot={stackSlot(index, heights, expanded)}
              measureRef={measure(toast.id)}
              reducedMotion={reducedMotion}
              onSwiped={ignoreNextTap}
            />
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

/**
 * When the stack is open: while a mouse is over it or focus is in it, or after a tap on a phone until
 * the next tap. A tap on Undo, Retry or Close is that button's, not the stack's. One toast is never
 * "open", so the next toasts arrive stacked.
 */
function useStackOpening(count: number) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  const [lastCount, setLastCount] = useState(count);
  const lastPointer = useRef<string>("mouse");
  const swiped = useRef(false);
  const ignoreNextTap = useCallback(() => {
    swiped.current = true;
  }, []);

  // Down to one toast, a tap-opened stack closes, so the next toasts arrive stacked
  if (count !== lastCount) {
    setLastCount(count);
    if (count <= 1) setTapped(false);
  }

  const stackProps = {
    onPointerDown: (e: React.PointerEvent) => {
      lastPointer.current = e.pointerType;
    },
    // A finger "enters" on touch too; only a mouse or pen hovers
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") setHovered(true);
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") setHovered(false);
    },
    onFocus: () => setFocused(true),
    onBlur: (e: React.FocusEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null))
        setFocused(false);
    },
    onClick: (e: React.MouseEvent) => {
      // The click that ends a swipe isn't a tap
      if (swiped.current) {
        swiped.current = false;
        return;
      }
      if (lastPointer.current === "mouse") return;
      if ((e.target as Element).closest?.("button")) return;
      setTapped((open) => !open);
    },
  };

  return {
    opened: count > 1 && (hovered || focused || tapped),
    stackProps,
    ignoreNextTap,
  };
}

/** One toast at a time: the stack with a single toast, for screens that keep their own. */
export function Toast({ toast, ...rest }: ToastProps) {
  return <ToastStack toasts={toast ? [toast] : []} {...rest} />;
}
