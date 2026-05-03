import { create } from "zustand";

interface TestRunState {
  running: boolean;
  passed: number;
  failed: number;
  startRun: () => void;
  recordResult: (status: "PASS" | "FAIL") => void;
  finishRun: () => void;
}

export const useTestStore = create<TestRunState>((set) => ({
  running: false,
  passed: 0,
  failed: 0,

  startRun: () => set({ running: true, passed: 0, failed: 0 }),

  recordResult: (status) =>
    set((state) =>
      status === "PASS"
        ? { passed: state.passed + 1 }
        : { failed: state.failed + 1 }
    ),

  finishRun: () => set({ running: false }),
}));
