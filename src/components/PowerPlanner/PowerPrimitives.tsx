import React from 'react';
import { AppImage } from '../Common/AppImage';
import { CustomSelect } from '../Common/CustomSelect';
import { machines } from '../../engine/data';
import {
  GENERATOR_IMAGE_BY_FUEL,
  GENERATOR_IMAGE_BY_MACHINE_ID,
  LOCAL_GENERATOR_IMAGE_BY_FUEL,
} from '../../engine/power/powerAssets';
import type { PowerFuelType } from '../../types/power';

const GENERATOR_FUEL_BY_MACHINE: Record<string, PowerFuelType> = {
  biomass_burner: 'biomass',
  coal_generator: 'coal',
  fuel_generator: 'fuel',
  nuclear_power_plant: 'nuclear',
  geothermal_generator: 'geothermal',
};

const MACHINE_LOCAL_IMAGE_KEY: Record<string, string> = {
  geothermal_generator: 'generator_geo_thermal',
};

export interface ImagePropsSpec {
  idKey: string;
  fallbackUrl?: string;
  secondaryFallbackUrl?: string;
}

/** Resolve local-first plus remote fallback image sources for a machine or generator ID. */
export function resolveMachineImageSpec(machineId: string): ImagePropsSpec {
  const fuelKey = GENERATOR_FUEL_BY_MACHINE[machineId];
  return {
    idKey: MACHINE_LOCAL_IMAGE_KEY[machineId] || machineId,
    fallbackUrl:
      (fuelKey ? LOCAL_GENERATOR_IMAGE_BY_FUEL[fuelKey] : undefined) ||
      machines[machineId]?.imageUrl ||
      GENERATOR_IMAGE_BY_MACHINE_ID[machineId],
    secondaryFallbackUrl:
      (fuelKey ? GENERATOR_IMAGE_BY_FUEL[fuelKey] : undefined) ||
      machines[machineId]?.imageUrl,
  };
}

/** Resolve generator artwork directly from a selected PowerFuelType with local assets prioritized. */
export function resolveFuelGeneratorImageSpec(fuelType: PowerFuelType, machineId?: string): ImagePropsSpec {
  const mappedId = machineId ? MACHINE_LOCAL_IMAGE_KEY[machineId] || machineId : `generator_${fuelType}`;
  return {
    idKey: mappedId,
    fallbackUrl: LOCAL_GENERATOR_IMAGE_BY_FUEL[fuelType],
    secondaryFallbackUrl: GENERATOR_IMAGE_BY_FUEL[fuelType],
  };
}

export function formatPower(mw: number): string {
  if (!Number.isFinite(mw)) return '-';
  if (Math.abs(mw) >= 1_000_000) return `${(mw / 1_000_000).toFixed(2)} TW`;
  if (Math.abs(mw) >= 1_000) return `${(mw / 1_000).toFixed(2)} GW`;
  return `${mw.toFixed(1)} MW`;
}

export function formatMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return '-';
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${h}h ${m}m`;
}

export function parseNumber(value: string, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

interface PowerKpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  accent?: string;
  valueColor?: string;
  badge?: React.ReactNode;
}

/** Standard machined telemetry KPI tile using `.sf-kpi-card` accent striping. */
export function PowerKpiCard({
  label,
  value,
  sublabel,
  accent = '#f48721',
  valueColor = '#f8fafc',
  badge,
}: PowerKpiCardProps) {
  return (
    <div
      className="sf-kpi-card"
      style={{ '--kpi-accent': accent } as React.CSSProperties}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#7c8596] font-bold">
          {label}
        </span>
        {badge}
      </div>
      <div
        className="text-xl font-black font-mono tracking-tight tabular-nums leading-tight"
        style={{ color: valueColor }}
      >
        {value}
      </div>
      {sublabel && (
        <div className="mt-1 text-[10px] font-mono text-[#7c8596] truncate">
          {sublabel}
        </div>
      )}
    </div>
  );
}

interface MachinedNumberFieldProps {
  label: string;
  value: number | '';
  onChange: (raw: string) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: string;
  disabled?: boolean;
  accentValue?: boolean;
}

/** Recessed hardware numeric input field used across Simulation parameter bays. */
export function MachinedNumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  hint,
  disabled = false,
  accentValue = false,
}: MachinedNumberFieldProps) {
  return (
    <label className={`sf-plate-subwell px-2.5 py-2 flex flex-col gap-1.5 ${disabled ? 'opacity-60' : ''}`}>
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[9px] font-mono uppercase tracking-[0.15em] text-[#7c8596] font-bold truncate">
          {label}
        </span>
        {hint && (
          <span className="text-[9px] font-mono text-[#64748b] truncate">
            {hint}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] bg-[#080a0f] border border-[#222838] focus-within:border-[#f48721] transition-colors shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)]">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full bg-transparent border-none outline-none font-mono text-xs font-bold tabular-nums ${
            accentValue ? 'text-[#f48721]' : 'text-[#f1f5f9]'
          } disabled:cursor-not-allowed`}
        />
        {unit && (
          <span className="text-[9.5px] font-mono uppercase text-[#64748b] font-bold shrink-0">
            {unit}
          </span>
        )}
      </div>
    </label>
  );
}

interface HardwareSelectCardProps {
  label: string;
  spec: string;
  specColor?: string;
  imageSpec: ImagePropsSpec;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}

/** Compact hardware chip card with a backlit icon chamber and CustomSelect. */
export function HardwareSelectCard({
  label,
  spec,
  specColor = '#f48721',
  imageSpec,
  value,
  onChange,
  options,
}: HardwareSelectCardProps) {
  return (
    <div className="sf-plate-subwell flex items-center gap-2 px-2 py-1.5">
      <div className="sf-power-icon-lit w-8 h-8 p-1">
        <AppImage
          idKey={imageSpec.idKey}
          fallbackUrl={imageSpec.fallbackUrl}
          secondaryFallbackUrl={imageSpec.secondaryFallbackUrl}
          alt={label}
          className="w-full h-full object-contain"
        />
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          <span className="text-[8.5px] font-mono tracking-[0.14em] text-[#7c8596] uppercase font-bold truncate">
            {label}
          </span>
          <span className="text-[8.5px] font-mono font-bold shrink-0" style={{ color: specColor }}>
            {spec}
          </span>
        </div>
        <CustomSelect value={value} onChange={onChange} options={options} />
      </div>
    </div>
  );
}
