/**
 * FICSIT Sandbox — Power Line Inspector
 *
 * Appears when a power line is selected. Shows connected grid information,
 * safety margin, and let the user delete the wire. Also renders an authentic,
 * animated Satisfactory-style Power Grid Graph!
 */

import React, { useMemo } from 'react';
import type { SandboxPowerLine, SandboxState, SandboxAction, FactoryStats } from '../../engine/sandbox/types';
import {
  getMachineName,
  getMachinePowerProduction,
  getMachinePowerUsage,
  getMachineImageUrl,
} from '../../engine/sandbox/machineRegistry';
import { AppImage } from '../Common/AppImage';
import { SandboxInspectorHeader, SandboxInspectorSection } from './SandboxPrimitives';

interface PowerInspectorProps {
  line: SandboxPowerLine;
  state: SandboxState;
  stats: FactoryStats;
  dispatch: React.Dispatch<SandboxAction>;
}

export function PowerInspector({ line, state, stats, dispatch }: PowerInspectorProps) {
  const fromMach = state.machines.find((m) => m.instanceId === line.fromMachineId);
  const toMach   = state.machines.find((m) => m.instanceId === line.toMachineId);
  const fromName = fromMach ? getMachineName(fromMach.machineId) : '(deleted)';
  const toName   = toMach ? getMachineName(toMach.machineId) : '(deleted)';
  const fromImg  = fromMach ? getMachineImageUrl(fromMach.machineId) : undefined;
  const toImg    = toMach ? getMachineImageUrl(toMach.machineId) : undefined;

  // Traverse to find the local power grid connected to this line
  const gridInfo = useMemo(() => {
    // 1. Adjacency list
    const adj = new Map<string, string[]>();
    for (const m of state.machines) {
      adj.set(m.instanceId, []);
    }
    for (const pl of state.powerLines) {
      if (adj.has(pl.fromMachineId) && adj.has(pl.toMachineId)) {
        // Respect switches that are OFF
        const fromMach = state.machines.find(m => m.instanceId === pl.fromMachineId);
        const toMach   = state.machines.find(m => m.instanceId === pl.toMachineId);
        const fromIsSwitchOff = fromMach?.machineId === 'power_switch' && fromMach?.switchOn === false;
        const toIsSwitchOff   = toMach?.machineId === 'power_switch' && toMach?.switchOn === false;

        if (!fromIsSwitchOff && !toIsSwitchOff) {
          adj.get(pl.fromMachineId)!.push(pl.toMachineId);
          adj.get(pl.toMachineId)!.push(pl.fromMachineId);
        }
      }
    }

    // 2. BFS from line.fromMachineId
    const component = new Set<string>();
    const queue = [line.fromMachineId];
    component.add(line.fromMachineId);

    let idx = 0;
    while (idx < queue.length) {
      const current = queue[idx++];
      const neighbors = adj.get(current) ?? [];
      for (const n of neighbors) {
        if (!component.has(n)) {
          component.add(n);
          queue.push(n);
        }
      }
    }

    // 3. Sum capacity and load
    let capacity = 0;
    let load = 0;
    let maxConsumption = 0; // potential demand of all connected consumers (active or not)
    let generatorsCount = 0;
    let consumersCount = 0;

    for (const id of component) {
      const m = state.machines.find((x) => x.instanceId === id);
      if (!m) continue;

      const prod = getMachinePowerProduction(m.machineId, m.fuelId);
      if (prod > 0) {
        capacity += prod * (m.overclock / 100);
        generatorsCount++;
      }

      const nominalUsage = getMachinePowerUsage(m.machineId);
      if (nominalUsage > 0) {
        maxConsumption += nominalUsage * Math.pow(m.overclock / 100, 1.321);
        consumersCount++;
      }

      const tp = stats.machineThroughputs[id];
      if (tp) {
        load += tp.powerMW;
      }
    }

    const ratio = capacity > 0 ? load / capacity : 0;
    const margin = Math.max(0, capacity - load);
    const isTripped = capacity > 0 && load > capacity;

    return {
      capacity,
      load,
      maxConsumption,
      generatorsCount,
      consumersCount,
      ratio,
      margin,
      isTripped,
    };
  }, [line, state, stats]);

  const handleDelete = () => {
    dispatch({ type: 'DELETE_POWER_LINE', lineId: line.lineId });
  };

  const { capacity, load, maxConsumption, generatorsCount, consumersCount, ratio, margin, isTripped } = gridInfo;

  const healthColor =
    isTripped ? '#ef4444' :
    capacity === 0 ? '#9ca3af' :
    ratio > 0.85 ? '#f59e0b' :
    '#10b981';

  const healthBadge =
    isTripped ? 'TRIPPED' :
    capacity === 0 ? 'OFFLINE' :
    ratio > 0.85 ? 'HIGH LOAD' :
    'HEALTHY';

  // ─── Power Grid Graph Math ─────────────────────────────────────────────────
  // Scale dynamically to fit values inside graph box
  const graphMaxVal = Math.max(10, capacity * 1.2, load * 1.2, maxConsumption * 1.2) || 10;
  const graphHeight = 100;
  const graphWidth = 240;

  const getGraphY = (val: number) => {
    const r = val / graphMaxVal;
    return graphHeight - r * (graphHeight - 15); // Leave 15px top margin
  };

  const capY = getGraphY(capacity);
  const loadY = getGraphY(isTripped ? 0 : load); // actual production drops to 0 if tripped
  const consY = getGraphY(load); // demand remains at load
  const maxConsY = getGraphY(maxConsumption);

  // Organic sine-wavy lines for active load
  const loadPath = isTripped
    ? `M 0 ${loadY} L ${graphWidth} ${loadY}`
    : `M 0 ${consY} c 30 -3, 60 3, 90 -2 c 30 -5, 60 5, 90 0 c 30 -4, 60 2, ${graphWidth} -1`;

  return (
    <div className="sandbox-inspector">
      <SandboxInspectorHeader
        title="Power Grid Line"
        subtitle={`${generatorsCount} gen · ${consumersCount} consumers`}
        accent={healthColor}
        imageIdKey="power_line"
        fallbackIcon={<span style={{ color: healthColor, fontSize: 18 }}>⚡</span>}
        badge={(
          <span
            className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
            style={{
              color: healthColor,
              background: `${healthColor}1a`,
              border: `1px solid ${healthColor}44`,
            }}
          >
            {healthBadge}
          </span>
        )}
        actions={(
          <div className="inspector-actions">
            <button
              type="button"
              className="inspector-icon-btn inspector-delete-btn"
              onClick={handleDelete}
              title="Delete wire (Del)"
              aria-label="Delete wire"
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
        {/* Wire endpoints */}
        <SandboxInspectorSection label="WIRE ENDPOINTS" accentBorder="#f59e0b">
          <div className="flex flex-col items-center gap-1.5">
            <div className="sf-plate-subwell w-full flex items-center gap-2.5 p-2 rounded">
              <div className="sf-power-icon-lit w-7 h-7 rounded border border-[#f59e0b]/40 flex items-center justify-center shrink-0">
                {fromMach ? (
                  <AppImage
                    idKey={fromMach.machineId}
                    fallbackUrl={fromImg}
                    alt={fromName}
                    className="w-5 h-5 object-contain"
                  />
                ) : (
                  <span className="text-[10px] text-slate-500 font-mono">?</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">ENDPOINT A</div>
                <div className="text-[12px] font-semibold text-[#e4e3e0] truncate">{fromName}</div>
              </div>
            </div>

            <div className="conn-arrow" style={{ fontSize: 13 }}>↕</div>

            <div className="sf-plate-subwell w-full flex items-center gap-2.5 p-2 rounded">
              <div className="sf-power-icon-lit w-7 h-7 rounded border border-[#f59e0b]/40 flex items-center justify-center shrink-0">
                {toMach ? (
                  <AppImage
                    idKey={toMach.machineId}
                    fallbackUrl={toImg}
                    alt={toName}
                    className="w-5 h-5 object-contain"
                  />
                ) : (
                  <span className="text-[10px] text-slate-500 font-mono">?</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">ENDPOINT B</div>
                <div className="text-[12px] font-semibold text-[#e4e3e0] truncate">{toName}</div>
              </div>
            </div>
          </div>
        </SandboxInspectorSection>

        {/* Grid Stats */}
        <SandboxInspectorSection label="GRID PERFORMANCE">
          <div className="grid grid-cols-2 gap-2">
            <div className="sf-kpi-card p-2.5 rounded">
              <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">CAPACITY</div>
              <div className="text-[17px] font-mono font-bold text-[#f59e0b] mt-0.5">
                {capacity.toFixed(0)} <span className="text-[10px] text-slate-400 font-semibold">MW</span>
              </div>
            </div>
            <div className="sf-kpi-card p-2.5 rounded">
              <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">ACTUAL LOAD</div>
              <div
                className="text-[17px] font-mono font-bold mt-0.5"
                style={{ color: isTripped ? '#ef4444' : '#3b82f6' }}
              >
                {load.toFixed(0)} <span className="text-[10px] text-slate-400 font-semibold">MW</span>
              </div>
            </div>
          </div>
        </SandboxInspectorSection>

        {/* Power Graph Diagnostic */}
        {capacity > 0 && (
          <SandboxInspectorSection
            label="POWER GRAPH DIAGNOSTIC"
            accentBorder={healthColor}
            rightMeta={(
              <span className="text-[10px] font-mono font-bold" style={{ color: healthColor }}>
                {Math.round(ratio * 100)}%
              </span>
            )}
          >
            <div className="sandbox-power-graph-wrapper">
              <svg width="100%" height={graphHeight} viewBox={`0 0 ${graphWidth} ${graphHeight}`} className="sandbox-power-graph-svg">
                <line x1={0} y1={25} x2={graphWidth} y2={25} stroke="#1b1c22" strokeWidth={0.5} />
                <line x1={0} y1={50} x2={graphWidth} y2={50} stroke="#1b1c22" strokeWidth={0.5} />
                <line x1={0} y1={75} x2={graphWidth} y2={75} stroke="#1b1c22" strokeWidth={0.5} />

                <line
                  x1={0} y1={maxConsY} x2={graphWidth} y2={maxConsY}
                  stroke="#f97316" strokeWidth={1} strokeDasharray="3 3"
                  opacity={0.8}
                />

                <line
                  x1={0} y1={capY} x2={graphWidth} y2={capY}
                  stroke="#fbbf24" strokeWidth={2}
                  opacity={0.9}
                />

                <path
                  d={loadPath}
                  stroke="#3b82f6" strokeWidth={1.5} fill="none"
                  className={!isTripped ? 'sandbox-graph-blue-line' : ''}
                  opacity={0.8}
                />

                <line
                  x1={0} y1={loadY} x2={graphWidth} y2={loadY}
                  stroke={isTripped ? '#ef4444' : '#e4e3e0'} strokeWidth={1.2}
                  strokeDasharray={isTripped ? 'none' : '8 4'}
                  className={!isTripped ? 'sandbox-graph-production-line' : ''}
                  opacity={0.9}
                />

                <text x={4} y={capY - 4} fontSize={8} fill="#fbbf24" fontWeight="600" opacity={0.85}>
                  CAP: {capacity.toFixed(0)} MW
                </text>
                <text x={graphWidth - 4} y={consY - 4} fontSize={8} fill="#3b82f6" fontWeight="600" textAnchor="end" opacity={0.85}>
                  CONS: {load.toFixed(0)} MW
                </text>
              </svg>
            </div>
            <div className="graph-legend">
              <span className="legend-item"><span className="legend-dot bg-yellow" /> Capacity</span>
              <span className="legend-item"><span className="legend-dot bg-blue" /> Consumption</span>
              <span className="legend-item"><span className="legend-dot bg-white" /> Production</span>
              <span className="legend-item"><span className="legend-dot bg-orange" /> Max Cons</span>
            </div>

            <div className="mt-3">
              <div className="belt-load-track">
                <div
                  className="belt-load-fill"
                  style={{
                    width: `${Math.min(100, ratio * 100)}%`,
                    background: healthColor,
                    boxShadow: `0 0 8px ${healthColor}55`,
                  }}
                />
              </div>
              {!isTripped && (
                <div className="text-[10px] font-mono text-slate-400 mt-1.5 flex items-center justify-between">
                  <span>SAFETY MARGIN</span>
                  <strong className="text-[#10b981]">{margin.toFixed(0)} MW</strong>
                </div>
              )}
            </div>
          </SandboxInspectorSection>
        )}

        {/* Network Breakdown */}
        <SandboxInspectorSection label="NETWORK BREAKDOWN">
          <div className="flex flex-col gap-1.5 text-[11px] font-mono">
            <div className="flex items-center justify-between text-slate-300">
              <span className="text-slate-400">Power Generators</span>
              <strong className="text-[#22d3ee]">{generatorsCount}</strong>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span className="text-slate-400">Active Consumers</span>
              <strong className="text-[#e4e3e0]">{consumersCount}</strong>
            </div>
            <div className="flex items-center justify-between text-slate-300">
              <span className="text-slate-400">Max Potential Draw</span>
              <strong className="text-[#f59e0b]">{maxConsumption.toFixed(0)} MW</strong>
            </div>
          </div>
        </SandboxInspectorSection>

        {isTripped && (
          <div className="tripped-alert-box" style={{ marginTop: 0 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <div>
              <h4>FUSE TRIPPED</h4>
              <p>Grid load exceeds production capacity. Disconnect consumers or build more generators.</p>
            </div>
          </div>
        )}

        <button
          type="button"
          className="w-full py-2 rounded border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-[11px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          onClick={handleDelete}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14H6L5 6" />
          </svg>
          Delete Power Wire
        </button>
      </div>
    </div>
  );
}
