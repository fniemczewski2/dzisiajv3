// lib/queuedTask.ts
//
// Zadanie dodane bez sieci: ma tymczasowe id i czeka w kolejce offline, więc nie da się jeszcze nic do niego dowiązać.

export const TEMP_ID_PREFIX = "temp-";

export const isQueuedTask = (task: { id: string | number }): boolean => String(task.id).startsWith(TEMP_ID_PREFIX);
