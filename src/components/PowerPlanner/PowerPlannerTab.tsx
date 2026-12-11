import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Database,
  Network,
  Radiation,
  Zap,
} from 'lucide-react';
import type { ParsedSave } from '../../types/save';
import type {
  PowerOptimizeGoal,
  PowerPlannerInput,
  SimulationSpikeEvent,
} from '../../types/power';
import { planPower } from '../../engine/power/planner/powerPlanner';
import { optimizeFuelStrategies } from '../../engine/power/optimization/fuelOptimizer';
import { simulatePowerGrid } from '../../engine/power/simulation/powerSimulation';
import { planNuclearPower } from '../../engine/power/nuclear/nuclearPlanner';
import { analyzeSavePowerGrid } from '../../engine/power/analyzer/savePowerAnalyzer';
import { mapPowerPlanToGraph } from '../../engine/power/planner/powerGraphMapper';
import { AppImage } from '../Common/AppImage';
import { PowerControlsPanel } from './PowerControlsPanel';
import { PowerKpiCard, formatPower, resolveMachineImageSpec } from './PowerPrimitives';
import {
  NuclearTab,
  OptimizerTab,
  PlannerViewTab,
  SaveAnalyzerTab,
  SimulationTab,
} from './PowerSubTabs';

type PowerSubTab = 'planner' | 'optimizer' | 'simulation' | 'nuclear' | 'save_analyzer';

interface PowerPlannerTabProps {
  parsedSave: ParsedSave | null;
}

const SIMULATION_SPIKES: SimulationSpikeEvent[] = [
  { startMinute: 4, durationMinutes: 2, deltaMW: 1800, label: 'Train Surge' },
  { startMinute: 10, durationMinutes: 3, deltaMW: 3200, label: 'Refinery Startup' },
  { startMinute: 18, durationMinutes: 2, deltaMW: 4500, label: 'Particle Burst' },
];

const POWER_SUB_TABS: { id: PowerSubTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'planner', label: 'Planner', icon: Network },
  { id: 'optimizer', label: 'Optimizer', icon: BarChart3 },
  { id: 'simulation', label: 'Simulation', icon: Activity },
  { id: 'nuclear', label: 'Nuclear', icon: Radiation },
  { id: 'save_analyzer', label: 'Save Analyzer', icon: Database },
];

