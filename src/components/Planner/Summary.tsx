import React from 'react';
import { Boxes, Cpu, Zap } from 'lucide-react';
import { SummaryData } from '../../engine/solver';
import { isFluidItem, items, machines } from '../../engine/data';
import { formatMultiplier, hasActiveWorldSettings, type WorldSettings } from '../../engine/worldSettings';
import { AppImage } from '../Common/AppImage';

interface SummaryProps {
  summary: SummaryData;
  worldSettings?: Partial<WorldSettings>;
}

function formatPowerCompact(mw: number): { main: string; unit: string; sub?: string } {
  const ceilMW = Math.ceil(mw);
  if (ceilMW >= 1000) {
    return {
      main: ceilMW.toLocaleString(),
      unit: 'MW',
      sub: `${(ceilMW / 1000).toFixed(2)} GW`,
    };
  }
  return { main: ceilMW.toLocaleString(), unit: 'MW' };
}

function formatRate(rate: number, itemId: string): string {
  const unit = isFluidItem(itemId) ? 'm³/m' : '/m';
  return `${rate.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit}`;
}

export function Summary({ summary, worldSettings }: SummaryProps) {
  const activeWorld = worldSettings ? hasActiveWorldSettings(worldSettings) : false;
  const worldBadges: string[] = [];
  if (worldSettings) {
    if ((worldSettings.recipeCostMultiplier ?? 1) !== 1) {
      worldBadges.push(`${formatMultiplier(worldSettings.recipeCostMultiplier!)}× Cost`);
    }
    if ((worldSettings.powerMultiplier ?? 1) !== 1) {
      worldBadges.push(`${formatMultiplier(worldSettings.powerMultiplier!)}× Power`);
    }
    if (worldSettings.defaultNodePurity && worldSettings.defaultNodePurity !== 'normal') {
      worldBadges.push(`${worldSettings.defaultNodePurity.toUpperCase()} Nodes`);
    }
  }

  const rawEntries = Object.entries(summary.rawInputs)
    .filter(([, rate]) => rate > 0.001)
    .sort(([, a], [, b]) => b - a);
  const maxRawRate = rawEntries.reduce((max, [, r]) => Math.max(max, r), 0);
  const totalRawRate = rawEntries.reduce((sum, [, r]) => sum + r, 0);

  const buildingEntries = Object.entries(summary.machineCounts)
    .filter(([, count]) => count > 0.001)
    .sort(([, a], [, b]) => b - a);
  const totalBuildings = buildingEntries.reduce((sum, [, count]) => sum + Math.ceil(count), 0);

  const overflowEntries = Object.entries(summary.overflowItems || {})
    .filter(([, rate]) => rate > 0.001)
    .sort(([, a], [, b]) => b - a);

  const power = formatPowerCompact(summary.totalPower);

  return (
    <div className="sf-plate relative w-full h-full text-white">
      {/* Machined Panel Header */}
      <div className="sf-plate-head">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="sf-plate-head-title truncate">
            FICSIT // Production Summary
          </span>
        </div>
        {activeWorld && worldBadges.length > 0 ? (
          <div className="flex items-center gap-1 shrink-0">
            {worldBadges.map((badge) => (
              <span
                key={badge}
                className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded font-bold text-[#f48721] bg-[#f48721]/12 border border-[#f48721]/35"
              >
                {badge}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded font-bold text-[#4ade80] bg-[#22c55e]/10 border border-[#22c55e]/30 shrink-0">
            LIVE // TELEMETRY
          </span>
        )}
      </div>

      {/* Recessed Summary Well */}
      <div className="sf-plate-well flex flex-col gap-3 p-3.5 flex-1 select-none min-h-0">
        {/* Top KPI Telemetry Strip */}
        <div className="grid grid-cols-3 gap-2">
          {/* Power Required */}
          <div
            className="sf-kpi-card"
            style={{ '--kpi-accent': '#f48721' } as React.CSSProperties}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[8.5px] font-mono tracking-[0.16em] text-[#7c8596] uppercase font-bold">Power Load</span>
              <Zap size={11} className="text-[#f48721]" />
            </div>
            <div className="flex items-baseline gap-1 mt-1.5 flex-wrap">
              <span
                className="text-xl font-black text-[#f48721] font-mono leading-none tabular-nums"
                style={{ textShadow: '0 0 10px rgba(244,135,33,0.18)' }}
              >
                {power.main}
              </span>
              <span className="text-[9px] font-bold text-[#7c8596] font-mono uppercase">{power.unit}</span>
              {power.sub && (
                <span className="text-[9px] font-mono text-[#64748b] ml-auto">{power.sub}</span>
              )}
            </div>
          </div>

          {/* Total Machines */}
          <div
            className="sf-kpi-card"
            style={{ '--kpi-accent': '#22c55e' } as React.CSSProperties}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[8.5px] font-mono tracking-[0.16em] text-[#7c8596] uppercase font-bold">Machines</span>
              <Cpu size={11} className="text-[#4ade80]" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-1.5">
              <span className="text-xl font-black text-[#4ade80] font-mono leading-none tabular-nums">
                {totalBuildings.toLocaleString()}
              </span>
              <span className="text-[9px] font-mono text-[#64748b] ml-auto">
                {buildingEntries.length} {buildingEntries.length === 1 ? 'type' : 'types'}
              </span>
            </div>
          </div>

          {/* Raw Intake */}
          <div
            className="sf-kpi-card"
            style={{ '--kpi-accent': '#38bdf8' } as React.CSSProperties}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[8.5px] font-mono tracking-[0.16em] text-[#7c8596] uppercase font-bold">Raw Intake</span>
              <Boxes size={11} className="text-[#38bdf8]" />
            </div>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-xl font-black text-[#38bdf8] font-mono leading-none tabular-nums">
                {Math.round(totalRawRate).toLocaleString()}
              </span>
              <span className="text-[9px] font-mono text-[#7c8596]">/m</span>
              <span className="text-[9px] font-mono text-[#64748b] ml-auto">
                {rawEntries.length} {rawEntries.length === 1 ? 'src' : 'srcs'}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom 2-Column Breakdown: Raw Inputs + Buildings */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 flex-1 min-h-0">
          {/* Raw Inputs */}
          <div className="md:col-span-5 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[8.5px] font-mono tracking-[0.2em] text-[#7c8596] uppercase font-bold">
                Raw Inputs
              </span>
              <span className="text-[8.5px] font-mono text-[#64748b]">
                {rawEntries.length} {rawEntries.length === 1 ? 'resource' : 'resources'}
              </span>
            </div>
            <div className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto pr-1 sf-tscroll">
              {rawEntries.map(([itemId, rate]) => {
                const item = items[itemId];
                const barPct = maxRawRate > 0 ? Math.max(6, (rate / maxRawRate) * 100) : 0;
                return (
                  <div
                    key={itemId}
                    className="sf-plate-subwell relative shrink-0 min-h-[36px] overflow-hidden px-2.5 py-1.5 flex items-center gap-2"
                  >
                    <div className="sf-plate-icon-well w-6 h-6 shrink-0 flex items-center justify-center overflow-hidden">
                      {(item?.imageUrl || itemId) && (
                        <AppImage
                          idKey={itemId}
                          fallbackUrl={item?.imageUrl}
                          alt={item?.name || itemId}
                          className="w-5 h-5 object-contain"
                        />
                      )}
                    </div>
                    <span className="font-semibold text-[11px] text-[#e2e8f0] truncate flex-1">
                      {item?.name || itemId}
                    </span>
                    <span className="font-mono text-[11px] text-[#38bdf8] font-bold shrink-0 tabular-nums">
                      {formatRate(rate, itemId)}
                    </span>
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        bottom: 0,
                        height: '2px',
                        width: `${barPct}%`,
                        background: 'linear-gradient(90deg, #38bdf8, #0284c7)',
                        opacity: 0.75,
                      }}
                    />
                  </div>
                );
              })}
              {rawEntries.length === 0 && (
                <div className="text-xs font-mono text-[#6b7280] py-2">No raw inputs needed</div>
              )}
            </div>
          </div>

          {/* Buildings */}
          <div className="md:col-span-7 flex flex-col min-h-0 md:border-l md:border-[#1e2432] md:pl-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[8.5px] font-mono tracking-[0.2em] text-[#7c8596] uppercase font-bold">
                Buildings Required
              </span>
              <span className="text-[8.5px] font-mono text-[#64748b]">
                {totalBuildings.toLocaleString()} total
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[190px] overflow-y-auto pr-1 sf-tscroll content-start">
              {buildingEntries.map(([machineId, count]) => {
                const machine = machines[machineId];
                const displayCount = isFinite(count) ? Math.ceil(count * 10) / 10 : Math.ceil(count);
                return (
                  <div
                    key={machineId}
                    className="sf-plate-subwell flex items-center gap-2 px-2 py-1.5"
                  >
                    <div className="sf-plate-icon-well w-6 h-6 shrink-0 flex items-center justify-center overflow-hidden">
                      {(machine?.imageUrl || machineId) && (
                        <AppImage
                          idKey={machineId}
                          fallbackUrl={machine?.imageUrl}
                          alt={machine?.name || machineId}
                          className="w-5 h-5 object-contain"
                        />
                      )}
                    </div>
                    <span className="text-[11px] text-[#e2e8f0] font-medium truncate flex-1">
                      {machine?.name || machineId}
                    </span>
                    <span className="font-mono text-[#f48721] font-extrabold text-[11px] shrink-0 tabular-nums">
                      ×{displayCount}
                    </span>
                  </div>
                );
              })}
              {buildingEntries.length === 0 && (
                <div className="text-xs font-mono text-[#6b7280] py-2">No buildings needed</div>
              )}
            </div>
          </div>
        </div>

        {/* Overflow → Sink (whole-machine mode only) */}
        {overflowEntries.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-2 px-2.5 py-2 rounded"
            style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.22)' }}
          >
            <span className="text-[8px] font-mono tracking-[0.2em] uppercase font-bold text-[#22c55e] flex items-center gap-1.5 mr-1">
              <span style={{ width: 6, height: 6, borderRadius: 1, background: '#22c55e' }} />
              Overflow → Sink
            </span>
            {overflowEntries.map(([itemId, rate]) => {
              const item = items[itemId];
              const pts = item?.sinkPoints;
              const ptsPerMin = pts ? pts * rate : null;
              return (
                <div
                  key={itemId}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0d1612] border border-[#22c55e30]"
                >
                  {(item?.imageUrl || itemId) && (
                    <AppImage
                      idKey={itemId}
                      fallbackUrl={item?.imageUrl}
                      alt={item?.name || itemId}
                      className="w-3.5 h-3.5 object-contain shrink-0"
                    />
                  )}
                  <span className="text-[10px] font-semibold text-[#e4e3e0]">{item?.name || itemId}</span>
                  <span className="font-mono text-[10px] font-bold text-[#22c55e]">
                    +{formatRate(rate, itemId)}
                  </span>
                  {ptsPerMin !== null && (
                    <span className="font-mono text-[9px] text-[#6b7280]">
                      ({Math.round(ptsPerMin).toLocaleString()} pts/m)
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
