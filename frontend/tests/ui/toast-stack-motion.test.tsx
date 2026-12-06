import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastStack, type ToastData } from "../../src/ui";
import {
  STACK_FRONT_LAYER,
  STACK_GAP_PX,
  STACK_PEEK_PX,
  STACK_SCALE_STEP,
  stackHeight,
  stackSlot,
} from "../../src/ui/components/toastStackLayout";
import { SWIPE_PROGRESS_PX } from "../../src/ui/components/useStackGestures";

const toast = (id: number): ToastData => ({
  id,
  message: `Completed “Task ${id}”`,
  actionLabel: "Undo",
  onAction: vi.fn(),
});

const stack = () => screen.getByRole("status").firstElementChild as HTMLElement;

describe("UX-04: the toast stack", () => {
  const heights = [60, 80, 60]; // newest first

  it("collapsed, older toasts sit behind the newest, smaller, showing their top edge", () => {
    expect(stackSlot(0, heights, false)).toEqual({
      y: 0,
      scale: 1,
      height: 60,
      contentOpacity: 1,
      zIndex: STACK_FRONT_LAYER,
    });
    expect(stackSlot(2, heights, false)).toEqual({
      y: -2 * STACK_PEEK_PX,
      scale: 1 - 2 * STACK_SCALE_STEP,
      height: 60, // the front toast's height, so only the edge shows
      contentOpacity: 0,
      zIndex: STACK_FRONT_LAYER - 2,
    });
    expect(stackHeight(heights, false)).toBe(60 + 2 * STACK_PEEK_PX);
  });

  it("open, they form a list with a gap, each at its own height", () => {
    expect(stackSlot(1, heights, true)).toEqual({
      y: -(60 + STACK_GAP_PX),
      scale: 1,
      height: 80,
      contentOpacity: 1,
      zIndex: STACK_FRONT_LAYER - 1,
    });
    expect(stackSlot(2, heights, true).y).toBe(-(60 + 80 + 2 * STACK_GAP_PX));
    expect(stackHeight(heights, true)).toBe(200 + 2 * STACK_GAP_PX);
    expect(stackHeight([], true)).toBe(0);
  });

  it("opens while a mouse is over it and closes when it leaves", () => {
    render(<ToastStack toasts={[toast(1), toast(2)]} onDismiss={() => {}} />);
    expect(stack().dataset.expanded).toBe("false");
    // React derives pointer enter and leave from over and out
    fireEvent.pointerOver(stack());
    expect(stack().dataset.expanded).toBe("true");
    fireEvent.pointerOut(stack());
    expect(stack().dataset.expanded).toBe("false");
  });

  it("on a phone a tap opens it and another closes it; a tap on Undo is Undo's", () => {
    const onDismiss = vi.fn();
    render(<ToastStack toasts={[toast(1), toast(2)]} onDismiss={onDismiss} />);
    const tap = (el: Element) => {
      fireEvent.pointerDown(el, { pointerType: "touch" });
      fireEvent.click(el);
    };
    tap(screen.getByText("Completed “Task 2”"));
    expect(stack().dataset.expanded).toBe("true");
    tap(screen.getAllByRole("button", { name: "Undo" })[0]!);
    expect(stack().dataset.expanded).toBe("true");
    expect(onDismiss).toHaveBeenCalledWith(2);
    tap(screen.getByText("Completed “Task 1”"));
    expect(stack().dataset.expanded).toBe("false");
  });

  it("a single toast never opens, so the next ones arrive stacked", () => {
    render(<ToastStack toasts={[toast(1)]} onDismiss={() => {}} />);
    fireEvent.pointerOver(stack());
    expect(stack().dataset.expanded).toBe("false");
  });

  it("stays open while the mouse crosses the gap between two open toasts", () => {
    render(<ToastStack toasts={[toast(1), toast(2)]} onDismiss={() => {}} />);
    // The stack itself takes the pointer, so its gaps belong to it
    expect(stack().className).toContain("pointer-events-auto");
  });
});