export function PowerPlannerTab({ parsedSave }: PowerPlannerTabProps) {
  const [activeTab, setActiveTab] = useState<PowerSubTab>('planner');
  const [plannerView, setPlannerView] = useState<'graph' | 'tree'>('graph');
  const [optimizeFor, setOptimizeFor] = useState<PowerOptimizeGoal>('lowest_oil');
  const [input, setInput] = useState<PowerPlannerInput>({
    targetPower: 120,
    unit: 'GW',
    fuelType: 'turbofuel',
    reservePercent: 30,
    allowOverclock: true,
    generatorClockSpeed: 1,
    allowAlternateRecipes: true,
    preferredComplexity: 'balanced',
    minerId: 'miner_mk3',
    beltId: 'mk1',
  });

  const plan = useMemo(() => planPower(input), [input]);
  const powerGraph = useMemo(() => mapPowerPlanToGraph(plan, input.beltId || 'mk1'), [plan, input.beltId]);
  const optimizer = useMemo(() => optimizeFuelStrategies(input, optimizeFor), [input, optimizeFor]);
  const saveAnalysis = useMemo(() => (parsedSave ? analyzeSavePowerGrid(parsedSave) : null), [parsedSave]);
  const nuclearPlan = useMemo(
    () =>
      planNuclearPower({
        targetPower: input.targetPower,
        unit: input.unit,
        reservePercent: input.reservePercent,
        allowAlternateRecipes: input.allowAlternateRecipes,
        generatorClockSpeed: input.generatorClockSpeed,
        currentWasteContainers: 120,
      }),
    [input],
  );

  const [simulationDuration, setSimulationDuration] = useState(30);
  const [simulationBaselineMW, setSimulationBaselineMW] = useState(98000);
  const [batteryCount, setBatteryCount] = useState(12);
  const [batteryStoredMWh, setBatteryStoredMWh] = useState(2400);
  const [batteryOutputMWPerUnit, setBatteryOutputMWPerUnit] = useState(100);
  const [fuelStarvationAtMinute, setFuelStarvationAtMinute] = useState<number | ''>('');

  const simulation = useMemo(() => {
    const starvation = fuelStarvationAtMinute === '' ? undefined : fuelStarvationAtMinute;
    return simulatePowerGrid({
      durationMinutes: simulationDuration,
      baselineConsumptionMW: simulationBaselineMW,
      plannedProductionMW: plan.plannedPowerMW,
      batteryCount,
      batteryStoredMWh,
      batteryMaxOutputMW: batteryOutputMWPerUnit,
      spikes: SIMULATION_SPIKES,
      fuelStarvationAtMinute: starvation,
    });
  }, [
    batteryCount,
    batteryOutputMWPerUnit,
    batteryStoredMWh,
    fuelStarvationAtMinute,
    plan.plannedPowerMW,
    simulationBaselineMW,
    simulationDuration,
  ]);

  const totalMachines = plan.buildingCounts.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <div className="tab-content sf-blueprint-bg p-4">
      <div className="w-full max-w-[1720px] mx-auto flex flex-col gap-3.5">
        {/* Top Sub-Tab Navigation Deck */}
        <div className="sf-plate">
          <div className="tab-bar overflow-x-auto">
            {POWER_SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`tab-bar-btn min-w-[110px] ${isActive ? 'tab-bar-btn--active' : ''}`}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                  {tab.id === 'simulation' && simulation.blackoutMinute !== null && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#ef4444] shadow-[0_0_6px_#ef4444]"
                      title={`Blackout predicted at minute ${simulation.blackoutMinute}`}
                    />
                  )}
                  {tab.id === 'save_analyzer' && saveAnalysis && (
                    <span className="text-[8.5px] font-black px-1.5 py-[1px] rounded bg-[#4ade80]/20 text-[#4ade80] border border-[#4ade80]/40">
                      LIVE
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Top Horizontal Console + Telemetry Row */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Left 7 Cols: Armored FICSIT Power Control Console */}
          <div className="xl:col-span-7 flex flex-col">
            <PowerControlsPanel input={input} plan={plan} onChange={setInput} />
          </div>

          {/* Right 5 Cols: Grid Telemetry KPIs & Machine Counts */}
          <section className="xl:col-span-5 sf-plate flex flex-col">
            <div className="sf-plate-head">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="ib-plate-hazard" aria-hidden="true" />
                <span className="sf-plate-head-title truncate">FICSIT // Grid Telemetry</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[9px] font-mono tracking-wider uppercase px-2 py-0.5 rounded font-bold text-[#38bdf8] bg-[#38bdf8]/10 border border-[#38bdf8]/30">
                  {totalMachines.toLocaleString()} Machines
                </span>
                <Zap size={12} className="text-[#f48721]" />
              </div>
            </div>

            {/* 3 KPI Tiles */}
            <div className="sf-plate-well p-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <PowerKpiCard
                  label="Planned Output"
                  value={formatPower(plan.plannedPowerMW)}
                  sublabel={`${plan.generatorCount.toLocaleString()}× gen`}
                  accent="#38bdf8"
                />
                <PowerKpiCard
                  label="Reserve"
                  value={formatPower(plan.reserveMW)}
                  sublabel={`${plan.reservePercentActual.toFixed(1)}% headroom`}
                  accent="#f48721"
                  valueColor="#f48721"
                />
                <PowerKpiCard
                  label="Efficiency"
                  value={`${plan.efficiencyPercent.toFixed(1)}%`}
                  sublabel={`Startup ${formatPower(plan.startupPowerMW)}`}
                  accent="#4ade80"
                  valueColor="#4ade80"
                />
              </div>
            </div>

            {/* Backlit Machine Counts */}
            <div className="sf-plate-well p-3 flex-1 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#7c8596] font-bold">
                  Machine Breakdown
                </span>
                <span className="text-[9.5px] font-mono text-[#38bdf8] font-bold">
                  Water: {plan.waterRatePerMin.toFixed(0)} m³/m
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pr-1 sf-tscroll">
                {plan.buildingCounts.map((entry) => {
                  const imgSpec = resolveMachineImageSpec(entry.id);
                  return (
                    <div
                      key={entry.id}
                      className="sf-plate-subwell px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="sf-power-icon-lit w-7 h-7 p-0.5">
                          <AppImage
                            idKey={imgSpec.idKey}
                            fallbackUrl={imgSpec.fallbackUrl}
                            secondaryFallbackUrl={imgSpec.secondaryFallbackUrl}
                            alt={entry.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-[#e2e8f0] truncate">
                          {entry.name}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-black text-[#4ade80] tabular-nums shrink-0">
                        ×{entry.count.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Full-Width Bottom Workspace */}
        {activeTab === 'planner' && (
          <PlannerViewTab
            plan={plan}
            powerGraph={powerGraph}
            beltId={input.beltId || 'mk1'}
            plannerView={plannerView}
            onPlannerViewChange={setPlannerView}
          />
        )}

        {activeTab === 'optimizer' && (
          <OptimizerTab
            optimizeFor={optimizeFor}
            onOptimizeForChange={setOptimizeFor}
            optimizer={optimizer}
            activeFuelType={input.fuelType}
            onSelectFuel={(fuelType) => setInput((prev) => ({ ...prev, fuelType }))}
          />
        )}

        {activeTab === 'simulation' && (
          <SimulationTab
            simulationDuration={simulationDuration}
            onDurationChange={setSimulationDuration}
            simulationBaselineMW={simulationBaselineMW}
            onBaselineChange={setSimulationBaselineMW}
            fuelStarvationAtMinute={fuelStarvationAtMinute}
            onFuelStarvationChange={setFuelStarvationAtMinute}
            batteryCount={batteryCount}
            onBatteryCountChange={setBatteryCount}
            batteryStoredMWh={batteryStoredMWh}
            onBatteryStoredChange={setBatteryStoredMWh}
            batteryOutputMWPerUnit={batteryOutputMWPerUnit}
            onBatteryOutputChange={setBatteryOutputMWPerUnit}
            spikes={SIMULATION_SPIKES}
            simulation={simulation}
          />
        )}

        {activeTab === 'nuclear' && <NuclearTab nuclearPlan={nuclearPlan} />}

        {activeTab === 'save_analyzer' && <SaveAnalyzerTab saveAnalysis={saveAnalysis} />}
      </div>
    </div>
  );
}
