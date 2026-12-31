// __tests__/hooks/usePlanSensors.test.ts

import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { MouseSensor, TouchSensor } from "@dnd-kit/core";
import { followPointer, isUnplannedTaskDrag, planCollision, usePlanSensors } from "@/hooks/useDashboardDnd";

describe("usePlanSensors", () => {
  it("dotyk wymaga przytrzymania, mysz progu odległości", () => {
    const { result } = renderHook(() => usePlanSensors());
    const sensors = result.current;

    const mouse = sensors.find((s) => s.sensor === MouseSensor);
    const touch = sensors.find((s) => s.sensor === TouchSensor);

    expect(mouse?.options).toEqual({ activationConstraint: { distance: 8 } });
    expect(touch?.options).toEqual({ activationConstraint: { delay: 350, tolerance: 8 } });
  });

  it("bez PointerSensor – nie przechwytuje gestu przewijania", () => {
    const { result } = renderHook(() => usePlanSensors());
    expect(result.current.map((s) => s.sensor.name)).toEqual(["KeyboardSensor", "MouseSensor", "TouchSensor"]);
  });
});

describe("podniesiona karta i cel upuszczenia", () => {
  const rect = (top: number, height: number) => ({
    top,
    bottom: top + height,
    left: 0,
    right: 300,
    width: 300,
    height,
  });
  const containers = ["slot-08:00", "slot-09:00"].map((id) => ({ id, rect: { current: null } }));
  const droppableRects = new Map([
    ["slot-08:00", rect(0, 64)],
    ["slot-09:00", rect(64, 64)],
  ]);
  const collide = (pointerCoordinates: { x: number; y: number } | null) =>
    planCollision({
      active: {},
      // Wysoka karta z listy zadań: obrys nachodzi głównie na 09:00.
      collisionRect: rect(20, 235),
      droppableRects,
      droppableContainers: containers,
      pointerCoordinates,
    } as never)[0]?.id;

  it("liczy się godzina pod palcem, a bez wskaźnika (klawiatura) – obrys karty", () => {
    expect(collide({ x: 50, y: 30 })).toBe("slot-08:00");
    expect(collide(null)).toBe("slot-09:00");
  });

  it("karta stoi nad palcem, niezależnie od położenia elementu źródłowego", () => {
    const activatorEvent = { touches: [{ clientX: 100, clientY: 400 }], changedTouches: [] };
    const moved = followPointer({
      activatorEvent,
      overlayNodeRect: { height: 50 },
      transform: { x: 5, y: 20, scaleX: 1, scaleY: 1 },
    } as never);
    expect(moved.y).toBe(400 + 20 - 50 - 16);
  });

  it("rozpoznaje zadanie bez godziny z listy i z listy nad planem", () => {
    expect(isUnplannedTaskDrag("task-7")).toBe(true);
    expect(isUnplannedTaskDrag("unplanned-task-7")).toBe(true);
    expect(isUnplannedTaskDrag("plan-task-7")).toBe(false);
    expect(isUnplannedTaskDrag("plan-schema-schema-1")).toBe(false);
  });
});
