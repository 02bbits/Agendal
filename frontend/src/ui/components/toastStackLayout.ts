/**
 * Where each toast of the stack sits (UX-04, #168). Collapsed, the newest is in front and the older
 * ones sit behind it, smaller, with only their top edge showing; expanded, they open into a list.
 * Index 0 is the newest. The stack is anchored at the bottom, so `y` is how far up a toast moves.
 */

/** How much of each older toast shows above the one in front of it. */
export const STACK_PEEK_PX = 14;
/** The gap between toasts once the stack is open. */
export const STACK_GAP_PX = 10;
/** How much smaller each toast behind is. */
export const STACK_SCALE_STEP = 0.05;
/**
 * The front toast's layer. Each place keeps its layer however many toasts there are, so when one
 * closes the others never drop to its layer and it never shows over the front one as it fades.
 */
export const STACK_FRONT_LAYER = 10;

export interface StackSlot {
  y: number;
  scale: number;
  /** Behind the front toast a toast takes its height, so only the edge shows; undefined is its own */
  height: number | undefined;
  /** The text of a toast behind is hidden until the stack opens */
  contentOpacity: number;
  zIndex: number;
}

/** `heights` are the toasts' own heights, newest first; 0 while one isn't measured yet. */
export function stackSlot(
  index: number,
  heights: readonly number[],
  expanded: boolean,
): StackSlot {
  const zIndex = STACK_FRONT_LAYER - index;
  const own = heights[index] || undefined;
  if (expanded) {
    const above = heights
      .slice(0, index)
      .reduce((sum, height) => sum + height + STACK_GAP_PX, 0);
    return { y: -above, scale: 1, height: own, contentOpacity: 1, zIndex };
  }
  return {
    y: index === 0 ? 0 : -index * STACK_PEEK_PX,
    scale: 1 - index * STACK_SCALE_STEP,
    height: index === 0 ? own : heights[0] || undefined,
    contentOpacity: index === 0 ? 1 : 0,
    zIndex,
  };
}

/** The height the stack takes on screen, so nothing under it is covered by empty space. */
export function stackHeight(
  heights: readonly number[],
  expanded: boolean,
): number {
  if (heights.length === 0) return 0;
  if (expanded)
    return (
      heights.reduce((sum, height) => sum + height, 0) +
      STACK_GAP_PX * (heights.length - 1)
    );
  return heights[0]! + STACK_PEEK_PX * (heights.length - 1);
}
