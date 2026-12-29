// __tests__/hooks/useKeepFieldVisible.test.ts

import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isOutOfView, useKeepFieldVisible } from "@/hooks/useKeepFieldVisible";

function typeInto(top: number) {
  const field = document.createElement("input");
  field.scrollIntoView = vi.fn();
  field.getBoundingClientRect = () => ({ top, bottom: top + 40 }) as DOMRect;
  document.body.append(field);
  field.focus();
  field.dispatchEvent(new Event("input", { bubbles: true }));
  vi.advanceTimersByTime(300);
  return field;
}

describe("useKeepFieldVisible", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("rozpoznaje pole poza widocznym obszarem", () => {
    expect(isOutOfView({ top: -100, bottom: -60 }, 0, 500)).toBe(true);
    expect(isOutOfView({ top: 600, bottom: 640 }, 0, 500)).toBe(true);
    expect(isOutOfView({ top: 200, bottom: 240 }, 0, 500)).toBe(false);
  });

  it("przywraca pole, które po wpisaniu zniknęło z ekranu", () => {
    vi.useFakeTimers();
    renderHook(() => useKeepFieldVisible());
    expect(typeInto(-200).scrollIntoView).toHaveBeenCalled();
  });

  it("nie przewija, gdy pole jest widoczne", () => {
    vi.useFakeTimers();
    renderHook(() => useKeepFieldVisible());
    expect(typeInto(100).scrollIntoView).not.toHaveBeenCalled();
  });
});
