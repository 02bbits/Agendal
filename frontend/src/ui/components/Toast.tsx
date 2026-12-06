import {
  useCallback,
  useEffect,
  useMemo,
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
import { useToastSwipe } from "./useToastSwipe";

/** One spring for every move in the stack, so toasts land together. */
const SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.9,
} as const;
/** A new toast rises from this far below its place. */
const ENTER_OFFSET_PX = 48;
/** A sideways swipe further than this closes the toast. */
const SWIPE_DISMISS_PX = 70;
/** Pulling the stack down further than this closes every toast. */
const SWIPE_ALL_PX = 60;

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
  gestures: StackGestures;
}

/** What a swipe on one toast does to the whole stack (UX-04). */
interface StackGestures {
  /** A toast is being swiped away: the next one moves to the front and shows its text */
  swipeStart: (id: ToastData["id"]) => void;
  /** The swipe fell short: the toast goes back to its place */
  swipeCancel: () => void;
  /** The finger pulls the whole stack down; past the threshold every toast closes */
  moveDown: (dy: number) => void;
  releaseDown: (dy: number) => void;
  /** The finger moved, so the tap that ends it isn't a tap on the stack */
  swiped: () => void;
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
  gestures,
}: ToastAlertProps) {
  // A sideways swipe moves the whole card (not its text inside the clipped card) and fades it out
  const dragX = useMotionValue(0);
  const dragFade = useTransform(dragX, (x) =>
    Math.max(0.2, 1 - Math.abs(x) / 200),
  );
  const swiping = useRef(false);

  useToastTimer(toast.id, duration, paused, onDismiss);

  const swipe = useToastSwipe({
    onStart: pause,
    onSideways: (dx) => {
      if (!swiping.current) {
        swiping.current = true;
        gestures.swipeStart(toast.id);
      }
      dragX.set(dx);
    },
    // Past 70 px the card flies off the way it was swiped, then closes; short of it, it springs back
    onSidewaysEnd: (dx) => {
      swiping.current = false;
      gestures.swiped();
      if (Math.abs(dx) > SWIPE_DISMISS_PX) {
        const away = Math.sign(dx) * window.innerWidth;
        void animate(dragX, away, { duration: 0.18, ease: "easeOut" }).then(
          () => onDismiss(toast.id),
        );
        return;
      }
      gestures.swipeCancel();
      void animate(dragX, 0, SPRING);
      resume();
    },
    onDown: gestures.moveDown,
    onDownEnd: (dy) => {
      gestures.swiped();
      gestures.releaseDown(dy);
      resume();
    },
    onRelease: (moved) => {
      if (moved) gestures.swiped();
      resume();
    },
  });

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
          className="alert flex min-h-11 w-full max-w-full touch-none select-none items-center gap-3 rounded-field border-0 bg-transparent py-2 pl-4 pr-4 text-callout text-neutral-content shadow-none md:w-[380px] md:pr-2"
          style={{ opacity: dragFade }}
          onMouseEnter={pause}
          onMouseLeave={resume}
          {...swipe}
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
  const heightOf = (toast: ToastData) => measured.get(toast.id) ?? 0;
  const { gestures, swipingId, stackY, stackFade } = useStackGestures(
    newestFirst,
    onDismiss,
    ignoreNextTap,
  );
  // The toast being swiped away leaves the stack's layout, so the next one takes the front at once
  const laidOut = newestFirst.filter((toast) => toast.id !== swipingId);
  const heights = laidOut.map(heightOf);
  const slotOf = (toast: ToastData): StackSlot =>
    toast.id === swipingId
      ? { ...stackSlot(0, [heightOf(toast)], false), zIndex: MAX_TOASTS + 1 }
      : stackSlot(laidOut.indexOf(toast), heights, expanded);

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
        style={{ y: stackY, opacity: stackFade }}
        initial={false}
        animate={{ height: stackHeight(heights, expanded) }}
        transition={reducedMotion ? { duration: 0 } : SPRING}
        {...stackProps}
      >
        <AnimatePresence initial={false}>
          {newestFirst.map((toast) => (
            <ToastAlert
              key={toast.id}
              toast={toast}
              duration={duration}
              onDismiss={onDismiss}
              paused={held || opened}
              pause={pause}
              resume={resume}
              slot={slotOf(toast)}
              measureRef={measure(toast.id)}
              reducedMotion={reducedMotion}
              gestures={gestures}
            />
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

/**
 * Swipes that change the whole stack on a phone: which toast is being swiped away, and the pull down
 * that closes them all. The stack follows the finger down and fades; past SWIPE_ALL_PX it drops
 * away and every toast closes, short of it it springs back.
 */
function useStackGestures(
  newestFirst: readonly ToastData[],
  onDismiss: (id: ToastData["id"]) => void,
  swiped: () => void,
) {
  const [swiping, setSwiping] = useState<ToastData["id"] | null>(null);
  const stackY = useMotionValue(0);
  const stackFade = useTransform(stackY, [0, 160], [1, 0.25]);
  const ids = useRef<ToastData["id"][]>([]);

  // The ids a pull down closes; once the toasts are gone the stack is back in place for the next ones
  useEffect(() => {
    ids.current = newestFirst.map((toast) => toast.id);
    if (newestFirst.length === 0) stackY.set(0);
  });

  const gestures = useMemo<StackGestures>(
    () => ({
      swipeStart: (id) => setSwiping(id),
      swipeCancel: () => setSwiping(null),
      moveDown: (dy) => stackY.set(dy),
      releaseDown: (dy) => {
        if (dy > SWIPE_ALL_PX) {
          void animate(stackY, dy + 160, {
            duration: 0.18,
            ease: "easeIn",
          }).then(() => ids.current.forEach((id) => onDismiss(id)));
          return;
        }
        void animate(stackY, 0, SPRING);
      },
      swiped,
    }),
    [stackY, onDismiss, swiped],
  );

  // A swiped toast that has closed is no longer "being swiped"
  const swipingId =
    swiping !== null && newestFirst.some((toast) => toast.id === swiping)
      ? swiping
      : null;
  return { gestures, swipingId, stackY, stackFade };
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
