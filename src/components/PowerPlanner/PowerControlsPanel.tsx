import React from 'react';
import { Box, Flame, Gauge, Zap } from 'lucide-react';
import { belts, isFluidItem, items, machines } from '../../engine/data';
import { POWER_FUEL_PROFILES } from '../../engine/power/planner/powerPlanner';
import type { BeltId, MachineId } from '../../engine/data';
import type {
  PowerFuelType,
  PowerPlanResult,
  PowerPlannerInput,
  PowerUnit,
} from '../../types/power';
import { AppImage } from '../Common/AppImage';
import { CustomSelect } from '../Common/CustomSelect';
import {
  HardwareSelectCard,
  formatPower,
  parseNumber,
  resolveFuelGeneratorImageSpec,
} from './PowerPrimitives';

export const FUEL_TYPE_OPTIONS: { value: PowerFuelType; label: string }[] = [
  { value: 'biomass', label: 'Biomass' },
  { value: 'coal', label: 'Coal' },
  { value: 'fuel', label: 'Fuel' },
  { value: 'turbofuel', label: 'Turbofuel' },
  { value: 'rocket_fuel', label: 'Rocket Fuel' },
  { value: 'ionized_fuel', label: 'Ionized Fuel' },
  { value: 'nuclear', label: 'Nuclear' },
  { value: 'geothermal', label: 'Geothermal' },
];

const UNIT_OPTIONS: PowerUnit[] = ['MW', 'GW', 'TW'];

const COMPLEXITY_OPTIONS: { value: PowerPlannerInput['preferredComplexity']; label: string; short: string }[] = [
  { value: 'low', label: 'Low', short: 'Low' },
  { value: 'balanced', label: 'Balanced', short: 'Bal' },
  { value: 'high', label: 'High', short: 'High' },
];

const MINER_OPTIONS: { value: MachineId; label: string; rateLabel: string }[] = [
  { value: 'miner_mk1', label: 'Miner Mk.1 (60/m)', rateLabel: '60/m' },
  { value: 'miner_mk2', label: 'Miner Mk.2 (120/m)', rateLabel: '120/m' },
  { value: 'miner_mk3', label: 'Miner Mk.3 (240/m)', rateLabel: '240/m' },
];

const BELT_OPTIONS: { value: BeltId; label: string }[] = [
  { value: 'mk1', label: 'Mk.1 (60/m)' },
  { value: 'mk2', label: 'Mk.2 (120/m)' },
  { value: 'mk3', label: 'Mk.3 (270/m)' },
  { value: 'mk4', label: 'Mk.4 (480/m)' },
  { value: 'mk5', label: 'Mk.5 (780/m)' },
  { value: 'mk6', label: 'Mk.6 (1200/m)' },
];

interface PowerControlsPanelProps {
  input: PowerPlannerInput;
  plan: PowerPlanResult;
  onChange: React.Dispatch<React.SetStateAction<PowerPlannerInput>>;
}

