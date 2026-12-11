import React from 'react';
import { AppImage } from '../Common/AppImage';

interface InspectorHeaderProps {
  title: string;
  subtitle: string;
  accent: string;
  imageIdKey?: string;
  imageFallbackUrl?: string;
  fallbackIcon?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}

/** Shared FICSIT armored header bar across Machine, Belt, Array, and Power inspectors. */
export function SandboxInspectorHeader({
  title,
  subtitle,
  accent,
  imageIdKey,
  imageFallbackUrl,
  fallbackIcon,
  badge,
  actions,
}: InspectorHeaderProps) {
  return (
    <div
      className="sf-plate-head shrink-0 px-3 py-2.5 rounded-none border-x-0 border-t-0"
      style={{ borderBottom: `1px solid ${accent}44` }}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div
          className="sf-power-icon-lit w-10 h-10 p-1 shrink-0"
          style={{ borderColor: `${accent}66` }}
        >
          {imageIdKey || imageFallbackUrl ? (
            <AppImage
              idKey={imageIdKey}
              fallbackUrl={imageFallbackUrl}
              alt={title}
              className="w-full h-full object-contain"
            />
          ) : (
            fallbackIcon
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-black text-white tracking-wide truncate">{title}</div>
          <div
            className="text-[10px] font-mono font-bold truncate mt-0.5"
            style={{ color: accent }}
          >
            {subtitle}
          </div>
          {badge && <div className="mt-1">{badge}</div>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-1 shrink-0">{actions}</div>}
    </div>
  );
}

interface InspectorSectionProps {
  label?: string;
  rightMeta?: React.ReactNode;
  accentBorder?: string;
  children: React.ReactNode;
  className?: string;
}

/** Recessed dark gunmetal section well inside Sandbox inspectors. */
export function SandboxInspectorSection({
  label,
  rightMeta,
  accentBorder,
  children,
  className = '',
}: InspectorSectionProps) {
  return (
    <div
      className={`sf-plate-well p-3 flex flex-col gap-2 ${className}`}
      style={accentBorder ? { borderColor: accentBorder } : undefined}
    >
      {(label || rightMeta) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#94a3b8] font-bold">
              {label}
            </span>
          )}
          {rightMeta}
        </div>
      )}
      {children}
    </div>
  );
}

const SHARD_PRESETS = [
  { label: '100%', value: 100, shards: 0 },
  { label: '150%', value: 150, shards: 1 },
  { label: '200%', value: 200, shards: 2 },
  { label: '250%', value: 250, shards: 3 },
] as const;

interface PowerShardOverclockControlProps {
  id: string;
  label: string;
  value: number;
  accent?: string;
  onChange: (value: number) => void;
}

/** Shared Satisfactory Power Shard quick-preset rack + continuous 1-250% clock slider. */
export function PowerShardOverclockControl({
  id,
  label,
  value,
  accent = '#f48721',
  onChange,
}: PowerShardOverclockControlProps) {
  const valueColor = value > 100 ? '#f48721' : value < 100 ? '#38bdf8' : '#4ade80';

  return (
    <SandboxInspectorSection
      label={label}
      rightMeta={
        <span className="text-xs font-mono font-black tabular-nums" style={{ color: valueColor }}>
          {value}%
        </span>
      }
    >
      <input
        id={id}
        type="range"
        min={1}
        max={250}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="inspector-slider"
        aria-label={`${label}: ${value}%`}
        style={{ '--accent': accent } as React.CSSProperties}
      />
      <div className="inspector-slider-ticks">
        <span>1%</span>
        <span>100%</span>
        <span>250%</span>
      </div>
      <div className="grid grid-cols-4 gap-1 pt-1">
        {SHARD_PRESETS.map((preset) => {
          const isActive = value === preset.value;
          return (
            <button
              key={preset.value}
              type="button"
              onClick={() => onChange(preset.value)}
              title={`${preset.shards} Power Shards (${preset.value}%)`}
              className={`py-1 rounded-[4px] border text-[9.5px] font-mono font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#f48721] border-[#ffad5c] text-[#080a0f] shadow-[0_0_8px_rgba(244,135,33,0.3)]'
                  : 'bg-[#080a0f] border-[#22293a] text-[#94a3b8] hover:text-white hover:border-[#38bdf8]/60'
              }`}
            >
              {preset.shards > 0 ? `${'◆'.repeat(preset.shards)} ` : ''}
              {preset.label}
            </button>
          );
        })}
      </div>
    </SandboxInspectorSection>
  );
}
