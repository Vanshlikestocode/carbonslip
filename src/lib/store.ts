import { useSyncExternalStore } from "react";
import type { Plant } from "./engine";
import { DEMO, parsePlant } from "./plant";

const KEY = "carbonslip.v1";
let plant: Plant | null = null;
let saved = true;
const listeners = new Set<() => void>();

function read(): Plant {
  if (plant) return plant;
  try {
    plant = parsePlant(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch { /* private mode or a broken save: start from the demo */ }
  return (plant ??= DEMO);
}

export function setPlant(next: Plant) {
  plant = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    saved = true;
  } catch {
    saved = false;
  }
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const usePlant = () => useSyncExternalStore(subscribe, read, () => DEMO);
export const useSaved = () => useSyncExternalStore(subscribe, () => saved, () => true);