describe("UX-04: time left and swipe", () => {
  afterEach(() => vi.useRealTimers());

  const alertOf = (n: number) =>
    screen.getByText(`Completed “Task ${n}”`).closest(".alert")!;

  it("a pause keeps the time left, so the toast closes when the countdown runs out", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<ToastStack toasts={[toast(1)]} onDismiss={onDismiss} />);
    act(() => vi.advanceTimersByTime(3000));
    fireEvent.mouseEnter(alertOf(1));
    act(() => vi.advanceTimersByTime(10_000));
    fireEvent.mouseLeave(alertOf(1));
    act(() => vi.advanceTimersByTime(1999));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledWith(1);
  });

  it("shows a countdown bar that stops while the toast is paused", () => {
    render(<ToastStack toasts={[toast(1)]} onDismiss={() => {}} />);
    const bar = screen.getByTestId("toast-countdown");
    expect(bar.style.animation).toContain("toast-countdown 5000ms linear");
    expect(bar.style.animationPlayState).toBe("running");
    fireEvent.mouseEnter(alertOf(1));
    expect(bar.style.animationPlayState).toBe("paused");
  });

  it("on a phone a swipe past 70 px closes the toast; a short one springs back", async () => {
    const onDismiss = vi.fn();
    render(<ToastStack toasts={[toast(1), toast(2)]} onDismiss={onDismiss} />);
    // A phone sends pointer and touch events for the same finger; jsdom gives pointers no position
    const swipe = (el: Element, to: number) => {
      fireEvent.pointerDown(el, { pointerType: "touch" });
      fireEvent.touchStart(el, { touches: [{ clientX: 100 }] });
      fireEvent.touchMove(el, { touches: [{ clientX: to }] });
      fireEvent.touchEnd(el);
      fireEvent.pointerUp(el, { pointerType: "touch" });
      fireEvent.click(el);
    };
    swipe(alertOf(2), 140);
    // A short swipe neither closes it nor counts as a tap on the stack
    expect(stack().dataset.expanded).toBe("false");
    await new Promise((r) => setTimeout(r, 300));
    expect(onDismiss).not.toHaveBeenCalled();
    swipe(alertOf(2), 220);
    await waitFor(() => expect(onDismiss).toHaveBeenCalledWith(2));
    expect(stack().dataset.expanded).toBe("false");
  });

  // A finger on a phone: pointer and touch events for the same touch
  const finger = (el: Element) => {
    fireEvent.pointerDown(el, { pointerType: "touch" });
    fireEvent.touchStart(el, { touches: [{ clientX: 100, clientY: 100 }] });
    return {
      to: (x: number, y: number) =>
        fireEvent.touchMove(el, { touches: [{ clientX: x, clientY: y }] }),
      lift: () => {
        fireEvent.touchEnd(el);
        fireEvent.pointerUp(el, { pointerType: "touch" });
        fireEvent.click(el);
      },
    };
  };
  const textShown = (n: number) =>
    (alertOf(n).parentElement as HTMLElement).style.opacity;

  it("while the front toast is swiped, the next one moves to the front in step with the swipe", async () => {
    render(<ToastStack toasts={[toast(1), toast(2)]} onDismiss={() => {}} />);
    expect(textShown(1)).toBe("0");
    const touch = finger(alertOf(2));
    // 60 px of 180: a third of the way, text a third shown
    touch.to(160, 102);
    // Motion writes styles on the next frame
    await waitFor(() => expect(Number(textShown(1))).toBeCloseTo(1 / 3, 2));
    // Nearly gone: all the way
    touch.to(100 + SWIPE_PROGRESS_PX, 102);
    await waitFor(() => expect(textShown(1)).toBe("1"));
    // Back to a short swipe on release: everything goes back
    touch.to(150, 102);
    touch.lift();
    await waitFor(() => expect(textShown(1)).toBe("0"));
  });

  it("on a phone a pull down past 60 px closes every toast; a short one, or a push up, closes none", async () => {
    const onDismiss = vi.fn();
    render(
      <ToastStack
        toasts={[toast(1), toast(2), toast(3)]}
        onDismiss={onDismiss}
      />,
    );
    let touch = finger(alertOf(3));
    touch.to(102, 140);
    touch.lift();
    touch = finger(alertOf(3));
    touch.to(102, 40);
    touch.lift();
    await new Promise((r) => setTimeout(r, 300));
    expect(onDismiss).not.toHaveBeenCalled();
    // Neither counts as a tap that opens the stack
    expect(stack().dataset.expanded).toBe("false");

    touch = finger(alertOf(3));
    touch.to(104, 200);
    touch.lift();
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(3));
    expect(onDismiss.mock.calls.map(([id]) => id).sort()).toEqual([1, 2, 3]);
  });
});
