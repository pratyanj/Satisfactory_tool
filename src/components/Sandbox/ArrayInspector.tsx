/**
 * FICSIT Sandbox — Array Inspector Panel
 *
 * Shown in the right column when 2+ machines are simultaneously selected.
 * Provides bulk operations (overclock sync, delete) and the Auto-Manifold builder.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { getMachineName, getMachineEntry, getMachineImageUrl } from '../../engine/sandbox/machineRegistry';
import type { SandboxMachine, SandboxAction } from '../../engine/sandbox/types';
import { BELT_TIERS } from './BeltInspector';
import { AppImage } from '../Common/AppImage';
import { CustomSelect } from '../Common/CustomSelect';
import {
  SandboxInspectorHeader,
  SandboxInspectorSection,
  PowerShardOverclockControl,
} from './SandboxPrimitives';

interface ArrayInspectorProps {
  selectedIds: string[];
  machines: SandboxMachine[];
  dispatch: React.Dispatch<SandboxAction>;
}

const SPLITTER_OPTIONS = [
  { value: 'conveyor_splitter', label: 'Standard Splitter' },
  { value: 'conveyor_smart_splitter', label: 'Smart Splitter' },
  { value: 'conveyor_programmable_splitter', label: 'Programmable Splitter' },
];

const POLE_OPTIONS = [
  { value: 'power_pole_mk1', label: 'Power Pole Mk.1' },
  { value: 'power_pole_mk2', label: 'Power Pole Mk.2' },
  { value: 'power_pole_mk3', label: 'Power Pole Mk.3' },
];

export function ArrayInspector({ selectedIds, machines, dispatch }: ArrayInspectorProps) {
  const selected = useMemo(
    () => machines.filter((m) => selectedIds.includes(m.instanceId)),
    [machines, selectedIds]
  );

  // Average clock speed of selection for the initial slider value
  const avgClock = useMemo(() => {
    if (selected.length === 0) return 100;
    return Math.round(selected.reduce((s, m) => s + m.overclock, 0) / selected.length);
  }, [selected]);

  const [bulkClock, setBulkClock] = useState(avgClock);
  const [manifoldType, setManifoldType] = useState<'input' | 'output'>('input');
  const [manifoldTier, setManifoldTier] = useState('mk3');
  const [splitterType, setSplitterType] = useState('conveyor_splitter');
  const [poleTier, setPoleTier] = useState('power_pole_mk1');

  // Compute a summary of selected machine types
  const summary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of selected) {
      const name = getMachineName(m.machineId);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => `${count}× ${name}`)
      .join(', ');
  }, [selected]);

  // Shared accent: most common machine's accent, otherwise orange
  const accent = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of selected) counts.set(m.machineId, (counts.get(m.machineId) ?? 0) + 1);
    let topId = '';
    let topCount = 0;
    for (const [id, c] of counts) if (c > topCount) { topId = id; topCount = c; }
    return getMachineEntry(topId)?.accentColor ?? '#f48721';
  }, [selected]);

  const handleBulkRotate = useCallback(() => {
    dispatch({ type: 'BULK_ROTATE', instanceIds: selectedIds });
  }, [dispatch, selectedIds]);

  const handleBulkOverclock = useCallback(() => {
    dispatch({ type: 'BULK_SET_OVERCLOCK', instanceIds: selectedIds, overclock: bulkClock });
  }, [dispatch, selectedIds, bulkClock]);

  const handleBulkDelete = useCallback(() => {
    dispatch({ type: 'BULK_DELETE', instanceIds: selectedIds });
  }, [dispatch, selectedIds]);

  const handleCopy = useCallback(() => {
    dispatch({ type: 'COPY_SELECTION' });
  }, [dispatch]);

  const handleManifold = useCallback(() => {
    dispatch({
      type: 'GENERATE_MANIFOLD',
      machineIds: selectedIds,
      portType: manifoldType,
      beltTier: manifoldTier,
      splitterMachineId: manifoldType === 'input' ? splitterType : undefined,
    });
  }, [dispatch, selectedIds, manifoldType, manifoldTier, splitterType]);

  const handleAutoWire = useCallback(() => {
    dispatch({
      type: 'AUTO_WIRE_ARRAY',
      machineIds: selectedIds,
      poleMachineId: poleTier,
    });
  }, [dispatch, selectedIds, poleTier]);

  const selectedTier = BELT_TIERS.find((t) => t.id === manifoldTier) ?? BELT_TIERS[0];

  return (
    <div className="machine-inspector array-inspector">
      <SandboxInspectorHeader
        title="Array Selection"
        subtitle={`${selectedIds.length} machines selected`}
        accent={accent}
        fallbackIcon={<span style={{ color: accent, fontSize: 18 }}>⊞</span>}
        badge={(
          <span
            className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
            style={{
              color: '#22d3ee',
              background: 'rgba(34,211,238,0.12)',
              border: '1px solid rgba(34,211,238,0.35)',
            }}
          >
            ×{selectedIds.length}
          </span>
        )}
        actions={(
          <div className="inspector-actions">
            <button
              type="button"
              className="inspector-icon-btn"
              onClick={handleBulkRotate}
              title="Rotate selection 90° (R)"
              aria-label="Rotate selection"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3" />
              </svg>
            </button>
            <button
              type="button"
              className="inspector-icon-btn"
              onClick={handleCopy}
              title="Copy selection (Ctrl+C)"
              aria-label="Copy selection"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
            <button
              type="button"
              className="inspector-icon-btn inspector-delete-btn"
              onClick={handleBulkDelete}
              title="Delete all selected (Del)"
              aria-label="Delete all selected"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4h6v2" />
              </svg>
            </button>
          </div>
        )}
      />

      <div className="sandbox-inspector-body">
        <SandboxInspectorSection label="SELECTED UNITS" accentBorder={accent}>
          <div className="array-summary-text">{summary}</div>
        </SandboxInspectorSection>

        <div className="flex flex-col gap-1.5">
          <PowerShardOverclockControl
            id="bulk-overclock"
            label="SYNC CLOCK SPEED"
            value={bulkClock}
            accent={accent}
            onChange={setBulkClock}
          />
          <button
            type="button"
            className="array-apply-btn"
            onClick={handleBulkOverclock}
            style={{ '--accent': accent, marginTop: 0 } as React.CSSProperties}
          >
            Apply {bulkClock}% to All {selectedIds.length} Machines
          </button>
        </div>

        <SandboxInspectorSection label="AUTO-MANIFOLD BUILDER" accentBorder="#22d3ee">
          <div className="array-manifold-type-row">
            <button
              type="button"
              id="manifold-input-btn"
              className={`array-manifold-type-btn ${manifoldType === 'input' ? 'is-active' : ''}`}
              onClick={() => setManifoldType('input')}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
              Input Splitter
            </button>
            <button
              type="button"
              id="manifold-output-btn"
              className={`array-manifold-type-btn ${manifoldType === 'output' ? 'is-active' : ''}`}
              onClick={() => setManifoldType('output')}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 5v14M19 12l-7 7-7-7" />
              </svg>
              Output Merger
            </button>
          </div>

          {manifoldType === 'input' && (
            <div className="mt-2.5">
              <div className="inspector-label" style={{ marginBottom: 6 }}>SPLITTER TYPE</div>
              <div className="flex items-center gap-2">
                <div className="sf-power-icon-lit w-8 h-8 rounded border border-[#2a3448] flex items-center justify-center shrink-0">
                  <AppImage
                    idKey={splitterType}
                    fallbackUrl={getMachineImageUrl(splitterType)}
                    alt={splitterType}
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <CustomSelect
                    value={splitterType}
                    onChange={setSplitterType}
                    options={SPLITTER_OPTIONS}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="inspector-label" style={{ marginTop: 10 }}>BELT TIER</div>
          <div className="array-tier-row">
            {BELT_TIERS.map((t) => (
              <button
                type="button"
                key={t.id}
                id={`manifold-tier-${t.id}`}
                className={`array-tier-btn ${manifoldTier === t.id ? 'is-active' : ''}`}
                style={{ '--tier-color': t.color } as React.CSSProperties}
                onClick={() => setManifoldTier(t.id)}
                title={`${t.label} — ${t.capacity}/min`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="array-tier-capacity">
            {selectedTier.label}: {selectedTier.capacity} items/min
          </div>

          <button
            type="button"
            id="generate-manifold-btn"
            className="array-manifold-build-btn"
            onClick={handleManifold}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Construct {manifoldType === 'input' ? 'Input Splitter' : 'Output Merger'} Manifold
          </button>
          <p className="switch-help-text">
            Places {manifoldType === 'input' ? 'splitters' : 'mergers'} adjacent to each machine&apos;s&nbsp;
            {manifoldType} port and connects them with {selectedTier.label} belts.
          </p>
        </SandboxInspectorSection>

        <SandboxInspectorSection label="AUTO-WIRE ARRAY" accentBorder="#f59e0b">
          <p className="switch-help-text" style={{ margin: '0 0 8px 0' }}>
            Places power poles adjacent to each selected machine and daisy-chains them with wires.
          </p>

          <div className="inspector-label" style={{ marginBottom: 6 }}>POWER POLE TIER</div>
          <div className="flex items-center gap-2 mb-2.5">
            <div className="sf-power-icon-lit w-8 h-8 rounded border border-[#2a3448] flex items-center justify-center shrink-0">
              <AppImage
                idKey={poleTier}
                fallbackUrl={getMachineImageUrl(poleTier)}
                alt={poleTier}
                className="w-6 h-6 object-contain"
              />
            </div>
            <div className="flex-1 min-w-0">
              <CustomSelect
                value={poleTier}
                onChange={setPoleTier}
                options={POLE_OPTIONS}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleAutoWire}
            className="array-manifold-build-btn"
            style={{
              background: 'rgba(245,158,11,0.15)',
              border: '1px solid rgba(245,158,11,0.45)',
              color: '#f59e0b',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
            Wire Selected Array
          </button>
        </SandboxInspectorSection>

        <SandboxInspectorSection
          label="MACHINES IN SELECTION"
          rightMeta={<span className="text-[10px] font-mono text-slate-400">{selected.length}</span>}
        >
          <div className="array-machine-list">
            {selected.slice(0, 8).map((m) => {
              const mEntry = getMachineEntry(m.machineId);
              const imgUrl = getMachineImageUrl(m.machineId);
              const chipAccent = mEntry?.accentColor ?? '#f48721';
              return (
                <div
                  key={m.instanceId}
                  className="array-machine-chip"
                  style={{ borderColor: chipAccent + '55' }}
                >
                  {imgUrl ? (
                    <div className="sf-power-icon-lit w-5 h-5 rounded border border-[#2a3448] flex items-center justify-center shrink-0">
                      <AppImage
                        idKey={m.machineId}
                        fallbackUrl={imgUrl}
                        alt={getMachineName(m.machineId)}
                        className="w-3.5 h-3.5 object-contain"
                      />
                    </div>
                  ) : (
                    <span className="array-chip-dot" style={{ background: chipAccent }} />
                  )}
                  <span className="array-chip-name">{getMachineName(m.machineId)}</span>
                  <span className="array-chip-clock">{m.overclock}%</span>
                </div>
              );
            })}
            {selected.length > 8 && (
              <div className="array-machine-chip array-chip-more">
                +{selected.length - 8} more…
              </div>
            )}
          </div>
        </SandboxInspectorSection>
      </div>
    </div>
  );
}