export function PowerControlsPanel({ input, plan, onChange }: PowerControlsPanelProps) {
  const fuelProfile = POWER_FUEL_PROFILES[input.fuelType];
  const generatorImg = resolveFuelGeneratorImageSpec(input.fuelType, fuelProfile.generatorId);
  const fuelItem = plan.fuelItemId ? items[plan.fuelItemId] : null;
  const activeBeltId = input.beltId || 'mk1';
  const minerSpec = MINER_OPTIONS.find((m) => m.value === input.minerId)?.rateLabel ?? '240/m';
  const beltSpec = `${belts[activeBeltId]?.capacity ?? 60}/m`;

  const activeSourceResources = Object.entries(plan.rawResourceInputs).filter(
    ([itemId, rate]) => rate > 0.001 && itemId !== plan.fuelItemId,
  );

  return (
    <section className="sf-power-armor-wrap h-full">
      <div className="sf-power-armor-frame h-full">
        <div className="sf-power-armor-core">
          {/* Top Armored Header */}
          <div className="sf-power-armor-head">
            <div className="flex items-center gap-3 min-w-0">
              <div className="sf-power-hazard-chevrons" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="font-mono text-xs sm:text-sm font-black tracking-[0.14em] uppercase truncate">
                <span className="text-white">FICSIT</span>
                <span className="text-[#f48721]/80 mx-1.5">//</span>
                <span className="text-[#cbd5e1]">POWER CONTROL</span>
              </div>
            </div>

            <div className="sf-power-gw-pill font-mono text-xs font-black tabular-nums shrink-0">
              <Zap size={13} className="fill-[#f48721]" />
              <span>{formatPower(plan.targetPowerMW)}</span>
            </div>
          </div>

          {/* Main 2-Column Console Body */}
          <div className="p-4 flex-1 grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* LEFT HERO COLUMN: Generator Machine Showcase + Source Resources Used */}
            <div className="md:col-span-5 flex flex-col justify-between gap-3 md:pr-4 relative">
              {/* Vertical Orange Accent Divider */}
              <div
                className="hidden md:block absolute top-1 bottom-1 right-0 w-px sf-power-hero-divider"
                aria-hidden="true"
              />

              <div className="flex flex-col gap-2 pt-0.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#94a3b8] font-bold px-0.5">
                  Grid Output Demand
                </span>

                <div className="sf-plate-subwell p-2.5 flex items-center gap-3.5">
                  {/* Backlit Generator Machine Inspection Chamber */}
                  <div
                    className="sf-power-hero-chamber w-[84px] h-[84px] p-2 shrink-0"
                    title={plan.generatorMachineName}
                  >
                    <AppImage
                      idKey={generatorImg.idKey}
                      fallbackUrl={generatorImg.fallbackUrl}
                      secondaryFallbackUrl={generatorImg.secondaryFallbackUrl}
                      alt={plan.generatorMachineName}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  {/* Multiplier & Generator Label on Right Side */}
                  <div className="min-w-0 flex-1 flex flex-col justify-center">
                    <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#7c8596] font-bold">
                      Generators
                    </span>
                    <div className="text-3xl font-black font-mono text-white tracking-tight leading-none tabular-nums mt-0.5">
                      {plan.generatorCount.toLocaleString()}
                      <span className="text-[#f48721] text-xl ml-0.5">×</span>
                    </div>
                    <div className="text-xs font-bold text-[#e2e8f0] tracking-wide mt-1 truncate">
                      {plan.generatorMachineName}
                    </div>
                    <div className="text-[10px] font-mono text-[#38bdf8] mt-0.5">
                      {plan.perGeneratorPowerMW.toFixed(0)} MW / unit
                    </div>
                  </div>
                </div>
              </div>

              {/* Clearly Visible Fuel & Source Resources Used */}
              <div className="sf-well p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#7c8596] font-bold">
                    Fuel &amp; Sources Used
                  </span>
                  <span className="text-[9px] font-mono font-bold text-[#f48721]">
                    {activeSourceResources.length + (fuelItem ? 1 : 0)} streams
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {/* Active Fuel Item Badge */}
                  {fuelItem ? (
                    <div
                      className="flex items-center gap-2 px-2 py-1.5 rounded bg-[#141a28] border border-[#f48721]/55 shadow-[0_0_10px_rgba(244,135,33,0.12)] min-w-0"
                      title={`Fuel Consumed: ${fuelItem.name} (${plan.fuelRatePerMin.toFixed(1)}/min)`}
                    >
                      <div className="sf-power-icon-lit w-7 h-7 p-0.5 shrink-0">
                        <AppImage
                          idKey={plan.fuelItemId || undefined}
                          fallbackUrl={fuelItem.imageUrl}
                          alt={fuelItem.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[10px] font-bold text-white truncate">
                          {fuelItem.name}
                        </div>
                        <div className="text-[9.5px] font-mono font-black text-[#f48721] tabular-nums">
                          {plan.fuelRatePerMin >= 1000
                            ? `${(plan.fuelRatePerMin / 1000).toFixed(1)}k`
                            : plan.fuelRatePerMin.toFixed(0)}/m
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-[#141a28] border border-[#38bdf8]/45 col-span-2">
                      <Flame size={13} className="text-[#38bdf8]" />
                      <span className="text-[10px] font-mono text-[#38bdf8] font-bold">
                        Geothermal Node
                      </span>
                    </div>
                  )}

                  {/* Raw Source Resources Used Icons */}
                  {activeSourceResources.map(([itemId, rate]) => {
                    const item = items[itemId];
                    const isFluid = isFluidItem(itemId);
                    return (
                      <div
                        key={itemId}
                        className="flex items-center gap-2 px-2 py-1.5 rounded bg-[#121722] border border-[#2a3448] hover:border-[#38bdf8]/60 transition-colors min-w-0"
                        title={`${item?.name || itemId}: ${rate.toFixed(1)} ${isFluid ? 'm³/min' : '/min'}`}
                      >
                        <div className="sf-power-icon-lit w-7 h-7 p-0.5 shrink-0">
                          <AppImage
                            idKey={itemId}
                            fallbackUrl={item?.imageUrl}
                            alt={item?.name || itemId}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0 leading-tight">
                          <div className="text-[10px] font-semibold text-[#e2e8f0] truncate">
                            {item?.name || itemId}
                          </div>
                          <div
                            className={`text-[9.5px] font-mono font-bold tabular-nums ${
                              isFluid ? 'text-[#38bdf8]' : 'text-[#cbd5e1]'
                            }`}
                          >
                            {rate >= 1000 ? `${(rate / 1000).toFixed(1)}k` : rate.toFixed(0)}
                            {isFluid ? ' m³/m' : '/m'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT PARAMETER ROWS COLUMN */}
            <div className="md:col-span-7 flex flex-col justify-between gap-2.5">
              <div className="flex flex-col gap-2">
                {/* Row 1: TARGET POWER */}
                <div className="sf-power-row justify-between flex-wrap sm:flex-nowrap">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="sf-power-row-badge">
                      <Zap size={25} className="fill-[#f48721]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#cbd5e1] font-bold">
                        Target Power
                      </div>
                      <div className="text-[9.5px] font-mono text-[#64748b]">
                        Requested grid output
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#080a0f] border border-[#2b3448] focus-within:border-[#f48721] shadow-[inset_0_1px_2px_rgba(0,0,0,0.75)] transition-colors">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        aria-label="Target Power"
                        value={input.targetPower}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            targetPower: parseNumber(e.target.value, prev.targetPower),
                          }))
                        }
                        className="w-16 text-right bg-transparent border-none outline-none font-mono text-sm font-black text-[#f48721] tabular-nums"
                      />
                      <span className="text-[10px] font-mono font-bold text-[#64748b]">
                        {input.unit}
                      </span>
                    </div>

                    <div className="flex items-center bg-[#080a0f] border border-[#22293a] rounded-[5px] p-0.5 shrink-0">
                      {UNIT_OPTIONS.map((unit) => {
                        const isActive = input.unit === unit;
                        return (
                          <button
                            key={unit}
                            type="button"
                            onClick={() => onChange((prev) => ({ ...prev, unit }))}
                            className={`px-2 py-1 rounded-[4px] text-[10px] font-mono font-black tracking-wider transition-all cursor-pointer ${
                              isActive
                                ? 'bg-[#f48721] text-[#080a0f] shadow-[0_0_8px_rgba(244,135,33,0.4)]'
                                : 'text-[#7c8596] hover:text-white'
                            }`}
                          >
                            {unit}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Row 2: FUEL SOURCE (Shows crisp lit Fuel/Generator artwork) */}
                <div className="sf-power-row">
                  <div className="sf-power-icon-lit w-[34px] h-[34px] p-1">
                    <AppImage
                      idKey={plan.fuelItemId || generatorImg.idKey}
                      fallbackUrl={fuelItem?.imageUrl || generatorImg.fallbackUrl}
                      secondaryFallbackUrl={generatorImg.secondaryFallbackUrl}
                      alt={fuelItem?.name || plan.generatorMachineName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#7c8596] font-bold">
                        Fuel Source
                      </span>
                      <span className="text-[9px] font-mono font-bold text-[#38bdf8]">
                        {plan.perGeneratorPowerMW.toFixed(0)} MW / generator
                      </span>
                    </div>
                    <CustomSelect
                      value={input.fuelType}
                      onChange={(val) => onChange((prev) => ({ ...prev, fuelType: val as PowerFuelType }))}
                      options={FUEL_TYPE_OPTIONS}
                    />
                  </div>
                </div>

                {/* Row 3: RESERVE MARGIN */}
                <div className="sf-power-row justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="sf-power-row-badge">
                      <Box size={25} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#cbd5e1] font-bold">
                        Reserve Margin
                      </div>
                      <div className="text-[9.5px] font-mono text-[#64748b]">
                        +{formatPower(plan.reserveMW)} grid headroom
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#080a0f] border border-[#22293a] focus-within:border-[#f48721] shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={200}
                      step={1}
                      value={input.reservePercent}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          reservePercent: parseNumber(e.target.value, prev.reservePercent),
                        }))
                      }
                      className="w-12 text-right bg-transparent border-none outline-none font-mono text-sm font-black text-white tabular-nums"
                    />
                    <span className="text-xs font-mono font-bold text-[#64748b]">%</span>
                  </div>
                </div>

                {/* Row 4: GENERATOR CLOCK */}
                <div className="sf-power-row justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="sf-power-row-badge">
                      <Gauge size={25} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#cbd5e1] font-bold">
                          Generator Clock
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChange((prev) => ({ ...prev, allowOverclock: !prev.allowOverclock }))
                          }
                          className={`px-1.5 py-[1px] rounded text-[8.5px] font-mono font-black uppercase border cursor-pointer transition-colors ${
                            input.allowOverclock
                              ? 'bg-[#f48721]/18 border-[#f48721]/55 text-[#f48721]'
                              : 'bg-[#080a0f] border-[#262e40] text-[#64748b]'
                          }`}
                          title="Toggle Generator Overclocking"
                        >
                          OC {input.allowOverclock ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <div className="text-[9.5px] font-mono text-[#64748b]">
                        {input.allowOverclock
                          ? `${Math.round(input.generatorClockSpeed * 100)}% clock speed`
                          : 'Locked 100% speed'}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#080a0f] border border-[#22293a] focus-within:border-[#f48721] shrink-0 ${
                      !input.allowOverclock ? 'opacity-50' : ''
                    }`}
                  >
                    <input
                      type="number"
                      min={1}
                      max={2.5}
                      step={0.1}
                      disabled={!input.allowOverclock}
                      value={input.generatorClockSpeed}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          generatorClockSpeed: parseNumber(e.target.value, prev.generatorClockSpeed),
                        }))
                      }
                      className="w-12 text-right bg-transparent border-none outline-none font-mono text-sm font-black text-white tabular-nums disabled:cursor-not-allowed"
                    />
                    <span className="text-xs font-mono font-bold text-[#64748b]">×</span>
                  </div>
                </div>
              </div>

              {/* Compact Integrated Bottom Tuning + Hardware Baseline */}
              <div className="sf-well p-2 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={input.allowAlternateRecipes}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        allowAlternateRecipes: !prev.allowAlternateRecipes,
                      }))
                    }
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[5px] border font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-all ${
                      input.allowAlternateRecipes
                        ? 'bg-[#4ade80]/12 border-[#4ade80]/45 text-[#4ade80]'
                        : 'bg-[#121620] border-[#22293a] text-[#7c8596]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        input.allowAlternateRecipes
                          ? 'bg-[#4ade80] shadow-[0_0_6px_#4ade80]'
                          : 'bg-[#475569]'
                      }`}
                    />
                    <span>Alt Recipes</span>
                  </button>

                  <div className="flex items-center gap-1 bg-[#080a0f] border border-[#22293a] rounded-[5px] p-0.5">
                    <span className="text-[8.5px] font-mono uppercase text-[#64748b] px-1.5 font-bold">
                      Complexity
                    </span>
                    {COMPLEXITY_OPTIONS.map((opt) => {
                      const active = input.preferredComplexity === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            onChange((prev) => ({ ...prev, preferredComplexity: opt.value }))
                          }
                          className={`px-2 py-1 rounded-[3px] text-[9.5px] font-mono font-bold uppercase cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#f48721] text-[#080a0f]'
                              : 'text-[#7c8596] hover:text-white'
                          }`}
                        >
                          {opt.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <HardwareSelectCard
                    label="Miner Tier"
                    spec={minerSpec}
                    specColor="#f48721"
                    imageSpec={{
                      idKey: input.minerId,
                      fallbackUrl: machines[input.minerId]?.imageUrl,
                    }}
                    value={input.minerId}
                    onChange={(val) => onChange((prev) => ({ ...prev, minerId: val as MachineId }))}
                    options={MINER_OPTIONS.map(({ value, label }) => ({ value, label }))}
                  />

                  <HardwareSelectCard
                    label="Belt Tier"
                    spec={beltSpec}
                    specColor="#38bdf8"
                    imageSpec={{
                      idKey: `conveyor_belt_${activeBeltId}`,
                    }}
                    value={activeBeltId}
                    onChange={(val) => onChange((prev) => ({ ...prev, beltId: val as BeltId }))}
                    options={BELT_OPTIONS}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Armored Hazard Foot */}
          <div className="sf-power-foot-tab">
            <div className="sf-power-hazard-chevrons" aria-hidden="true">
              <span style={{ height: 9, width: 8 }} />
              <span style={{ height: 9, width: 8 }} />
              <span style={{ height: 9, width: 8 }} />
              <span style={{ height: 9, width: 8 }} />
            </div>
            <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#64748b]">
              Startup Draw: <strong className="text-[#f48721]">{formatPower(plan.startupPowerMW)}</strong>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
