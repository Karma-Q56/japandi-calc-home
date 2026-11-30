import { useSyncExternalStore } from "react";
import { demoRepo } from "./repo";
import type { DemoState } from "./types";
import { createSeed } from "./seed";

let seedSnapshot: DemoState | null = null;

function getSeedSnapshot(): DemoState {
  if (!seedSnapshot) seedSnapshot = createSeed();
  return seedSnapshot;
}

/**
 * Hydration-safe demo state. Server snapshot and first client render
 * use a fixed seed snapshot, then switch to stored state after mount.
 */
export function useDemoState(): DemoState {
  return useSyncExternalStore(
    demoRepo.subscribe,
    () => demoRepo.read(),
    () => getSeedSnapshot(),
  );
}

const noop = () => () => {};

/**
 * False on the server and during the first client render, true once the stored demo data is in use.
 * Editors that copy demo data into a draft use it as a key, so the draft starts from the stored data
 * and not from the starting sample (which would undo earlier published changes on the next publish).
 */
export function useDemoReady(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
