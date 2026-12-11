/**
 * FICSIT Sandbox — Blueprint Shelf
 *
 * Manages saveable modular factory layout blocks backed by localStorage.
 */

import React, { useState, useEffect } from 'react';
import { useSandbox } from './SandboxTab';
import {
  loadBlueprints,
  saveBlueprint,
  deleteBlueprint,
} from '../../engine/sandbox/serializer';
import type { BlueprintEntry, ClipboardEntry } from '../../engine/sandbox/types';
import { getMachineEntry } from '../../engine/sandbox/machineRegistry';
import { getRotatedFootprint } from '../../engine/sandbox/snapping';

interface BlueprintShelfProps {
  selectedMachineIds: string[];
}

export function BlueprintShelf({ selectedMachineIds }: BlueprintShelfProps) {
  const { state, dispatch, notify } = useSandbox();
  const [blueprints, setBlueprints] = useState<BlueprintEntry[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Load blueprints on mount
  useEffect(() => {
    setBlueprints(loadBlueprints());
  }, []);

  const handleSave = () => {
    if (!name.trim()) return;

    let layoutToSave: ClipboardEntry[] | null = null;

    if (selectedMachineIds.length > 0) {
      const selected = state.machines.filter((m) =>
        selectedMachineIds.includes(m.instanceId)
      );
      if (selected.length > 0) {
        const minCol = Math.min(...selected.map((m) => m.position.col));
        const minRow = Math.min(...selected.map((m) => m.position.row));
        layoutToSave = selected.map((m) => ({
          machineId: m.machineId,
          relCol: m.position.col - minCol,
          relRow: m.position.row - minRow,
          rotation: m.rotation,
          recipeId: m.recipeId,
          overclock: m.overclock,
          fuelId: m.fuelId,
          switchOn: m.switchOn,
        }));
      }
    } else if (state.clipboard) {
      layoutToSave = state.clipboard;
    }

    if (!layoutToSave || layoutToSave.length === 0) {
      notify('Select machines on the canvas first to save a blueprint.', 'warning');
      return;
    }

    const newBp: BlueprintEntry = {
      id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
      name: name.trim(),
      createdAt: Date.now(),
      layout: layoutToSave,
      machineCount: layoutToSave.length,
    };

    saveBlueprint(newBp);
    setName('');
    setIsSaving(false);
    setBlueprints(loadBlueprints());
    notify(`Saved blueprint "${newBp.name}".`, 'success');
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirmDeleteId === id) {
      deleteBlueprint(id);
      setBlueprints(loadBlueprints());
      setConfirmDeleteId(null);
      notify('Blueprint deleted.', 'info');
    } else {
      setConfirmDeleteId(id);
      window.setTimeout(() => setConfirmDeleteId((cur) => (cur === id ? null : cur)), 3000);
    }
  };

  const handleStamp = (layout: ClipboardEntry[]) => {
    dispatch({ type: 'LOAD_CLIPBOARD', clipboard: layout });
    window.dispatchEvent(new CustomEvent('sandbox:stamp-blueprint'));
  };

  const renderPreview = (layout: ClipboardEntry[]) => {
    if (layout.length === 0) return null;
    const cols = layout.map((e) => e.relCol);
    const rows = layout.map((e) => e.relRow);
    const maxCol = Math.max(...cols, 0);
    const maxRow = Math.max(...rows, 0);
    
    // Scale preview size based on bounds
    const previewScale = 8;
    const padding = 4;
    const w = (maxCol + 1) * previewScale + padding * 2;
    const h = (maxRow + 1) * previewScale + padding * 2;

    return (
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="blueprint-preview-svg"
        style={{
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '4px',
          border: '1px solid rgba(255,255,255,0.04)',
        }}
      >
        {layout.map((entry, idx) => {
          const entryData = getMachineEntry(entry.machineId);
          const footprint = getRotatedFootprint(entryData?.footprint ?? { width: 1, height: 1 }, entry.rotation);
          const fill = entryData?.accentColor ?? '#f48721';
          return (
            <rect
              key={idx}
              x={entry.relCol * previewScale + padding}
              y={entry.relRow * previewScale + padding}
              width={footprint.width * previewScale - 1}
              height={footprint.height * previewScale - 1}
              rx={1}
              fill={fill}
              opacity={0.75}
              stroke="rgba(255,255,255,0.14)"
              strokeWidth={0.5}
            />
          );
        })}
      </svg>
    );
  };

  const hasSelection = selectedMachineIds.length > 0;
  const canSave = hasSelection || !!state.clipboard;

  return (
    <div className="p-3 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono font-black tracking-[0.16em] uppercase text-[#94a3b8]">
          Saved Layouts ({blueprints.length})
        </span>
        {canSave && !isSaving && (
          <button
            type="button"
            className="px-2.5 py-1 rounded bg-[#f48721]/15 border border-[#f48721]/50 text-[#f48721] hover:bg-[#f48721]/25 text-[9.5px] font-mono font-black uppercase cursor-pointer"
            onClick={() => setIsSaving(true)}
          >
            + Save {hasSelection ? 'Selection' : 'Clipboard'}
          </button>
        )}
      </div>

      {isSaving && (
        <div className="sf-plate-well p-2.5 flex flex-col gap-2">
          <input
            type="text"
            placeholder="Blueprint Name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            className="w-full px-2.5 py-1.5 rounded bg-[#080a0f] border border-[#2a3448] focus:border-[#f48721] text-xs font-mono text-white outline-none"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setIsSaving(false)}
              className="px-2.5 py-1 rounded text-[10px] font-mono text-[#94a3b8] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim()}
              className="px-3 py-1 rounded bg-[#f48721] text-[#080a0f] font-mono text-[10px] font-black uppercase cursor-pointer disabled:opacity-45"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {blueprints.length === 0 ? (
        <div className="sf-plate-well p-4 text-center text-[10.5px] font-mono text-[#7c8596] leading-relaxed">
          No blueprints saved yet. Drag-select machines on canvas and click <span className="text-[#f48721]">+ Save Selection</span>.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {blueprints.map((bp) => (
            <div
              key={bp.id}
              className="sf-plate-subwell p-2 flex items-center justify-between gap-2 cursor-pointer"
              onClick={() => handleStamp(bp.layout)}
              title={`Saved on ${new Date(bp.createdAt).toLocaleDateString()} — Click to stamp`}
            >
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flex: 1, minWidth: 0 }}>
                {renderPreview(bp.layout)}
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: '600',
                      color: '#e4e3e0',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {bp.name}
                  </span>
                  <span style={{ fontSize: '8.5px', color: '#6b7280' }}>
                    {bp.machineCount} building{bp.machineCount !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStamp(bp.layout);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#eab308',
                    padding: '4px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                  }}
                  title="Stamp this layout"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                </button>
                <button
                  onClick={(e) => handleDelete(bp.id, e)}
                  style={{
                    background: confirmDeleteId === bp.id ? 'rgba(239,68,68,0.2)' : 'transparent',
                    border: confirmDeleteId === bp.id ? '1px solid rgba(239,68,68,0.45)' : 'none',
                    color: '#ef4444',
                    padding: confirmDeleteId === bp.id ? '2px 5px' : '4px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    fontSize: '9px',
                    fontWeight: 700,
                    opacity: confirmDeleteId === bp.id ? 1 : 0.65,
                  }}
                  title={confirmDeleteId === bp.id ? 'Click again to confirm delete' : 'Delete blueprint'}
                >
                  {confirmDeleteId === bp.id ? (
                    'Confirm?'
                  ) : (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
