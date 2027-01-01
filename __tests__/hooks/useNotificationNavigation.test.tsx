// __tests__/hooks/useNotificationNavigation.test.tsx

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useNotificationNavigation } from "@/hooks/useNotificationNavigation";

const push = vi.fn();
vi.mock("next/router", () => ({ useRouter: () => ({ push }) }));

const worker = new EventTarget();
const port = { postMessage: vi.fn() };

function send(data: unknown) {
  worker.dispatchEvent(Object.assign(new Event("message"), { data, ports: [port] }));
}

describe("useNotificationNavigation", () => {
  beforeEach(() => {
    push.mockClear();
    port.postMessage.mockClear();
    Object.defineProperty(navigator, "serviceWorker", { value: worker, configurable: true });
  });

  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker;
  });

  it("przechodzi pod adres z powiadomienia i potwierdza odbiór", () => {
    renderHook(() => useNotificationNavigation());
    send({ type: "NOTIFICATION_OPEN", url: "/tasks?focus=1" });
    expect(push).toHaveBeenCalledWith("/tasks?focus=1");
    expect(port.postMessage).toHaveBeenCalledWith("ok");
  });

  it("odrzuca adres spoza aplikacji", () => {
    renderHook(() => useNotificationNavigation());
    send({ type: "NOTIFICATION_OPEN", url: "//example.com" });
    send({ type: "NOTIFICATION_OPEN", url: "https://example.com" });
    expect(push).not.toHaveBeenCalled();
  });
});
