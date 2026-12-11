/**
 * FICSIT Sandbox — Main Orchestrator Component
 *
 * Manages global sandbox state via undo/redo history reducer.
 * All child components receive state + dispatch + notifications via context.
 */

import React, {
  useReducer,
  useEffect,
  useMemo,
  useState,
  useCallback,
  createContext,
  useContext,
} from 'react';
import { SandboxCanvas } from './SandboxCanvas';
import { SandboxSidebar } from './SandboxSidebar';
import { MachineInspector } from './MachineInspector';
import { BeltInspector } from './BeltInspector';
import { PowerInspector } from './PowerInspector';
import { ArrayInspector } from './ArrayInspector';
import { SandboxToolbar } from './SandboxToolbar';
import { SandboxStatusBar } from './SandboxStatusBar';
import {
  sandboxHistoryReducer,
  createInitialHistoryState,
  DEFAULT_STATE,
  loadFromLocalStorage,
  saveToLocalStorage,
} from '../../engine/sandbox/serializer';
import { computeFactoryStats } from '../../engine/sandbox/simulation';
import type { SandboxState, SandboxAction, FactoryStats } from '../../engine/sandbox/types';
import { SandboxErrorBoundary } from './SandboxErrorBoundary';

export type SandboxToastTone = 'info' | 'success' | 'warning' | 'error';

interface SandboxToast {
  id: number;
  message: string;
  tone: SandboxToastTone;
}

// ─── Context ──────────────────────────────────────────────────────────────────

interface SandboxContextValue {
  state: SandboxState;
  dispatch: React.Dispatch<SandboxAction>;
  stats: FactoryStats;
  canUndo: boolean;
  canRedo: boolean;
  notify: (message: string, tone?: SandboxToastTone) => void;
}

const SandboxContext = createContext<SandboxContextValue | null>(null);

export function useSandbox(): SandboxContextValue {
  const ctx = useContext(SandboxContext);
  if (!ctx) throw new Error('useSandbox must be used inside SandboxTab');
  return ctx;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function SandboxTab() {
  const [history, dispatch] = useReducer(
    sandboxHistoryReducer,
    undefined,
    () => createInitialHistoryState(loadFromLocalStorage() ?? DEFAULT_STATE)
  );
  const state = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const [toasts, setToasts] = useState<SandboxToast[]>([]);

  const notify = useCallback((message: string, tone: SandboxToastTone = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  // Persist layout & active belt tier to localStorage
  useEffect(() => {
    saveToLocalStorage(state);
  }, [state.machines, state.belts, state.powerLines, state.activeBeltTier]);

  // Derive factory stats (memoised — only recomputes when layout changes)
  const stats = useMemo(
    () => computeFactoryStats(state),
    [state.machines, state.belts, state.powerLines]
  );

  const contextValue = useMemo(
    () => ({ state, dispatch, stats, canUndo, canRedo, notify }),
    [state, dispatch, stats, canUndo, canRedo, notify]
  );

  const selectedMachine = useMemo(
    () => state.machines.find((m) => m.instanceId === state.selectedMachineId) ?? null,
    [state.machines, state.selectedMachineId]
  );

  const selectedBelt = useMemo(
    () => state.belts.find((b) => b.beltId === state.selectedBeltId) ?? null,
    [state.belts, state.selectedBeltId]
  );

  const selectedPowerLine = useMemo(
    () => state.powerLines?.find((pl) => pl.lineId === state.selectedPowerLineId) ?? null,
    [state.powerLines, state.selectedPowerLineId]
  );

  const isMultiSelect = state.selectedMachineIds.length > 1;

  const inspectorOpen =
    isMultiSelect ||
    selectedMachine !== null ||
    selectedBelt !== null ||
    selectedPowerLine !== null;

  return (
    <SandboxContext.Provider value={contextValue}>
      <SandboxErrorBoundary>
        <div className="sandbox-root relative">
          {/* Non-blocking FICSIT Toast Stack */}
          {toasts.length > 0 && (
            <div className="sandbox-toast-stack" role="status" aria-live="polite">
              {toasts.map((toast) => (
                <div key={toast.id} className={`sandbox-toast sandbox-toast--${toast.tone}`}>
                  <span>{toast.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* Left — Machine Browser */}
          <SandboxSidebar selectedMachineIds={state.selectedMachineIds} />

          {/* Centre — Canvas + Toolbar */}
          <div className="sandbox-center">
            <SandboxToolbar />
            <div className="sandbox-canvas-area">
              <SandboxCanvas />
            </div>
            <SandboxStatusBar stats={stats} />
          </div>

          {/* Right — Inspector (multi-machine OR machine OR belt OR power line) */}
          <div className={`sandbox-inspector-panel ${inspectorOpen ? 'is-open' : ''}`}>
            {isMultiSelect && (
              <ArrayInspector
                selectedIds={state.selectedMachineIds}
                machines={state.machines}
                dispatch={dispatch}
              />
            )}
            {!isMultiSelect && selectedMachine && (
              <MachineInspector machine={selectedMachine} dispatch={dispatch} stats={stats} />
            )}
            {!isMultiSelect && selectedBelt && (
              <BeltInspector
                belt={selectedBelt}
                machines={state.machines}
                stats={stats}
                dispatch={dispatch}
              />
            )}
            {!isMultiSelect && selectedPowerLine && (
              <PowerInspector
                line={selectedPowerLine}
                state={state}
                stats={stats}
                dispatch={dispatch}
              />
            )}
          </div>
        </div>
      </SandboxErrorBoundary>
    </SandboxContext.Provider>
  );
}
