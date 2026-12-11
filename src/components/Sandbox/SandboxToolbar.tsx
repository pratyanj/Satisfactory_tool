/**
 * FICSIT Sandbox — Toolbar
 *
 * Tool mode switcher, belt tier selector, undo/redo, rotate, zoom-fit,
 * grid/heatmap toggles, JSON import/export, PNG export, and inline clear confirmation.
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useSandbox } from './SandboxTab';
import { BELT_TIERS } from './BeltInspector';
import { parseSandboxJson, serializeSandboxJson } from '../../engine/sandbox/serializer';

type ToolMode = 'select' | 'place' | 'belt' | 'power' | 'delete' | 'pan';

const TOOLS: { mode: ToolMode; label: string; title: string; icon: React.ReactNode }[] = [
  {
    mode: 'select',
    label: 'Select',
    title: 'Select / move / marquee-select (S)',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M5 3l14 9-7 1-4 7z" />
      </svg>
    ),
  },
  {
    mode: 'pan',
    label: 'Pan',
    title: 'Pan canvas (H or hold Space)',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
        <path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2" />
        <path d="M10 10.5a2 2 0 0 0-2-2 2 2 0 0 0-2 2V14a6 6 0 0 0 12 0v-2.5a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
      </svg>
    ),
  },
  {
    mode: 'belt',
    label: 'Belt',
    title: 'Draw belt between output & input ports (B)',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M5 12h14M12 5l7 7-7 7" />
      </svg>
    ),
  },
  {
    mode: 'power',
    label: 'Power',
    title: 'Draw power wire (P / W)',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
  {
    mode: 'delete',
    label: 'Delete',
    title: 'Delete tool (D) — or press Del to remove selection immediately',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6l-1 14H6L5 6" />
        <path d="M10 11v6M14 11v6" />
        <path d="M9 6V4h6v2" />
      </svg>
    ),
  },
];

export function SandboxToolbar() {
  const { state, dispatch, canUndo, canRedo, notify } = useSandbox();
  const [activeMode, setActiveMode] = useState<ToolMode>('select');
  const [heatmapMode, setHeatmapMode] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const heatmapRef = useRef(false);
  const spacePanPrevMode = useRef<ToolMode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeBeltTier = state.activeBeltTier ?? 'mk1';

  const setTool = useCallback((mode: ToolMode) => {
    setActiveMode(mode);
    window.dispatchEvent(new CustomEvent('sandbox:tool', { detail: { mode } }));
  }, []);

  // Stay synchronized when Canvas or Sidebar switches active mode (Esc, Right-click, Machine pick)
  useEffect(() => {
    const syncHandler = (e: Event) => {
      const ce = e as CustomEvent<{ mode: ToolMode }>;
      if (ce.detail?.mode) {
        setActiveMode(ce.detail.mode);
      }
    };
    window.addEventListener('sandbox:tool', syncHandler);
    return () => window.removeEventListener('sandbox:tool', syncHandler);
  }, []);

  const toggleHeatmap = useCallback(() => {
    const next = !heatmapRef.current;
    heatmapRef.current = next;
    setHeatmapMode(next);
    window.dispatchEvent(new CustomEvent('sandbox:heatmap', { detail: { active: next } }));
  }, []);

  const handleRotateAction = useCallback(() => {
    window.dispatchEvent(new CustomEvent('sandbox:rotate'));
  }, []);

  const handleClearClick = useCallback(() => {
    if (confirmClear) {
      dispatch({ type: 'CLEAR_ALL' });
      setConfirmClear(false);
      notify('Canvas cleared. Press Ctrl+Z to undo.', 'info');
    } else {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3000);
    }
  }, [confirmClear, dispatch, notify]);

  const deleteSelectedImmediate = useCallback(() => {
    if (state.selectedMachineIds.length > 0) {
      dispatch({ type: 'BULK_DELETE', instanceIds: state.selectedMachineIds });
      return true;
    }
    if (state.selectedMachineId) {
      dispatch({ type: 'DELETE_MACHINE', instanceId: state.selectedMachineId });
      return true;
    }
    if (state.selectedBeltId) {
      dispatch({ type: 'DELETE_BELT', beltId: state.selectedBeltId });
      return true;
    }
    if (state.selectedPowerLineId) {
      dispatch({ type: 'DELETE_POWER_LINE', lineId: state.selectedPowerLineId });
      return true;
    }
    return false;
  }, [
    dispatch,
    state.selectedBeltId,
    state.selectedMachineId,
    state.selectedMachineIds,
    state.selectedPowerLineId,
  ]);

  // Global keyboard shortcuts (Undo/Redo, Hold-Space Pan, Direct Delete, Rotate, Tools)
  useEffect(() => {
    const isEditable = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;

      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          dispatch({ type: 'UNDO' });
          return;
        }
        if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault();
          dispatch({ type: 'REDO' });
          return;
        }
        if (k === 'd') {
          e.preventDefault();
          dispatch({ type: 'COPY_SELECTION' });
          window.dispatchEvent(new CustomEvent('sandbox:stamp-blueprint'));
          return;
        }
        return;
      }

      if (e.altKey) return;

      if (e.key === ' ') {
        e.preventDefault();
        if (spacePanPrevMode.current === null && activeMode !== 'pan') {
          spacePanPrevMode.current = activeMode;
          setTool('pan');
        }
        return;
      }

      switch (e.key.toLowerCase()) {
        case 's':
          setTool('select');
          break;
        case 'h':
          setTool('pan');
          break;
        case 'b':
          setTool('belt');
          break;
        case 'w':
        case 'p':
          setTool('power');
          break;
        case 'd':
          setTool('delete');
          break;
        case 'r':
          e.preventDefault();
          handleRotateAction();
          break;
        case 'delete':
        case 'backspace':
          e.preventDefault();
          if (!deleteSelectedImmediate()) {
            setTool('delete');
          }
          break;
        case 'escape':
          setConfirmClear(false);
          setTool('select');
          break;
        case 'g':
          dispatch({ type: 'TOGGLE_GRID' });
          break;
        case 'm':
          toggleHeatmap();
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' && spacePanPrevMode.current !== null) {
        const prev = spacePanPrevMode.current;
        spacePanPrevMode.current = null;
        setTool(prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [activeMode, deleteSelectedImmediate, dispatch, handleRotateAction, setTool, toggleHeatmap]);

  const handleExportImage = useCallback(() => {
    import('html-to-image').then(({ toPng }) => {
      const el = document.querySelector('.sandbox-canvas-wrapper') as HTMLElement;
      if (!el) return;
      toPng(el, { quality: 0.95, backgroundColor: '#0a0b0e' }).then((dataUrl) => {
        const link = document.createElement('a');
        link.download = `ficsit-sandbox-${Date.now()}.png`;
        link.href = dataUrl;
        link.click();
        notify('Exported PNG blueprint.', 'success');
      });
    });
  }, [notify]);

  const handleExportJson = useCallback(() => {
    const json = serializeSandboxJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `ficsit-sandbox-${Date.now()}.json`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    notify('Saved layout JSON.', 'success');
  }, [state, notify]);

  const handleImportFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const result = parseSandboxJson(String(reader.result ?? ''));
        if ('error' in result) {
          notify(result.error, 'error');
          return;
        }
        dispatch({
          type: 'IMPORT_STATE',
          machines: result.machines,
          belts: result.belts,
          powerLines: result.powerLines,
        });
        window.dispatchEvent(new CustomEvent('sandbox:fit-view'));
        notify(`Imported ${result.machines.length} machines and ${result.belts.length} belts.`, 'success');
      };
      reader.readAsText(file);
    },
    [dispatch, notify]
  );

  const hasSelection =
    state.selectedMachineIds.length > 0 ||
    state.selectedMachineId !== null ||
    state.selectedBeltId !== null ||
    state.selectedPowerLineId !== null;

  return (
    <div className="sandbox-toolbar" role="toolbar" aria-label="Sandbox tools">
      {/* Tool mode group */}
      <div className="sandbox-toolbar-group">
        {TOOLS.map((tool) => (
          <button
            key={tool.mode}
            type="button"
            className={`sandbox-tool-btn ${activeMode === tool.mode ? 'is-active' : ''}`}
            onClick={() => setTool(tool.mode)}
            title={tool.title}
            aria-pressed={activeMode === tool.mode}
            id={`sandbox-tool-${tool.mode}`}
          >
            {tool.icon}
            <span>{tool.label}</span>
          </button>
        ))}

        {/* Default belt tier selector */}
        <select
          value={activeBeltTier}
          onChange={(e) => dispatch({ type: 'SET_ACTIVE_BELT_TIER', tier: e.target.value })}
          className="sandbox-belt-tier-select"
          title="Default conveyor belt tier when drawing new belts"
          aria-label="Default belt tier"
          id="sandbox-active-belt-tier"
        >
          {BELT_TIERS.map((tier) => (
            <option key={tier.id} value={tier.id}>
              {tier.label} ({tier.capacity}/m)
            </option>
          ))}
        </select>
      </div>

      <div className="sandbox-toolbar-divider" />

      {/* Undo / Redo / Rotate */}
      <div className="sandbox-toolbar-group">
        <button
          type="button"
          className="sandbox-tool-btn"
          onClick={() => dispatch({ type: 'UNDO' })}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          id="sandbox-tool-undo"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
          </svg>
          <span>Undo</span>
        </button>

        <button
          type="button"
          className="sandbox-tool-btn"
          onClick={() => dispatch({ type: 'REDO' })}
          disabled={!canRedo}
          title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          id="sandbox-tool-redo"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M15 14l5-5-5-5" />
            <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
          </svg>
          <span>Redo</span>
        </button>

        <button
          type="button"
          className="sandbox-tool-btn"
          onClick={handleRotateAction}
          title="Rotate placing ghost or selected machine 90° clockwise (R)"
          id="sandbox-tool-rotate"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
          <span>Rotate</span>
        </button>
      </div>

      <div className="sandbox-toolbar-divider" />

      {/* Overlays & View */}
      <div className="sandbox-toolbar-group">
        <button
          type="button"
          className={`sandbox-tool-btn ${state.showGrid ? 'is-active' : ''}`}
          onClick={() => dispatch({ type: 'TOGGLE_GRID' })}
          title="Toggle grid overlay (G)"
          id="sandbox-tool-grid"
          aria-pressed={state.showGrid}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <line x1="3" y1="9" x2="21" y2="9" />
            <line x1="3" y1="15" x2="21" y2="15" />
            <line x1="9" y1="3" x2="9" y2="21" />
            <line x1="15" y1="3" x2="15" y2="21" />
          </svg>
          <span>Grid</span>
        </button>

        <button
          type="button"
          className={`sandbox-tool-btn ${heatmapMode ? 'is-active is-active--amber' : ''}`}
          onClick={toggleHeatmap}
          title="Diagnostics heatmap (M)"
          id="sandbox-tool-heatmap"
          aria-pressed={heatmapMode}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />
          </svg>
          <span>Heatmap</span>
        </button>
      </div>

      <div className="sandbox-toolbar-divider" />

      {/* Export / Import / Clear */}
      <div className="sandbox-toolbar-group">
        <button
          type="button"
          className="sandbox-tool-btn"
          onClick={handleExportImage}
          title="Export canvas as PNG"
          id="sandbox-export-image"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <span>PNG</span>
        </button>

        <button
          type="button"
          className="sandbox-tool-btn"
          onClick={handleExportJson}
          title="Save Sandbox layout as JSON file"
          id="sandbox-export-json"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>JSON</span>
        </button>

        <button
          type="button"
          className="sandbox-tool-btn"
          onClick={() => fileInputRef.current?.click()}
          title="Load Sandbox layout from JSON file"
          id="sandbox-import-json"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span>Load</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFile}
          className="hidden"
        />

        <button
          type="button"
          className={`sandbox-tool-btn sandbox-tool-btn--danger ${confirmClear ? 'is-confirming' : ''}`}
          onClick={handleClearClick}
          title={confirmClear ? 'Click again to clear layout' : 'Clear all machines and belts'}
          id="sandbox-clear-all"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
          </svg>
          <span>{confirmClear ? 'Confirm?' : 'Clear'}</span>
        </button>
      </div>

      {/* Live count & selection status */}
      <div className="sandbox-toolbar-stats">
        <span>{state.machines.length} machines</span>
        <span className="sandbox-toolbar-dot">·</span>
        <span>{state.belts.length} belts</span>
        <span className="sandbox-toolbar-dot">·</span>
        <span>{state.powerLines?.length ?? 0} wires</span>
        {hasSelection && (
          <>
            <span className="sandbox-toolbar-dot">·</span>
            <span style={{ color: '#f48721' }}>
              {state.selectedMachineIds.length > 1
                ? `${state.selectedMachineIds.length} selected`
                : state.selectedMachineId
                  ? '1 machine'
                  : state.selectedBeltId
                    ? 'belt'
                    : 'wire'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
