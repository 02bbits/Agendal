import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SwipeToDelete } from "../../src/ui/components/SwipeToDelete";

describe("SwipeToDelete", () => {
  it("snaps open on a light left swipe and calls onDelete when Delete is tapped", () => {
    const onDelete = vi.fn();
    render(
      <SwipeToDelete onDelete={onDelete}>
        <div>Reminder card</div>
      </SwipeToDelete>,
    );

    const surface = screen.getByText("Reminder card").parentElement!;

    fireEvent.touchStart(surface, {
      touches: [{ clientX: 200, clientY: 100 }],
    });
    fireEvent.touchMove(surface, { touches: [{ clientX: 155, clientY: 102 }] });
    fireEvent.touchEnd(surface);

    // Light swipe pins the Delete button open without deleting yet
    expect(onDelete).not.toHaveBeenCalled();
    const deleteBtn = screen.getByRole("button", { name: "Delete" });
    fireEvent.click(deleteBtn);

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("calls onDelete immediately on a full swipe past threshold", () => {
    const onDelete = vi.fn();
    render(
      <SwipeToDelete onDelete={onDelete}>
        <div>Reminder card</div>
      </SwipeToDelete>,
    );

    const surface = screen.getByText("Reminder card").parentElement!;

    fireEvent.touchStart(surface, {
      touches: [{ clientX: 240, clientY: 100 }],
    });
    fireEvent.touchMove(surface, { touches: [{ clientX: 60, clientY: 100 }] });
    fireEvent.touchEnd(surface);

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("closes without showing Delete when swipe distance is below snap threshold", () => {
    const onDelete = vi.fn();
    render(
      <SwipeToDelete onDelete={onDelete}>
        <div>Reminder card</div>
      </SwipeToDelete>,
    );

    const surface = screen.getByText("Reminder card").parentElement!;

    fireEvent.touchStart(surface, {
      touches: [{ clientX: 200, clientY: 100 }],
    });
    fireEvent.touchMove(surface, { touches: [{ clientX: 180, clientY: 100 }] });
    fireEvent.touchEnd(surface);

    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("ignores mouse pointer drags and does not reveal Delete on hover/mouse", () => {
    const onDelete = vi.fn();
    render(
      <SwipeToDelete onDelete={onDelete}>
        <div>Reminder card</div>
      </SwipeToDelete>,
    );

    const surface = screen.getByText("Reminder card").parentElement!;

    fireEvent.pointerDown(surface, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 200,
      clientY: 100,
    });
    fireEvent.pointerMove(surface, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 80,
      clientY: 100,
    });
    fireEvent.pointerUp(surface, {
      pointerId: 1,
      pointerType: "mouse",
      clientX: 80,
      clientY: 100,
    });

    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("ignores vertical scroll gestures", () => {
    const onDelete = vi.fn();
    render(
      <SwipeToDelete onDelete={onDelete}>
        <div>Reminder card</div>
      </SwipeToDelete>,
    );

    const surface = screen.getByText("Reminder card").parentElement!;

    fireEvent.touchStart(surface, {
      touches: [{ clientX: 200, clientY: 100 }],
    });
    fireEvent.touchMove(surface, { touches: [{ clientX: 195, clientY: 140 }] });
    fireEvent.touchMove(surface, { touches: [{ clientX: 100, clientY: 150 }] });
    fireEvent.touchEnd(surface);

    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
  });
});
