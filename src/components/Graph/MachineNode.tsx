import { Handle, Position, useReactFlow, useNodeConnections, NodeProps, useUpdateNodeInternals } from '@xyflow/react';
import React, { useEffect } from 'react';
import { FlipHorizontal, Star, Zap } from 'lucide-react';
import { machines } from '../../engine/data';
import { AppImage } from '../Common/AppImage';

interface ManifoldPortProps {
  side: 'left' | 'right';
  accent?: string;
}

/** Metallic intake/discharge pipe-conduit socket collar, rendered only when connected. */
function ManifoldPort({ side, accent = '#38bdf8' }: ManifoldPortProps) {
  return (
    <div
      className={`sf-mn-port ${side === 'left' ? 'sf-mn-port-left' : 'sf-mn-port-right'}`}
      style={{ '--port-accent': accent } as React.CSSProperties}
      aria-hidden="true"
    />
  );
}

interface TerminalChassisProps {
  selected?: boolean;
  tag: string;
  accent: string;
  glow: string;
  itemId: string;
  itemName: string;
  itemImageUrl?: string;
  rate: number;
  hasLeftPort: boolean;
  hasRightPort: boolean;
  portAccent?: string;
}

/** Compact Option 2 armored terminal chassis shared by source and target nodes. */
function TerminalChassis({
  selected,
  tag,
  accent,
  glow,
  itemId,
  itemName,
  itemImageUrl,
  rate,
  hasLeftPort,
  hasRightPort,
  portAccent = '#38bdf8',
}: TerminalChassisProps) {
  const strokeColor = selected ? accent : `${accent}88`;
  return (
    <div
      className={`sf-mn-terminal ${selected ? 'is-selected' : ''}`}
      style={{ '--term-glow': glow } as React.CSSProperties}
    >
      {hasLeftPort && <ManifoldPort side="left" accent={portAccent} />}
      {hasRightPort && <ManifoldPort side="right" accent={portAccent} />}

      <svg className="sf-mn-frame-svg" viewBox="0 0 172 150" fill="none" aria-hidden="true">
        <polygon
          points="9,1 158,1 171,14 171,140 162,149 10,149 1,140 1,9"
          stroke={strokeColor}
          strokeWidth="1.5"
        />
      </svg>

      <div className="sf-mn-terminal-armor">
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: accent, boxShadow: `0 0 6px ${accent}` }}
            />
            <span
              className="font-mono text-[8.5px] font-extrabold tracking-[0.14em] uppercase truncate"
              style={{ color: accent }}
            >
              {tag}
            </span>
          </div>
          <div className="sf-mn-vents shrink-0">
            <span />
            <span />
          </div>
        </div>

        <div className="sf-mn-terminal-bay">
          {itemImageUrl && (
            <AppImage
              idKey={itemId}
              fallbackUrl={itemImageUrl}
              className="w-12 h-12 object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
              alt={itemName}
            />
          )}
        </div>

        <div className="sf-mn-crt !flex-none !px-2 !py-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-bold text-[10.5px] text-slate-100 truncate">{itemName}</span>
            <span className="font-mono text-[11px] font-black tabular-nums shrink-0" style={{ color: accent }}>
              {Number(rate.toFixed(1))}
              <span className="text-[8.5px] text-slate-400 font-semibold">/m</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const MachineNode = React.memo(function MachineNode({ id, data, selected }: NodeProps) {
  const machineInfo = machines[data.machineId as string];
  const machineName =
    machineInfo?.name ||
    (data.machineName as string) ||
    (data.label as string) ||
    (data.machineId as string) ||
    'Machine';
  const machineImageUrl = machineInfo?.imageUrl || (data.machineImageUrl as string | undefined);
  const machineSecondaryImageUrl = data.machineSecondaryImageUrl as string | undefined;
  const machinePowerPerMachine = (data.powerPerMachine as number) ?? machineInfo?.powerUsage ?? 0;
  const machineCount = data.machines as number;
  const totalPower = machinePowerPerMachine * machineCount;
  const { setNodes } = useReactFlow();

  const isFlipped = !!data.isFlipped;
  const updateNodeInternals = useUpdateNodeInternals();

  // Only render pipe/conduit port collars on sides that actually have a connection.
  const targetConnections = useNodeConnections({ id, handleType: 'target' });
  const sourceConnections = useNodeConnections({ id, handleType: 'source' });
  const hasIn = targetConnections.length > 0;
  const hasOut = sourceConnections.length > 0;
  const hasLeftPort = isFlipped ? hasOut : hasIn;
  const hasRightPort = isFlipped ? hasIn : hasOut;

  const diagnosticsStatus = data.diagnosticsStatus as 'idle' | 'starved' | 'clogged' | undefined;
  const diagnosticsSeverity = data.diagnosticsSeverity as 'critical' | 'warning' | 'info' | undefined;

  useEffect(() => {
    updateNodeInternals(id);
  }, [isFlipped, id, updateNodeInternals]);

  const toggleFlip = (e: React.MouseEvent) => {
    e.stopPropagation();
    setNodes((nodes) =>
      nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, isFlipped: !isFlipped } } : n))
    );
  };

  const inputDetails = (data.inputDetails as any[]) || [];
  const outputRatePerMachine = (data.outputRatePerMachine as number) || 0;

  // Source Terminal Chassis (Raw or Imported supply)
  if (data.machineId === 'supplied_input' || data.machineId === 'raw_input') {
    const isImport = data.machineId === 'supplied_input';
    const accent = isImport ? '#2dd4bf' : '#94a3b8';

    return (
      <div className="relative group flex flex-col items-center justify-center">
        <TerminalChassis
          selected={selected}
          tag={isImport ? 'IMPORTED' : 'RAW INPUT'}
          accent={accent}
          glow={isImport ? 'rgba(45, 212, 191, 0.35)' : 'rgba(148, 163, 184, 0.3)'}
          itemId={data.itemId as string}
          itemName={data.item as string}
          itemImageUrl={data.itemImageUrl as string}
          rate={data.rate as number}
          hasLeftPort={isFlipped && hasOut}
          hasRightPort={!isFlipped && hasOut}
          portAccent="#38bdf8"
        />

        <Handle
          key={`source-${isFlipped}`}
          type="source"
          position={isFlipped ? Position.Left : Position.Right}
          className={
            hasOut
              ? 'w-2.5 h-2.5 !bg-[#38bdf8] !border-0 opacity-0 group-hover:opacity-100 transition-opacity z-30'
              : 'w-2 h-2 opacity-0 pointer-events-none'
          }
        />
      </div>
    );
  }

  // Output Terminal Chassis (Product or Byproduct output)
  if (
    data.machineId === 'product_output' ||
    data.machineId === 'byproduct_output' ||
    id.startsWith('product-output') ||
    id.startsWith('byproduct-output')
  ) {
    const isByproduct = data.machineId === 'byproduct_output' || id.startsWith('byproduct-output');
    const accent = isByproduct ? '#a78bfa' : '#38bdf8';

    return (
      <div className="relative group flex flex-col items-center justify-center">
        <Handle
          key={`target-${isFlipped}`}
          type="target"
          position={isFlipped ? Position.Right : Position.Left}
          className={
            hasIn
              ? 'w-2.5 h-2.5 !bg-[#38bdf8] !border-0 opacity-0 group-hover:opacity-100 transition-opacity z-30'
              : 'w-2 h-2 opacity-0 pointer-events-none'
          }
        />

        <TerminalChassis
          selected={selected}
          tag={isByproduct ? 'BYPRODUCT' : 'TARGET OUTPUT'}
          accent={accent}
          glow={isByproduct ? 'rgba(167, 139, 250, 0.42)' : 'rgba(56, 189, 248, 0.45)'}
          itemId={data.itemId as string}
          itemName={data.item as string}
          itemImageUrl={data.itemImageUrl as string}
          rate={data.rate as number}
          hasLeftPort={!isFlipped && hasIn}
          hasRightPort={isFlipped && hasIn}
          portAccent={accent}
        />
      </div>
    );
  }

  const severityClass =
    diagnosticsSeverity === 'critical'
      ? 'is-critical'
      : diagnosticsSeverity === 'warning'
      ? 'is-warning'
      : '';
  const ledColor =
    diagnosticsSeverity === 'critical'
      ? '#ff1744'
      : diagnosticsSeverity === 'warning'
      ? '#ff9100'
      : '#4ade80';

  // Option 2: FICSIT Heavy E-Terminal Chassis (344 x 136)
  return (
    <div className="relative group">
      <Handle
        key={`target-${isFlipped}`}
        type="target"
        position={isFlipped ? Position.Right : Position.Left}
        className={
          hasIn
            ? 'w-2.5 h-2.5 !bg-[#38bdf8] !border-0 opacity-0 group-hover:opacity-100 transition-opacity z-30'
            : 'w-2 h-2 opacity-0 pointer-events-none'
        }
      />

      <div className={`sf-mn-card ${selected ? 'is-selected' : ''} ${isFlipped ? 'is-flipped' : ''} ${severityClass}`}>
        {/* Conditional Pipe / Conduit Manifold Collars */}
        {hasLeftPort && <ManifoldPort side="left" accent={diagnosticsSeverity === 'critical' ? '#ef4444' : '#38bdf8'} />}
        {hasRightPort && <ManifoldPort side="right" accent={diagnosticsSeverity === 'critical' ? '#ef4444' : '#38bdf8'} />}

        {/* Crisp Vector Perimeter Frame matching notched polygon */}
        <svg
          className="sf-mn-frame-svg"
          viewBox="0 0 344 136"
          fill="none"
          style={isFlipped ? { transform: 'scaleX(-1)' } : undefined}
          aria-hidden="true"
        >
          <polygon
            className="sf-mn-frame-outline"
            points="10,1 118,1 128,9 330,9 343,22 343,124 332,135 12,135 1,124 1,10"
          />
          <path d="M1 22 V10 L10 1 H34" stroke="#38bdf8" strokeOpacity="0.6" strokeWidth="2" />
          <path d="M312 135 H332 L343 124 V104" stroke="#38bdf8" strokeOpacity="0.6" strokeWidth="2" />
        </svg>

        <div className="sf-mn-armor">
          {/* Corner Rivets */}
          <span className="w-1.5 h-1.5 rounded-full bg-[#090b10] border border-white/25 absolute top-2 left-2 pointer-events-none" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#090b10] border border-white/25 absolute bottom-2 right-2 pointer-events-none" />

          {/* Left: Louver Vents + Status LED + Full-Fill Machine Chamber */}
          <div className="w-[106px] shrink-0 flex flex-col gap-1">
            <div className="flex items-center justify-between px-1">
              <div className="sf-mn-vents">
                <span />
                <span />
                <span />
              </div>
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: ledColor, boxShadow: `0 0 6px ${ledColor}` }}
                title={diagnosticsStatus ? `Status: ${diagnosticsStatus}` : 'Machine Online'}
              />
            </div>

            <div className="sf-mn-bay">
              {machineImageUrl ? (
                <AppImage
                  idKey={data.machineId as string}
                  fallbackUrl={machineImageUrl}
                  secondaryFallbackUrl={machineSecondaryImageUrl}
                  className="w-[96%] h-[96%] object-contain select-none pointer-events-none filter drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
                  alt={machineName}
                />
              ) : (
                <div className="w-full h-full bg-[#0c1018]" />
              )}

              {data.isAlternate && (
                <span
                  title="Alternate Recipe"
                  className="absolute top-1 left-1 inline-flex items-center justify-center px-1 py-0.5 rounded bg-[#0c131d]/90 border border-[#38bdf8]/40"
                >
                  <Star className="w-2.5 h-2.5 text-[#38bdf8] fill-[#38bdf8]" />
                </span>
              )}

              {diagnosticsStatus && (
                <span
                  className={`absolute bottom-1 left-1 text-[7px] font-mono font-black uppercase px-1 py-px rounded animate-pulse ${
                    diagnosticsStatus === 'starved'
                      ? 'bg-[#ff9100] text-black'
                      : 'bg-[#ff1744] text-white'
                  }`}
                >
                  {diagnosticsStatus}
                </span>
              )}
            </div>
          </div>

          {/* Right: Compact Sunken CRT Terminal + Riveted Nameplate */}
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <div className="sf-mn-crt">
              {/* Top Row: Item Name + Power + Flip */}
              <div className="flex items-center justify-between gap-1.5 border-b border-[#162334] pb-1">
                <span
                  className="font-mono text-[10.5px] font-black tracking-wide text-sky-50 uppercase truncate"
                  title={data.item as string}
                >
                  {data.item as string}
                </span>

                <div className="flex items-center gap-1 shrink-0 relative z-10">
                  <span
                    className="text-[8.5px] font-mono font-bold text-[#38bdf8] tabular-nums flex items-center gap-0.5"
                    title="Total Power Consumption"
                  >
                    <Zap size={8.5} className="text-[#38bdf8]" />
                    {totalPower.toFixed(1)} MW
                  </span>
                  <button
                    type="button"
                    onClick={toggleFlip}
                    className="p-0.5 rounded bg-[#0e1722] border border-[#222f42] text-[#7c8596] hover:text-[#38bdf8] hover:border-[#38bdf8]/50 transition-colors cursor-pointer"
                    title="Flip Machine Direction"
                  >
                    <FlipHorizontal className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>

              {/* Hero Row: Large 54px Output Item Image + Rate Readout */}
              <div className="flex items-center justify-between gap-2 my-auto relative z-10 pt-0.5">
                <div className="w-[54px] h-[54px] shrink-0 rounded-md bg-[radial-gradient(circle_at_50%_48%,rgba(56,189,248,0.16)_0%,rgba(9,13,20,0.88)_80%)] border border-[#1c2b3f] flex items-center justify-center p-1 shadow-[inset_0_1px_4px_rgba(0,0,0,0.85)]">
                  {data.itemImageUrl && (
                    <AppImage
                      idKey={data.itemId as string}
                      fallbackUrl={data.itemImageUrl as string}
                      className="w-full h-full object-contain filter drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]"
                      alt={data.item as string}
                    />
                  )}
                </div>

                <div className="flex-1 flex flex-col items-end justify-center min-w-0">
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-[24px] font-black font-mono text-white tabular-nums leading-none">
                      {(data.rate as number).toFixed(1)}
                    </span>
                    <span className="text-[10.5px] font-mono font-bold text-[#38bdf8]">/min</span>
                  </div>

                  {((data.clockSpeed !== undefined && data.clockSpeed !== 100) || data.somerslooped) && (
                    <div className="flex items-center gap-1 mt-1">
                      {data.clockSpeed !== undefined && data.clockSpeed !== 100 && (
                        <span
                          className={`px-1 py-px rounded text-[7.5px] border font-mono font-bold ${
                            (data.clockSpeed as number) < 100
                              ? 'bg-green-500/15 text-green-400 border-green-500/35'
                              : 'bg-yellow-500/15 text-yellow-400 border-yellow-500/35'
                          }`}
                        >
                          {data.clockSpeed as number}%
                        </span>
                      )}
                      {data.somerslooped && (
                        <span
                          className="px-1 py-px rounded text-[7.5px] bg-purple-500/20 text-purple-300 border border-purple-500/40 font-mono font-bold"
                          title="Somerslooped: 2x Productivity"
                        >
                          2x
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Stamped Nameplate */}
            <div className="sf-mn-plate-foot">
              <span className="text-[9px] font-mono font-extrabold tracking-[0.14em] text-slate-300 uppercase truncate">
                {machineName}
              </span>
              <span className="text-[11px] font-mono font-black text-[#4ade80] tabular-nums shrink-0 leading-none">
                ×{Math.ceil(machineCount * 10) / 10}
              </span>
            </div>
          </div>
        </div>
      </div>

      <Handle
        key={`source-${isFlipped}`}
        type="source"
        position={isFlipped ? Position.Left : Position.Right}
        className={
          hasOut
            ? 'w-2.5 h-2.5 !bg-[#38bdf8] !border-0 opacity-0 group-hover:opacity-100 transition-opacity z-30'
            : 'w-2 h-2 opacity-0 pointer-events-none'
        }
      />

      {/* Machined Gunmetal Hover Diagnostic Tooltip */}
      <div className="sf-machine-tooltip whitespace-nowrap min-w-[290px] z-50">
        <div className="sf-plate-head">
          <div className="flex items-center gap-2">
            <span className="ib-plate-hazard w-2.5 h-2.5" aria-hidden="true" />
            <span className="text-[9.5px] font-mono font-extrabold tracking-[0.14em] text-[#38bdf8] uppercase">
              FICSIT // DIAGNOSTIC SHEET
            </span>
          </div>
          <span className="text-[9.5px] font-mono font-extrabold text-[#4ade80]">
            ×{Number(machineCount.toFixed(2))}
          </span>
        </div>

        <div className="sf-plate-well p-3 flex flex-col gap-2.5">
          <div className="text-[11px] font-bold text-[#f1f5f9] uppercase tracking-wide border-b border-[#1e2432] pb-1.5">
            {machineName} Array
          </div>

          <div className="flex flex-col gap-1.5">
            {inputDetails.length > 0 &&
              inputDetails.map((inp: any, idx: number) => (
                <div key={idx} className="flex items-center gap-2 font-mono text-[10.5px]">
                  <span className="text-[#38bdf8] font-bold w-7 text-center shrink-0 border-r border-[#1e2432] pr-1">
                    IN
                  </span>
                  {inp.imageUrl && (
                    <AppImage
                      idKey={inp.itemId}
                      fallbackUrl={inp.imageUrl}
                      className="w-3.5 h-3.5 object-contain shrink-0"
                      alt={inp.name}
                    />
                  )}
                  <span className="text-[#94a3b8] flex-grow truncate max-w-[120px]">{inp.name}</span>
                  <span className="text-[#f1f5f9] shrink-0 text-right font-bold ml-2">
                    {Number(inp.ratePerMachine.toFixed(1))}/m{' '}
                    <span className="text-[9px] text-[#64748b] font-normal">
                      (Total: {Number((inp.ratePerMachine * machineCount).toFixed(1))}/m)
                    </span>
                  </span>
                </div>
              ))}

            {outputRatePerMachine > 0 && (
              <div className="flex items-center gap-2 font-mono text-[10.5px]">
                <span className="text-[#38bdf8] font-bold w-7 text-center shrink-0 border-r border-[#1e2432] pr-1">
                  OUT
                </span>
                {data.itemImageUrl && (
                  <AppImage
                    idKey={data.itemId as string}
                    fallbackUrl={data.itemImageUrl as string}
                    className="w-3.5 h-3.5 object-contain shrink-0"
                    alt={data.item as string}
                  />
                )}
                <span className="text-[#94a3b8] flex-grow truncate max-w-[120px]">
                  {data.item as string}
                </span>
                <span className="text-[#38bdf8] shrink-0 text-right font-bold ml-2">
                  {Number(outputRatePerMachine.toFixed(1))}/m{' '}
                  <span className="text-[9px] text-[#64748b] font-normal">
                    (Total: {Number((outputRatePerMachine * machineCount).toFixed(1))}/m)
                  </span>
                </span>
              </div>
            )}

            {((data.byproductDetails as any[]) || []).length > 0 &&
              (data.byproductDetails as any[]).map((bp: any, idx: number) => (
                <div key={`bp-${idx}`} className="flex items-center gap-2 font-mono text-[10.5px]">
                  <span className="text-[#a78bfa] font-bold w-7 text-center shrink-0 border-r border-[#1e2432] pr-1">
                    OUT
                  </span>
                  {bp.imageUrl && (
                    <AppImage
                      idKey={bp.itemId}
                      fallbackUrl={bp.imageUrl}
                      className="w-3.5 h-3.5 object-contain shrink-0"
                      alt={bp.name}
                    />
                  )}
                  <span className="text-[#94a3b8] flex-grow truncate max-w-[120px]">{bp.name}</span>
                  <span className="text-[#a78bfa] shrink-0 text-right font-bold ml-2">
                    {Number(bp.ratePerMachine.toFixed(1))}/m{' '}
                    <span className="text-[9px] text-[#64748b] font-normal">
                      (Total: {Number((bp.ratePerMachine * machineCount).toFixed(1))}/m)
                    </span>
                  </span>
                </div>
              ))}
          </div>

          <div className="border-t border-[#1e2432] pt-2 flex flex-col gap-1 text-[9.5px] font-mono">
            <div className="flex justify-between">
              <span className="text-[#64748b]">CLOCK SPEED:</span>
              <span className="text-[#fbbf24] font-bold">{(data.clockSpeed as number) ?? 100}%</span>
            </div>
            {data.somerslooped && (
              <div className="flex justify-between items-center">
                <span className="text-[#64748b]">ALIEN BOOSTER:</span>
                <span className="text-purple-400 font-bold shrink-0">Somersloop Active (2x)</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#64748b]">POWER PER MACHINE:</span>
              <span className="text-[#f1f5f9] font-bold">
                {Number(machinePowerPerMachine.toFixed(2))} MW
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748b]">TOTAL ARRAY POWER:</span>
              <span className="text-[#38bdf8] font-bold">{Number(totalPower.toFixed(2))} MW</span>
            </div>
          </div>

          <div className="border-t border-[#1e2432] pt-2 text-[8.5px] font-mono text-[#64748b] leading-tight">
            Logistics stream capacity required:{' '}
            <span className="text-[#cbd5e1] font-bold">
              {Number((outputRatePerMachine * machineCount).toFixed(1))}/min
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
