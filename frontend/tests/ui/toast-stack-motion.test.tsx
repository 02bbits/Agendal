import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastStack, type ToastData } from "../../src/ui";
import {
  STACK_GAP_PX,
  STACK_PEEK_PX,
  STACK_SCALE_STEP,
  stackHeight,
  stackSlot,
} from "../../src/ui/components/toastStackLayout";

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
      zIndex: 3,
    });
    expect(stackSlot(2, heights, false)).toEqual({
      y: -2 * STACK_PEEK_PX,
      scale: 1 - 2 * STACK_SCALE_STEP,
      height: 60, // the front toast's height, so only the edge shows
      contentOpacity: 0,
      zIndex: 1,
    });
    expect(stackHeight(heights, false)).toBe(60 + 2 * STACK_PEEK_PX);
  });

  it("open, they form a list with a gap, each at its own height", () => {
    expect(stackSlot(1, heights, true)).toEqual({
      y: -(60 + STACK_GAP_PX),
      scale: 1,
      height: 80,
      contentOpacity: 1,
      zIndex: 2,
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
});
