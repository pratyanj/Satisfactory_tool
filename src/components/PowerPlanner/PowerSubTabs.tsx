import React from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Database,
  Flame,
  ListTree,
  Network,
  Radiation,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { Edge, Node } from '@xyflow/react';
import { isFluidItem, items } from '../../engine/data';
import type {
  FuelOptimizationResult,
  NuclearPlannerResult,
  PowerFuelType,
  PowerOptimizeGoal,
  PowerPlanResult,
  PowerSimulationResult,
  SavePowerAnalysisResult,
  SimulationSpikeEvent,
} from '../../types/power';
import { AppImage } from '../Common/AppImage';
import { CustomSelect } from '../Common/CustomSelect';
import { FactoryGraph } from '../Graph/FactoryGraph';
import { TreeList } from '../Planner/TreeList';
import {
  MachinedNumberField,
  PowerKpiCard,
  formatMinutes,
  formatPower,
  parseNumber,
  resolveFuelGeneratorImageSpec,
} from './PowerPrimitives';

const OPTIMIZE_GOAL_OPTIONS: { value: PowerOptimizeGoal; label: string }[] = [
  { value: 'balanced', label: 'Balanced' },
  { value: 'lowest_oil', label: 'Lowest Oil Usage' },
  { value: 'lowest_sulfur', label: 'Lowest Sulfur Usage' },
  { value: 'highest_density', label: 'Highest Power Density' },
  { value: 'lowest_startup_power', label: 'Lowest Startup Load' },
];

const FUEL_ITEM_BY_STRATEGY: Record<PowerFuelType, string | null> = {
  biomass: 'solid_biofuel',
  coal: 'coal',
  fuel: 'fuel',
  turbofuel: 'turbofuel',
  rocket_fuel: 'rocket_fuel',
  ionized_fuel: 'ionized_fuel',
  nuclear: 'uranium_fuel_rod',
  geothermal: null,
};

interface PlannerViewTabProps {
  plan: PowerPlanResult;
  powerGraph: { nodes: Node[]; edges: Edge[] };
  beltId: string;
  plannerView: 'graph' | 'tree';
  onPlannerViewChange: (view: 'graph' | 'tree') => void;
}

