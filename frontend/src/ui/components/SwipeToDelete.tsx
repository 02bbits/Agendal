import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { t } from "../copy";
import { cx } from "./cx";
import { TrashIcon } from "./icons";

const SWIPE_SLOP_PX = 8;
const DEFAULT_ACTION_WIDTH = 84;
const SNAP_OPEN_THRESHOLD_PX = 36;
const FULL_SWIPE_THRESHOLD_PX = 115;

export interface SwipeToDeleteProps {
  /** Called when the user confirms deletion (taps the revealed Delete button or full-swipes). */
  onDelete: () => void;
  /** Accessible label for the delete button. Defaults to "Remove". */
  deleteLabel?: string;
  /** Disable swipe-to-delete (e.g. when the item is read-only). */
  disabled?: boolean;
  /** Width in px of the revealed delete action zone. Defaults to 84. */
  actionWidth?: number;
  /** Optional class name for the outer container. */
  className?: string;
  children: ReactNode;
}

/**
 * Reusable mobile touch/pen swipe-left-to-delete wrapper (no hover peek on desktop).
 * A light swipe left snaps open and pins the Delete action button; tapping it
 * or swiping further past the full-swipe threshold triggers `onDelete`.
 */
export function SwipeToDelete({
  onDelete,
  deleteLabel = t("common.delete"),
  disabled = false,
  actionWidth = DEFAULT_ACTION_WIDTH,
  className,
  children,
}: SwipeToDeleteProps): ReactElement {
  const [offset, setOffset] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<{ x: number; y: number; baseOffset: number } | null>(
    null,
  );
  const axisRef = useRef<"pending" | "horizontal" | "vertical">("pending");
  const offsetRef = useRef(0);
  const usingTouchRef = useRef(false);

  // Close when tapping outside the open card
  useEffect(() => {
    if (!isOpen) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setOffset(0);
        offsetRef.current = 0;
      }
    };
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [isOpen]);

  const snapClosed = () => {
    startRef.current = null;
    axisRef.current = "pending";
    setIsDragging(false);
    setIsOpen(false);
    offsetRef.current = 0;
    setOffset(0);
  };

  const snapOpen = () => {
    startRef.current = null;
    axisRef.current = "pending";
    setIsDragging(false);
    setIsOpen(true);
    offsetRef.current = -actionWidth;
    setOffset(-actionWidth);
  };

  const beginGesture = (x: number, y: number, target: EventTarget | null) => {
    const el = target as HTMLElement | null;
    if (el?.closest("input, textarea, select, [data-no-swipe]")) {
      return false;
    }
    const baseOffset = isOpen ? -actionWidth : 0;
    startRef.current = { x, y, baseOffset };
    axisRef.current = "pending";
    offsetRef.current = baseOffset;
    return true;
  };

  const updateGesture = (x: number, y: number) => {
    const start = startRef.current;
    if (!start || axisRef.current === "vertical") return false;

    const dx = x - start.x;
    const dy = y - start.y;

    if (axisRef.current === "pending") {
      if (Math.abs(dy) > SWIPE_SLOP_PX && Math.abs(dy) >= Math.abs(dx)) {
        axisRef.current = "vertical";
        return false;
      }
      if (Math.abs(dx) > SWIPE_SLOP_PX && Math.abs(dx) > Math.abs(dy)) {
        axisRef.current = "horizontal";
        setIsDragging(true);
      } else {
        return false;
      }
    }

    const raw = start.baseOffset + dx;
    // Clamp right movement to 0; apply gentle rubber-band past -actionWidth
    let nextOffset: number;
    if (raw >= 0) {
      nextOffset = 0;
    } else if (raw < -actionWidth) {
      nextOffset = -actionWidth + (raw + actionWidth) * 0.35;
    } else {
      nextOffset = raw;
    }

    offsetRef.current = nextOffset;
    setOffset(nextOffset);
    return true;
  };

  const endGesture = () => {
    if (!startRef.current) return false;
    const wasHorizontal = axisRef.current === "horizontal";
    const finalOffset = offsetRef.current;

    if (!wasHorizontal) {
      startRef.current = null;
      axisRef.current = "pending";
      // Tapping an open card closes it
      if (isOpen) {
        snapClosed();
      }
      return false;
    }

    if (finalOffset <= -FULL_SWIPE_THRESHOLD_PX) {
      snapClosed();
      onDelete();
      return true;
    }

    if (finalOffset <= -SNAP_OPEN_THRESHOLD_PX) {
      snapOpen();
    } else {
      snapClosed();
    }
    return true;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled || e.touches.length !== 1) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest("[data-swipe-action]")) return;
    usingTouchRef.current = true;
    const touch = e.touches[0]!;
    beginGesture(touch.clientX ?? 0, touch.clientY ?? 0, e.target);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!usingTouchRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0]!;
    updateGesture(touch.clientX ?? 0, touch.clientY ?? 0);
  };

  const handleTouchEnd = () => {
    if (!usingTouchRef.current) return;
    usingTouchRef.current = false;
    endGesture();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || usingTouchRef.current || e.pointerType === "mouse") return;
    if (e.button !== undefined && e.button !== 0) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest("[data-swipe-action]")) return;
    beginGesture(e.clientX ?? 0, e.clientY ?? 0, e.target);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (usingTouchRef.current) return;
    const becameHorizontal = updateGesture(e.clientX ?? 0, e.clientY ?? 0);
    if (becameHorizontal && axisRef.current === "horizontal") {
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignored in test environments
      }
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (usingTouchRef.current) return;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignored if capture already lost
    }
    endGesture();
  };

  const showAction = isOpen || offset < 0;

  return (
    <div
      ref={containerRef}
      className={cx(
        "relative overflow-hidden rounded-box touch-pan-y select-none",
        className,
      )}
    >
      {/* Revealed Delete Action (mounted only while swiping/open so no red sliver peeks at rest) */}
      {showAction && (
        <div
          data-swipe-action="true"
          className="absolute inset-y-0 right-0 flex items-center justify-end bg-error"
          style={{ width: Math.max(actionWidth, Math.ceil(Math.abs(offset))) }}
        >
          <button
            type="button"
            aria-label={deleteLabel}
            onClick={() => {
              snapClosed();
              onDelete();
            }}
            style={{ width: actionWidth }}
            className="flex h-full shrink-0 cursor-pointer flex-col items-center justify-center gap-1 text-white active:bg-black/15 transition-colors"
          >
            <TrashIcon size={17} />
            <span className="text-caption font-medium leading-none">
              {deleteLabel}
            </span>
          </button>
        </div>
      )}

      {/* Foreground surface */}
      <div
        className="relative z-10 rounded-box bg-surface"
        style={{
          transform: offset !== 0 ? `translateX(${offset}px)` : undefined,
          transition: isDragging
            ? "none"
            : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {children}
      </div>
    </div>
  );
}
