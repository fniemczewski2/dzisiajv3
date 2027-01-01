// __tests__/hooks/useFocusTarget.test.tsx

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act } from "@testing-library/react";
import { focusElementId, useFocusTarget } from "@/hooks/useFocusTarget";
import { FOCUS_WAIT_MS } from "@/config/timing";

const info = vi.fn();
const replace = vi.fn();

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { focus: "abc" }, pathname: "/bills/recurring", replace }),
}));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => ({ toast: { info } }) }));

function Probe() {
  useFocusTarget(true);
  return null;
}

describe("useFocusTarget", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    info.mockClear();
    replace.mockClear();
    document.body.innerHTML = "";
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("czeka na wpis, który pojawia się po dociągnięciu listy", () => {
    render(<Probe />);
    expect(info).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(info).not.toHaveBeenCalled();

    const el = document.createElement("div");
    el.id = focusElementId("abc");
    document.body.append(el);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(info).not.toHaveBeenCalled();
    expect(el.classList.contains("focus-highlight")).toBe(true);
  });

  it("komunikat dopiero po upływie okna oczekiwania", () => {
    render(<Probe />);
    act(() => {
      vi.advanceTimersByTime(FOCUS_WAIT_MS + 500);
    });
    expect(info).toHaveBeenCalledTimes(1);
  });

  it("usuwa parametr dopiero po znalezieniu wpisu, także wystąpienia serii", () => {
    render(<Probe />);
    expect(replace).not.toHaveBeenCalled();

    const el = document.createElement("div");
    el.id = focusElementId("abc_2027-01-05");
    document.body.append(el);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(el.classList.contains("focus-highlight")).toBe(true);
    expect(replace).toHaveBeenCalled();
  });
});
