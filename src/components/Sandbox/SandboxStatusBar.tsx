/**
 * FICSIT Sandbox — Status Bar
 *
 * Bottom armored telemetry strip showing live factory stats + collapsible shortcut reference.
 */

import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import type { FactoryStats } from '../../engine/sandbox/types';

interface SandboxStatusBarProps {
  stats: FactoryStats;
}

const SHORTCUTS = [
  ['S', 'Select / Move'],
  ['B', 'Draw Belt'],
  ['W / P', 'Power Wire'],
  ['R', 'Rotate 90°'],
  ['Hold Space', 'Pan'],
  ['Shift + Click', 'Zoop / Multi-Select'],
  ['Ctrl+Z / Y', 'Undo / Redo'],
  ['Ctrl+D', 'Duplicate'],
  ['Del', 'Delete Selected'],
  ['Right Click', 'Cancel Tool'],
] as const;

export function SandboxStatusBar({ stats }: SandboxStatusBarProps) {
  const [showHelp, setShowHelp] = useState(false);

  const effColor =
    stats.efficiencyPct >= 80 ? '#4ade80' :
    stats.efficiencyPct >= 50 ? '#f48721' :
    '#ef4444';

  const netPower = (stats.totalPowerProductionMW ?? 0) - (stats.totalPowerConsumptionMW ?? 0);
  const netPowerColor =
    stats.trippedGridCount > 0 || netPower < 0 ? '#ef4444' :
    netPower > 0 ? '#4ade80' :
    '#94a3b8';

  return (
    <div className="sandbox-status-bar relative">
      {/* Machines */}
      <div className="status-stat">
        <span className="text-[#f48721] font-black">{stats.totalMachines}</span>
        <span className="status-unit">machines</span>
      </div>

      {/* Power Balance */}
      <div className="status-stat" title="Power Grid Balance (Capacity vs Demand)">
        <span className="text-[#4ade80] tabular-nums">{stats.totalPowerProductionMW.toFixed(0)}</span>
        <span className="status-unit">cap</span>
        <span className="text-[#475569]">/</span>
        <span className="text-[#f48721] tabular-nums">{stats.totalPowerConsumptionMW.toFixed(0)}</span>
        <span className="status-unit">load</span>
        <span
          className="px-1.5 py-[1px] rounded text-[10px] font-black ml-1 border tabular-nums"
          style={{
            background: stats.trippedGridCount > 0 || netPower < 0 ? 'rgba(239,68,68,0.14)' : 'rgba(74,222,128,0.12)',
            color: netPowerColor,
            borderColor: `${netPowerColor}44`,
          }}
        >
          {netPower >= 0 ? '+' : ''}{netPower.toFixed(0)} MW
        </span>
      </div>

      {/* Efficiency */}
      <div className="status-stat">
        <span style={{ color: effColor }} className="tabular-nums">{stats.efficiencyPct}%</span>
        <span className="status-unit">efficiency</span>
      </div>

      {stats.bottleneckCount > 0 && (
        <div className="status-stat status-warning border-[#ef4444]/40">
          <span className="text-[#ef4444] tabular-nums">{stats.bottleneckCount}</span>
          <span className="text-[#ef4444] text-[10px]">bottlenecks</span>
        </div>
      )}

      {stats.trippedGridCount > 0 && (
        <div className="status-stat status-tripped-flash border-[#ef4444]/55 bg-[#ef4444]/10">
          <span className="text-[#ef4444] font-black">FUSE TRIPPED ({stats.trippedGridCount})</span>
        </div>
      )}

      {stats.unpoweredMachineCount > 0 && stats.trippedGridCount === 0 && (
        <div className="status-stat border-[#f48721]/40" title="Machines with no connected power wire">
          <span className="text-[#f48721] tabular-nums">{stats.unpoweredMachineCount} unpowered</span>
        </div>
      )}

      {/* Right side — concise hints + popover trigger */}
      <div className="status-hints ml-auto relative">
        <span className="hidden lg:inline">R: Rotate</span>
        <span className="hidden lg:inline">Space: Pan</span>
        <span className="hidden md:inline">Ctrl+Z: Undo</span>
        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono font-bold cursor-pointer transition-colors ${
            showHelp
              ? 'bg-[#f48721] text-[#080a0f] border-[#ffb263]'
              : 'bg-[#0a0d14] text-[#94a3b8] border-[#242c3d] hover:text-white hover:border-[#f48721]/60'
          }`}
          title="Show Sandbox keyboard shortcuts"
        >
          <HelpCircle size={11} />
          <span>Shortcuts</span>
        </button>

        {showHelp && (
          <div className="sf-plate absolute bottom-8 right-0 z-50 w-72 p-2 shadow-2xl">
            <div className="sf-plate-head py-1.5 px-2.5">
              <span className="sf-plate-head-title text-[9.5px]">Sandbox Controls</span>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="text-[10px] font-mono text-[#94a3b8] hover:text-white cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="sf-plate-well p-2.5 grid grid-cols-1 gap-1.5 text-[10.5px] font-mono">
              {SHORTCUTS.map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-[#141a26] border border-[#2a3448] text-[#f48721] font-bold">
                    {key}
                  </span>
                  <span className="text-[#cbd5e1]">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