export function PlannerViewTab({
  plan,
  powerGraph,
  beltId,
  plannerView,
  onPlannerViewChange,
}: PlannerViewTabProps) {
  const fuelItem = plan.fuelItemId ? items[plan.fuelItemId] : null;
  const activeResources = Object.entries(plan.rawResourceInputs).filter(([, rate]) => rate > 0.001);

  return (
    <div className="sf-plate">
      <div className="sf-plate-head flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="sf-plate-head-title truncate">FICSIT // Supply Chain &amp; Flow Graph</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="sf-plate-subwell px-2.5 py-1 flex items-center gap-2">
            {fuelItem ? (
              <div className="sf-power-icon-lit w-5 h-5 p-0.5">
                <AppImage
                  idKey={plan.fuelItemId || undefined}
                  fallbackUrl={fuelItem.imageUrl}
                  alt={fuelItem.name}
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <Flame size={12} className="text-[#f48721]" />
            )}
            <span className="text-[10px] font-mono text-[#7c8596] uppercase">Fuel:</span>
            <span className="text-[11px] font-mono font-bold text-white tabular-nums">
              {fuelItem ? `${fuelItem.name} ${plan.fuelRatePerMin.toFixed(1)}/m` : 'Geothermal'}
            </span>
          </div>

          <div className="flex items-center gap-1 bg-[#080a0f] border border-[#1d2331] rounded-[6px] p-1">
            <button
              type="button"
              onClick={() => onPlannerViewChange('graph')}
              className={`sf-bar-btn ${plannerView === 'graph' ? 'sf-bar-btn--orange' : ''}`}
            >
              <Network size={12} />
              <span>Graph View</span>
            </button>
            <button
              type="button"
              onClick={() => onPlannerViewChange('tree')}
              className={`sf-bar-btn ${plannerView === 'tree' ? 'sf-bar-btn--orange' : ''}`}
            >
              <ListTree size={12} />
              <span>Tree View</span>
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width Raw Resource Extraction Strip */}
      <div className="sf-plate-well p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#7c8596] font-bold">
            Raw Resource Inputs (/min)
          </span>
          <span className="text-[9px] font-mono text-[#64748b] font-bold uppercase">
            {activeResources.length} active {activeResources.length === 1 ? 'stream' : 'streams'}
          </span>
        </div>

        {activeResources.length === 0 ? (
          <div className="sf-plate-subwell px-3 py-2 text-xs font-mono text-[#7c8596]">
            No raw resource extraction required for this fuel profile.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
            {activeResources.map(([itemId, rate]) => {
              const item = items[itemId];
              const isFluid = isFluidItem(itemId);
              return (
                <div
                  key={itemId}
                  className="sf-plate-subwell px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="sf-power-icon-lit w-7 h-7 p-0.5">
                      <AppImage
                        idKey={itemId}
                        fallbackUrl={item?.imageUrl}
                        alt={item?.name || itemId}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#e2e8f0] truncate">
                      {item?.name || itemId}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-mono font-black tabular-nums shrink-0 ${
                      isFluid ? 'text-[#38bdf8]' : 'text-[#f1f5f9]'
                    }`}
                  >
                    {rate.toFixed(1)}
                    <span className="text-[9px] text-[#64748b] ml-0.5">
                      {isFluid ? 'm³/m' : '/m'}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Solver Warnings */}
      {plan.warnings.length > 0 && (
        <div className="sf-plate-well p-3 border border-[#f48721]/45 bg-[#24160c]/90 flex items-start gap-2.5">
          <AlertTriangle size={15} className="text-[#f48721] shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1 text-xs font-mono text-[#ffd8b5]">
            {plan.warnings.map((warning) => (
              <div key={warning}>{warning}</div>
            ))}
          </div>
        </div>
      )}

      {/* Full-Width Graph / Tree Viewport */}
      {plannerView === 'graph' ? (
        <div className="sf-plate-well p-1.5">
          <div className="h-[640px] rounded-[5px] overflow-hidden border border-[#1d2331] bg-[#080a0f]">
            <FactoryGraph
              initialNodes={powerGraph.nodes}
              initialEdges={powerGraph.edges}
              beltId={beltId || 'mk1'}
            />
          </div>
        </div>
      ) : (
        plan.fuelChainRoot &&
        plan.fuelChainSummary && (
          <div className="sf-plate-well p-1.5">
            <div className="rounded-[5px] overflow-hidden border border-[#1d2331] bg-[#080a0f]">
              <TreeList rootNode={plan.fuelChainRoot} summary={plan.fuelChainSummary} />
            </div>
          </div>
        )
      )}
    </div>
  );
}

interface OptimizerTabProps {
  optimizeFor: PowerOptimizeGoal;
  onOptimizeForChange: (goal: PowerOptimizeGoal) => void;
  optimizer: FuelOptimizationResult;
  activeFuelType: PowerFuelType;
  onSelectFuel: (fuelType: PowerFuelType) => void;
}

export function OptimizerTab({
  optimizeFor,
  onOptimizeForChange,
  optimizer,
  activeFuelType,
  onSelectFuel,
}: OptimizerTabProps) {
  return (
    <div className="sf-plate">
      <div className="sf-plate-head">
        <div className="flex items-center gap-2.5">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="sf-plate-head-title">FICSIT // Fuel Strategy Optimizer</span>
        </div>
        <span className="text-[9.5px] font-mono text-[#7c8596] uppercase font-bold">
          {optimizer.strategies.length} Profiles Evaluated
        </span>
      </div>

      <div className="sf-plate-well p-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles size={13} className="text-[#f48721]" />
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#7c8596] font-bold">
              Optimization Objective
            </span>
          </div>
          <div className="w-full sm:w-64">
            <CustomSelect
              value={optimizeFor}
              onChange={(val) => onOptimizeForChange(val as PowerOptimizeGoal)}
              options={OPTIMIZE_GOAL_OPTIONS}
            />
          </div>
        </div>

        <div
          className="sf-plate-subwell px-3 py-2.5 flex items-center gap-2.5 border-l-2"
          style={{ borderLeftColor: '#f48721' }}
        >
          <span className="text-[9px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[#f48721]/18 border border-[#f48721]/40 text-[#f48721] shrink-0">
            Recommended
          </span>
          <span className="text-xs font-mono text-[#e2e8f0]">{optimizer.recommendation}</span>
        </div>
      </div>

      <div className="sf-plate-well overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left font-mono">
            <thead>
              <tr className="bg-[#080a0f] text-[#7c8596] text-[10px] uppercase tracking-wider border-b border-[#1d2331]">
                <th className="py-2.5 px-3">Fuel Profile</th>
                <th className="py-2.5 px-3 text-right">Power</th>
                <th className="py-2.5 px-3 text-right">Oil/min</th>
                <th className="py-2.5 px-3 text-right">Sulfur/min</th>
                <th className="py-2.5 px-3 text-right">Machines</th>
                <th className="py-2.5 px-3 text-right">Startup MW</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {optimizer.strategies.map((strategy) => {
                const isBest = optimizer.best?.fuelType === strategy.fuelType;
                const isSelected = activeFuelType === strategy.fuelType;
                const fuelItemId = FUEL_ITEM_BY_STRATEGY[strategy.fuelType];
                const fuelGenImg = resolveFuelGeneratorImageSpec(strategy.fuelType);
                return (
                  <tr
                    key={strategy.fuelType}
                    className={`border-b border-[#19202e] transition-colors ${
                      isBest
                        ? 'bg-[#f48721]/8 hover:bg-[#f48721]/14'
                        : 'hover:bg-[#141a26]'
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="sf-power-icon-lit w-7 h-7 p-0.5">
                          <AppImage
                            idKey={fuelItemId || fuelGenImg.idKey}
                            fallbackUrl={(fuelItemId && items[fuelItemId]?.imageUrl) || fuelGenImg.fallbackUrl}
                            secondaryFallbackUrl={fuelGenImg.secondaryFallbackUrl}
                            alt={strategy.label}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <span className="font-bold text-white">{strategy.fuelType}</span>
                        {isBest && (
                          <span className="text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded bg-[#f48721] text-[#080a0f]">
                            Best
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-white font-bold tabular-nums">
                      {formatPower(strategy.plannedPowerMW)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#cbd5e1] tabular-nums">
                      {strategy.oilPerMin.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#cbd5e1] tabular-nums">
                      {strategy.sulfurPerMin.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#4ade80] font-bold tabular-nums">
                      {strategy.machineCount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#f48721] tabular-nums">
                      {strategy.startupPowerMW.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectFuel(strategy.fuelType)}
                        disabled={isSelected}
                        className={`sf-bar-btn text-[9px] py-1 px-2.5 ${
                          isSelected ? 'sf-bar-btn--orange' : ''
                        }`}
                      >
                        {isSelected ? 'Active' : 'Use Fuel'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface SimulationTabProps {
  simulationDuration: number;
  onDurationChange: (val: number) => void;
  simulationBaselineMW: number;
  onBaselineChange: (val: number) => void;
  fuelStarvationAtMinute: number | '';
  onFuelStarvationChange: (val: number | '') => void;
  batteryCount: number;
  onBatteryCountChange: (val: number) => void;
  batteryStoredMWh: number;
  onBatteryStoredChange: (val: number) => void;
  batteryOutputMWPerUnit: number;
  onBatteryOutputChange: (val: number) => void;
  spikes: SimulationSpikeEvent[];
  simulation: PowerSimulationResult;
}

function SimulationTelemetryChart({ simulation }: { simulation: PowerSimulationResult }) {
  const points = simulation.timeline;
  if (points.length < 2) return null;

  const width = 920;
  const height = 160;
  const padX = 12;
  const padY = 14;
  const maxVal =
    Math.max(1, ...points.map((pt) => Math.max(pt.productionMW, pt.consumptionMW))) * 1.08;

  const toX = (idx: number) => padX + (idx / (points.length - 1)) * (width - padX * 2);
  const toY = (val: number) =>
    height - padY - (Math.max(0, val) / maxVal) * (height - padY * 2);

  const prodPath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${toX(idx).toFixed(1)},${toY(pt.productionMW).toFixed(1)}`)
    .join(' ');
  const usePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${toX(idx).toFixed(1)},${toY(pt.consumptionMW).toFixed(1)}`)
    .join(' ');

  return (
    <div className="sf-plate-well p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#7c8596] font-bold flex items-center gap-1.5">
          <Activity size={12} className="text-[#38bdf8]" />
          Grid Load vs Generation Waveform
        </span>
        <div className="flex items-center gap-3 text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-[#38bdf8]">
            <span className="w-2.5 h-0.5 bg-[#38bdf8] inline-block" /> Production
          </span>
          <span className="flex items-center gap-1.5 text-[#f48721]">
            <span className="w-2.5 h-0.5 bg-[#f48721] inline-block" /> Consumption
          </span>
          {simulation.blackoutMinute !== null && (
            <span className="flex items-center gap-1.5 text-[#ef4444]">
              <span className="w-2 h-2 rounded-full bg-[#ef4444] inline-block" /> Blackout
            </span>
          )}
        </div>
      </div>

      <div className="bg-[#080a0f] border border-[#1d2331] rounded-[5px] p-2">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 overflow-visible">
          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = padY + ratio * (height - padY * 2);
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#182030"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
            );
          })}
          {points.map((pt, idx) =>
            pt.blackout ? (
              <circle
                key={`bo-${pt.minute}`}
                cx={toX(idx)}
                cy={toY(pt.consumptionMW)}
                r={3.2}
                fill="#ef4444"
              />
            ) : null,
          )}
          <path d={prodPath} fill="none" stroke="#38bdf8" strokeWidth={2} />
          <path d={usePath} fill="none" stroke="#f48721" strokeWidth={2} />
        </svg>
      </div>
    </div>
  );
}

export function SimulationTab({
  simulationDuration,
  onDurationChange,
  simulationBaselineMW,
  onBaselineChange,
  fuelStarvationAtMinute,
  onFuelStarvationChange,
  batteryCount,
  onBatteryCountChange,
  batteryStoredMWh,
  onBatteryStoredChange,
  batteryOutputMWPerUnit,
  onBatteryOutputChange,
  spikes,
  simulation,
}: SimulationTabProps) {
  return (
    <div className="sf-plate">
      <div className="sf-plate-head">
        <div className="flex items-center gap-2.5">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="sf-plate-head-title">FICSIT // Grid Load &amp; Battery Simulation</span>
        </div>
        <span
          className={`text-[9px] font-mono font-black uppercase px-2 py-0.5 rounded border ${
            simulation.blackoutMinute === null
              ? 'text-[#4ade80] bg-[#4ade80]/12 border-[#4ade80]/35'
              : 'text-[#ef4444] bg-[#ef4444]/15 border-[#ef4444]/40'
          }`}
        >
          {simulation.blackoutMinute === null ? 'Grid Stable' : `Blackout @${simulation.blackoutMinute}m`}
        </span>
      </div>

      {/* Parameters Deck */}
      <div className="sf-plate-well p-3 flex flex-col gap-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <MachinedNumberField
            label="Duration (min)"
            min={1}
            unit="min"
            value={simulationDuration}
            onChange={(raw) => onDurationChange(parseNumber(raw, simulationDuration))}
          />
          <MachinedNumberField
            label="Baseline Load (MW)"
            min={0}
            unit="MW"
            accentValue
            value={simulationBaselineMW}
            onChange={(raw) => onBaselineChange(parseNumber(raw, simulationBaselineMW))}
          />
          <MachinedNumberField
            label="Fuel Starvation Min"
            min={0}
            unit="min"
            hint={fuelStarvationAtMinute === '' ? 'Disabled' : `Cut @${fuelStarvationAtMinute}m`}
            value={fuelStarvationAtMinute}
            onChange={(raw) => onFuelStarvationChange(raw === '' ? '' : parseNumber(raw, 0))}
          />
        </div>

        <div className="flex items-center gap-2 pt-1 border-t border-[#19202e]">
          <div className="sf-power-icon-lit w-6 h-6 p-0.5">
            <AppImage idKey="power_storage_mk1" alt="Power Storage" className="w-full h-full object-contain" />
          </div>
          <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#7c8596] font-bold">
            Battery Storage Reserve Bank
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <MachinedNumberField
            label="Battery Count"
            min={0}
            unit="units"
            value={batteryCount}
            onChange={(raw) => onBatteryCountChange(parseNumber(raw, batteryCount))}
          />
          <MachinedNumberField
            label="Battery Stored"
            min={0}
            unit="MWh"
            value={batteryStoredMWh}
            onChange={(raw) => onBatteryStoredChange(parseNumber(raw, batteryStoredMWh))}
          />
          <MachinedNumberField
            label="Output / Unit"
            min={0}
            unit="MW"
            value={batteryOutputMWPerUnit}
            onChange={(raw) => onBatteryOutputChange(parseNumber(raw, batteryOutputMWPerUnit))}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#19202e]">
          <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#64748b] font-bold flex items-center gap-1">
            <BatteryCharging size={12} className="text-[#f48721]" />
            Spike Events:
          </span>
          {spikes.map((spike) => (
            <span
              key={`${spike.label}-${spike.startMinute}`}
              className="sf-plate-subwell px-2.5 py-1 text-[10px] font-mono text-[#d0d6e2]"
            >
              {spike.label}{' '}
              <span className="text-[#f48721] font-bold">+{spike.deltaMW}MW</span>{' '}
              <span className="text-[#64748b]">@{spike.startMinute}m</span>
            </span>
          ))}
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="sf-plate-well p-3 grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <PowerKpiCard
          label="Minimum Reserve"
          value={`${simulation.minimumReserveMW.toFixed(1)} MW`}
          accent={simulation.minimumReserveMW < 0 ? '#ef4444' : '#38bdf8'}
          valueColor={simulation.minimumReserveMW < 0 ? '#ef4444' : '#f8fafc'}
        />
        <PowerKpiCard
          label="Blackout"
          value={simulation.blackoutMinute === null ? 'No' : `Minute ${simulation.blackoutMinute}`}
          accent={simulation.blackoutMinute === null ? '#4ade80' : '#ef4444'}
          valueColor={simulation.blackoutMinute === null ? '#4ade80' : '#ef4444'}
        />
        <PowerKpiCard
          label="Survived"
          value={`${simulation.survivedDurationMinutes} min`}
          accent="#f48721"
        />
      </div>

      <SimulationTelemetryChart simulation={simulation} />

      <div className="sf-plate-well overflow-hidden">
        <div className="max-h-56 overflow-y-auto sf-tscroll">
          <table className="w-full text-xs font-mono">
            <thead className="sticky top-0 bg-[#080a0f] z-10">
              <tr className="text-[#7c8596] text-[10px] uppercase border-b border-[#1d2331]">
                <th className="py-2 px-2 text-center">Min</th>
                <th className="py-2 px-2 text-center">Prod</th>
                <th className="py-2 px-2 text-center">Use</th>
                <th className="py-2 px-2 text-center">Reserve</th>
                <th className="py-2 px-2 text-center">Battery Out</th>
              </tr>
            </thead>
            <tbody>
              {simulation.timeline.map((point) => (
                <tr
                  key={point.minute}
                  className={`border-b border-[#171d29] tabular-nums ${
                    point.blackout ? 'bg-[#3a1317]/80' : 'hover:bg-[#131823]'
                  }`}
                >
                  <td className="py-1.5 px-2 text-center text-[#94a3b8]">{point.minute}</td>
                  <td className="py-1.5 px-2 text-center text-[#38bdf8]">{Math.round(point.productionMW)}</td>
                  <td className="py-1.5 px-2 text-center text-[#e2e8f0]">{Math.round(point.consumptionMW)}</td>
                  <td
                    className={`py-1.5 px-2 text-center font-bold ${
                      point.reserveMW < 0 ? 'text-[#ef4444]' : 'text-[#4ade80]'
                    }`}
                  >
                    {Math.round(point.reserveMW)}
                  </td>
                  <td className="py-1.5 px-2 text-center text-[#f48721]">{Math.round(point.batteryOutputMW)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function NuclearTab({ nuclearPlan }: { nuclearPlan: NuclearPlannerResult }) {
  const reactorImg = resolveFuelGeneratorImageSpec('nuclear', 'nuclear_power_plant');

  return (
    <div className="sf-plate">
      <div className="sf-plate-head">
        <div className="flex items-center gap-2.5">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="sf-plate-head-title">FICSIT // Uranium Fission Telemetry</span>
        </div>
        <div className="sf-plate-subwell px-2.5 py-1 flex items-center gap-2">
          <div className="sf-power-icon-lit w-5 h-5 p-0.5">
            <AppImage
              idKey="uranium_fuel_rod"
              fallbackUrl={items.uranium_fuel_rod?.imageUrl}
              alt="Uranium Fuel Rod"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-[11px] font-mono font-bold text-[#4ade80] tabular-nums">
            {nuclearPlan.plan.fuelRatePerMin.toFixed(2)} rods/m
          </span>
        </div>
      </div>

      <div className="sf-plate-well p-3 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div className="sf-power-hero-chamber w-14 h-14 p-1.5 shrink-0">
            <AppImage
              idKey={reactorImg.idKey}
              fallbackUrl={reactorImg.fallbackUrl}
              secondaryFallbackUrl={reactorImg.secondaryFallbackUrl}
              alt="Nuclear Power Plant"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <Radiation size={14} className="text-[#4ade80]" />
              <span className="text-sm font-black text-white">Nuclear Reactor Waste &amp; Storage Demand</span>
            </div>
            <p className="text-xs font-mono text-[#7c8596] mt-0.5">
              Calculated for {nuclearPlan.plan.generatorCount.toLocaleString()}× Nuclear Power Plants
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <PowerKpiCard label="Nuclear Output" value={formatPower(nuclearPlan.plan.plannedPowerMW)} accent="#38bdf8" />
          <PowerKpiCard
            label="Plants"
            value={nuclearPlan.plan.generatorCount.toLocaleString()}
            sublabel={`${nuclearPlan.plan.perGeneratorPowerMW.toFixed(0)} MW per reactor`}
            accent="#4ade80"
            valueColor="#4ade80"
          />
          <PowerKpiCard
            label="Uranium Waste"
            value={`${nuclearPlan.uraniumWastePerMin.toFixed(1)}/min`}
            accent="#f48721"
            valueColor="#f48721"
            badge={
              <div className="sf-power-icon-lit w-5 h-5 p-0.5">
                <AppImage
                  idKey="uranium_waste"
                  fallbackUrl={items.uranium_waste?.imageUrl}
                  alt="Uranium Waste"
                  className="w-full h-full object-contain"
                />
              </div>
            }
          />
          <PowerKpiCard
            label="Storage Demand"
            value={`${nuclearPlan.industrialContainersPerHour.toFixed(2)} ISC/hour`}
            accent="#a78bfa"
          />
        </div>
      </div>

      <div className="sf-plate-well p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="sf-power-icon-lit w-8 h-8 p-1">
            <AppImage
              idKey="uranium_waste"
              fallbackUrl={items.uranium_waste?.imageUrl}
              alt="Uranium Waste"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-xs font-mono text-[#d0d6e2]">
            Current storage fill estimate (120 industrial containers):
          </span>
        </div>
        <span className="text-sm font-mono font-black text-[#f48721] tabular-nums shrink-0">
          {nuclearPlan.timeToFillCurrentStorageMinutes === null
            ? '-'
            : formatMinutes(nuclearPlan.timeToFillCurrentStorageMinutes)}
        </span>
      </div>
    </div>
  );
}

const PRIORITY_STYLES = {
  critical: {
    badge: 'text-[#ef4444] bg-[#ef4444]/15 border-[#ef4444]/40',
    border: '#ef4444',
  },
  warning: {
    badge: 'text-[#f48721] bg-[#f48721]/15 border-[#f48721]/40',
    border: '#f48721',
  },
  info: {
    badge: 'text-[#38bdf8] bg-[#38bdf8]/15 border-[#38bdf8]/40',
    border: '#38bdf8',
  },
} as const;

export function SaveAnalyzerTab({ saveAnalysis }: { saveAnalysis: SavePowerAnalysisResult | null }) {
  return (
    <div className="sf-plate">
      <div className="sf-plate-head">
        <div className="flex items-center gap-2.5">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="sf-plate-head-title">FICSIT // Save Grid Analyzer</span>
        </div>
        <span className="text-[9px] font-mono uppercase font-bold text-[#7c8596]">
          {saveAnalysis ? `Health ${saveAnalysis.healthScore}/100` : 'Standby'}
        </span>
      </div>

      {!saveAnalysis ? (
        <div className="sf-plate-well p-8 flex flex-col items-center justify-center text-center gap-3">
          <div className="sf-power-icon-lit w-12 h-12">
            <Database size={22} className="text-[#94a3b8]" />
          </div>
          <div className="text-xs font-mono uppercase tracking-[0.18em] text-[#94a3b8] font-bold">
            No Save Telemetry Loaded
          </div>
          <p className="text-xs font-mono text-[#64748b] max-w-md">
            No parsed save loaded. Upload a save in <span className="text-[#e2e8f0]">Save Game Map</span> or{' '}
            <span className="text-[#e2e8f0]">Diagnostics</span> to run real grid analysis.
          </p>
        </div>
      ) : (
        <>
          <div className="sf-plate-well p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <PowerKpiCard label="Production" value={formatPower(saveAnalysis.productionMW)} accent="#38bdf8" />
            <PowerKpiCard label="Consumption" value={formatPower(saveAnalysis.consumptionMW)} accent="#f48721" />
            <PowerKpiCard
              label="Reserve"
              value={formatPower(saveAnalysis.reserveMW)}
              accent={saveAnalysis.reserveMW < 0 ? '#ef4444' : '#4ade80'}
              valueColor={saveAnalysis.reserveMW < 0 ? '#ef4444' : '#4ade80'}
            />
            <PowerKpiCard
              label="Health Score"
              value={`${saveAnalysis.healthScore}/100`}
              accent="#f48721"
              valueColor="#f48721"
              badge={<Zap size={12} className="text-[#f48721]" />}
            />
          </div>

          <div className="sf-plate-well p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#7c8596] font-bold">
                Grid Stability Index
              </span>
              <span className="text-xs font-mono font-black text-white tabular-nums">
                {saveAnalysis.gridStability}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#080a0f] border border-[#1d2331] overflow-hidden p-0.5">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(0, Math.min(100, saveAnalysis.gridStability))}%`,
                  background:
                    saveAnalysis.gridStability >= 75
                      ? 'linear-gradient(90deg, #22c55e, #4ade80)'
                      : saveAnalysis.gridStability >= 40
                        ? 'linear-gradient(90deg, #d97706, #f48721)'
                        : 'linear-gradient(90deg, #b91c1c, #ef4444)',
                }}
              />
            </div>
          </div>

          <div className="sf-plate-well p-3 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert size={13} className="text-[#f48721]" />
              <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#7c8596] font-bold">
                Diagnostics &amp; Recommendations ({saveAnalysis.recommendations.length})
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {saveAnalysis.recommendations.map((recommendation) => {
                const style = PRIORITY_STYLES[recommendation.priority];
                return (
                  <div
                    key={recommendation.id}
                    className="sf-plate-subwell px-3 py-2 flex items-start gap-2.5 border-l-2"
                    style={{ borderLeftColor: style.border }}
                  >
                    <span
                      className={`uppercase text-[9px] font-mono font-black px-1.5 py-0.5 rounded border shrink-0 mt-0.5 ${style.badge}`}
                    >
                      {recommendation.priority}
                    </span>
                    <span className="text-xs font-mono text-[#d0d6e2] leading-relaxed">
                      {recommendation.message}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
