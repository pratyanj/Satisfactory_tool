import React, { useState, useEffect } from 'react';
import {
  Box,
  Calculator,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Crosshair,
  FlaskConical,
  Globe,
  Package,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { AppImage } from '../Common/AppImage';
import { items, belts, machines, recipes, BeltId, MachineId, RecipeId } from '../../engine/data';
import {
  DEFAULT_WORLD_SETTINGS,
  MAX_WORLD_MULTIPLIER,
  MIN_WORLD_MULTIPLIER,
  NODE_PURITY_OPTIONS,
  POWER_MULTIPLIER_PRESETS,
  RECIPE_COST_PRESETS,
  formatMultiplier,
  getNodePurityMultiplier,
  hasActiveWorldSettings,
  normalizeMultiplier,
  type NodePurity,
} from '../../engine/worldSettings';
import { ItemModal } from './ItemModal';
import { CustomSelect } from '../Common/CustomSelect';
import { getAlternateRecipeCandidates, analyzeChainUsage, RecipeSelectionMap } from '../../engine/solver';

export type TargetMode = 'rate' | 'machine' | 'belt' | 'pipe' | 'resource';

export interface TargetOutput {
  itemId: string;
  rate: number;
  mode: TargetMode;
  machineCount?: number;
  recipeId?: string;
  beltTier?: BeltId;
  beltCount?: number;
  pipeTier?: 'mk1' | 'mk2';
  pipeCount?: number;
  nodePurity?: 'impure' | 'normal' | 'pure';
  nodeMinerId?: MachineId;
  nodeClockSpeed?: number;
}

interface HardwareBaselineCardProps {
  label: string;
  spec: string;
  specColor: string;
  iconIdKey: string;
  iconFallbackUrl?: string;
  value: string;
  onChange: (val: string) => void;
  options: Array<{ value: string; label: string }>;
}

/** Machined hardware baseline card with a backlit showcase bay and right control column. */
function HardwareBaselineCard({
  label,
  spec,
  specColor,
  iconIdKey,
  iconFallbackUrl,
  value,
  onChange,
  options,
}: HardwareBaselineCardProps) {
  return (
    <div className="sf-prod-hardware-card flex items-center gap-3 p-2.5">
      <div className="sf-power-icon-lit w-11 h-11 p-1.5">
        <AppImage
          idKey={iconIdKey}
          fallbackUrl={iconFallbackUrl}
          alt={label}
          className="w-full h-full object-contain"
        />
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          <span className="text-[10px] font-mono tracking-[0.16em] text-[#cbd5e1] uppercase font-bold truncate">
            {label}
          </span>
          <span className="text-[10px] font-mono font-black shrink-0" style={{ color: specColor }}>
            {spec}
          </span>
        </div>
        <CustomSelect value={value} onChange={onChange} options={options} />
      </div>
    </div>
  );
}

interface DecimalInputProps {
  value: number;
  min: number;
  max?: number;
  ariaLabel?: string;
  className?: string;
  onChange: (next: number) => void;
}

/** Shared decimal/integer text input that avoids browser step/min traps while typing. */
function DecimalInput({
  value,
  min,
  max,
  ariaLabel,
  className,
  onChange,
}: DecimalInputProps) {
  const clamp = (raw: number) => {
    const rounded = Math.round(raw * 10000) / 10000;
    const lowerBounded = Math.max(min, rounded);
    return max !== undefined ? Math.min(max, lowerBounded) : lowerBounded;
  };

  const [draft, setDraft] = useState<string>(() => String(value));
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setDraft(String(value));
    }
  }, [value, isEditing]);

  const commitDraft = (raw: string) => {
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed) || (min > 0 && parsed <= 0)) {
      setDraft(String(value));
      return;
    }
    const next = clamp(parsed);
    onChange(next);
    setDraft(String(next));
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={draft}
      onFocus={() => setIsEditing(true)}
      onChange={(e) => {
        const normalized = e.target.value.replace(',', '.');
        if (normalized !== '' && !/^\d*(?:\.\d*)?$/.test(normalized)) return;
        setDraft(normalized);
        const parsed = parseFloat(normalized);
        if (Number.isFinite(parsed) && parsed >= min && (max === undefined || parsed <= max)) {
          onChange(Math.round(parsed * 10000) / 10000);
        }
      }}
      onBlur={() => {
        setIsEditing(false);
        commitDraft(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          const parsed = parseFloat(draft);
          const needsNormalization = !Number.isFinite(parsed) || parsed < min || (max !== undefined && parsed > max);
          if (needsNormalization) {
            e.preventDefault();
            setIsEditing(false);
            commitDraft(draft);
          } else {
            setIsEditing(false);
            setDraft(String(clamp(parsed)));
          }
        }
      }}
      className={className}
    />
  );
}

interface StepperNumberBoxProps {
  value: number;
  min: number;
  max?: number;
  arrowStep?: number;
  prefix?: string;
  suffix?: string;
  widthClass?: string;
  onChange: (next: number) => void;
}

/** Joined metallic stepper field supporting arbitrary integers and decimals with FICSIT orange arrows. */
function StepperNumberBox({
  value,
  min,
  max,
  arrowStep = 1,
  prefix,
  suffix,
  widthClass = 'w-12',
  onChange,
}: StepperNumberBoxProps) {
  const clamp = (raw: number) => {
    const rounded = Math.round(raw * 10000) / 10000;
    const lowerBounded = Math.max(min, rounded);
    return max !== undefined ? Math.min(max, lowerBounded) : lowerBounded;
  };

  const stepBy = (delta: number) => {
    let nextRaw = value + delta;
    // Avoid getting stuck on fractional minimums (like 0.001 -> 10.001 -> 30.001) when using large arrow steps.
    if (delta < 0 && value > 1 && nextRaw <= 0 && min < 1) {
      nextRaw = 1;
    } else if (delta >= 1 && value === min && min < 0.1) {
      nextRaw = delta;
    }
    onChange(clamp(nextRaw));
  };

  return (
    <div className="sf-prod-stepper">
      {prefix && (
        <span className="flex items-center px-2 text-[10px] font-mono font-bold text-[#94a3b8] bg-[#131823] border-r border-[#232b3d] select-none">
          {prefix}
        </span>
      )}
      <div className="flex items-center gap-1 px-2 py-1">
        <DecimalInput
          value={value}
          min={min}
          max={max}
          onChange={onChange}
          className={`${widthClass} text-right text-xs font-mono font-black text-white bg-transparent border-none outline-none tabular-nums`}
        />
        {suffix && (
          <span className="text-[9.5px] font-mono font-bold text-[#7c8596] select-none">
            {suffix}
          </span>
        )}
      </div>
      <div className="flex flex-col border-l border-[#232b3d] bg-[#101520]">
        <button
          type="button"
          onClick={() => stepBy(arrowStep)}
          aria-label="Increase value"
          className="px-1.5 flex-1 flex items-center justify-center text-[#f48721] hover:bg-[#f48721]/20 hover:text-[#ffb263] transition-colors cursor-pointer"
        >
          <ChevronUp size={10} strokeWidth={3} />
        </button>
        <button
          type="button"
          onClick={() => stepBy(-arrowStep)}
          aria-label="Decrease value"
          className="px-1.5 flex-1 flex items-center justify-center text-[#f48721] hover:bg-[#f48721]/20 hover:text-[#ffb263] border-t border-[#1e2536] transition-colors cursor-pointer"
        >
          <ChevronDown size={10} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}

interface InputFormProps {
  onCalculate: (
    itemId: string,
    rate: number,
    minerId: MachineId,
    beltId: BeltId,
    recipeSelections: RecipeSelectionMap,
    targets?: TargetOutput[],
    pipeTier?: 'mk1' | 'mk2',
    extractorTier?: string,
    overclock?: number,
    somersloopMultiplier?: number,
    wholeMachineMode?: boolean,
    availableInputs?: Record<string, number>,
    costMultiplier?: number,
    powerMultiplier?: number,
    disableAnimations?: boolean,
    defaultNodePurity?: NodePurity
  ) => void;
  initialValues?: {
    itemId: string;
    rate: number;
    minerId: MachineId;
    beltId: BeltId;
    recipeSelections?: RecipeSelectionMap;
    targets?: TargetOutput[];
    pipeTier?: 'mk1' | 'mk2';
    extractorTier?: string;
    overclock?: number;
    somersloopMultiplier?: number;
    wholeMachineMode?: boolean;
    availableInputs?: Record<string, number>;
    costMultiplier?: number;
    powerMultiplier?: number;
    disableAnimations?: boolean;
    defaultNodePurity?: NodePurity;
  };
}

interface MultiplierSelectorProps {
  label: string;
  hint: string;
  value: number;
  presets: readonly number[];
  onChange: (next: number) => void;
}

/** Shared preset + custom multiplier control for World Settings (DRY). */
function MultiplierSelector({ label, hint, value, presets, onChange }: MultiplierSelectorProps) {
  const [draft, setDraft] = useState<string>(formatMultiplier(value));
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setDraft(formatMultiplier(value));
    }
  }, [value, isEditing]);

  const commitDraft = (raw: string) => {
    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      const normalized = normalizeMultiplier(parsed, 1);
      onChange(normalized);
      setDraft(formatMultiplier(normalized));
    } else {
      setDraft(formatMultiplier(value));
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-[9px] font-mono tracking-[0.18em] text-[#8E9299] uppercase font-semibold">{label}</span>
          <span className="text-[9px] font-mono text-[#555b66]">{hint}</span>
        </div>
        <span
          className="text-xs font-black font-mono px-1.5 py-0.5 rounded"
          style={{
            background: Math.abs(value - 1) > 1e-9 ? 'rgba(244,135,33,0.14)' : '#121418',
            border: `1px solid ${Math.abs(value - 1) > 1e-9 ? '#f4872150' : '#23262d'}`,
            color: Math.abs(value - 1) > 1e-9 ? '#f48721' : '#d4d3d0',
          }}
        >
          {formatMultiplier(value)}×
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {presets.map((preset) => {
          const isActive = Math.abs(value - preset) < 1e-6;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(preset)}
              className="px-2 py-1 text-[10px] font-mono font-bold rounded transition-colors cursor-pointer"
              style={{
                background: isActive ? '#f48721' : '#0d0f12',
                border: `1px solid ${isActive ? '#f48721' : '#23262d'}`,
                color: isActive ? '#000' : '#8E9299',
              }}
            >
              {formatMultiplier(preset)}×
            </button>
          );
        })}

        <div className="flex items-center gap-1 ml-auto px-2 py-0.5 rounded" style={{ background: '#0d0f12', border: '1px solid #23262d' }}>
          <span className="text-[8px] font-mono uppercase tracking-wider text-[#555b66]">Custom</span>
          <input
            type="number"
            min={MIN_WORLD_MULTIPLIER}
            max={MAX_WORLD_MULTIPLIER}
            step="any"
            value={draft}
            aria-label={`${label} custom value`}
            onFocus={() => setIsEditing(true)}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              const parsed = parseFloat(raw);
              if (Number.isFinite(parsed) && parsed >= MIN_WORLD_MULTIPLIER && parsed <= MAX_WORLD_MULTIPLIER) {
                onChange(normalizeMultiplier(parsed, 1));
              }
            }}
            onBlur={() => {
              setIsEditing(false);
              commitDraft(draft);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setIsEditing(false);
                commitDraft(draft);
              }
            }}
            className="w-12 text-right text-[10px] font-mono font-bold text-[#e4e3e0] bg-transparent border-none outline-none"
          />
          <span className="text-[9px] font-mono text-[#555b66]">×</span>
        </div>
      </div>
    </div>
  );
}

function formatRecipeLabel(recipeId: RecipeId): string {
  return recipeId
    .replace(/^recipe_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

export function InputForm({ onCalculate, initialValues }: InputFormProps) {
  const [targets, setTargets] = useState<TargetOutput[]>(
    initialValues?.targets || [
      {
        itemId: initialValues?.itemId || 'reinforced_iron_plate',
        rate: initialValues?.rate || 120,
        mode: 'rate',
        machineCount: 1,
        beltTier: 'mk1',
        beltCount: 1,
        pipeTier: 'mk1',
        pipeCount: 1,
        nodeMinerId: 'miner_mk1',
        nodeClockSpeed: 100,
      }
    ]
  );
  const [minerId, setMinerId] = useState<MachineId>(initialValues?.minerId || 'miner_mk1');
  const [beltId, setBeltId] = useState<BeltId>(initialValues?.beltId || 'mk1');
  
  // New States
  const [pipeTier, setPipeTier] = useState<'mk1' | 'mk2'>(initialValues?.pipeTier || 'mk1');
  const [extractorTier, setExtractorTier] = useState<string>(initialValues?.extractorTier || 'mk1');
  const [overclock, setOverclock] = useState<number>(initialValues?.overclock ?? 100);
  const [somersloopMultiplier, setSomersloopMultiplier] = useState<number>(initialValues?.somersloopMultiplier ?? 1);
  const [wholeMachineMode, setWholeMachineMode] = useState<boolean>(initialValues?.wholeMachineMode ?? false);
  const [costMultiplier, setCostMultiplier] = useState<number>(initialValues?.costMultiplier ?? DEFAULT_WORLD_SETTINGS.recipeCostMultiplier);
  const [powerMultiplier, setPowerMultiplier] = useState<number>(initialValues?.powerMultiplier ?? DEFAULT_WORLD_SETTINGS.powerMultiplier);
  const [defaultNodePurity, setDefaultNodePurity] = useState<NodePurity>(initialValues?.defaultNodePurity ?? DEFAULT_WORLD_SETTINGS.defaultNodePurity);
  const [disableAnimations, setDisableAnimations] = useState<boolean>(initialValues?.disableAnimations ?? false);
  const [activeDrawer, setActiveDrawer] = useState<'alt' | 'world' | 'tuning' | null>(() =>
    hasActiveWorldSettings({
      recipeCostMultiplier: initialValues?.costMultiplier,
      powerMultiplier: initialValues?.powerMultiplier,
      defaultNodePurity: initialValues?.defaultNodePurity,
    })
      ? 'world'
      : null
  );
  const toggleDrawer = (drawer: 'alt' | 'world' | 'tuning') =>
    setActiveDrawer((prev) => (prev === drawer ? null : drawer));

  // Items the user already has available (imports). The solver consumes these
  // and only produces the shortfall. Stored as rows; sent as a {itemId: rate} map.
  const [availableInputs, setAvailableInputs] = useState<{ itemId: string; rate: number }[]>(
    () => Object.entries(initialValues?.availableInputs || {}).map(([itemId, rate]) => ({ itemId, rate }))
  );
  const [isInputsOpen, setIsInputsOpen] = useState((Object.keys(initialValues?.availableInputs || {}).length) > 0);
  const [editingSupplyIndex, setEditingSupplyIndex] = useState<number | null>(null);

  const [recipeSelections, setRecipeSelections] = useState<RecipeSelectionMap>(initialValues?.recipeSelections || {});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTargetIndex, setEditingTargetIndex] = useState<number | null>(null);

  // Synchronize local state when inputs, targets, or selections are modified
  const updateFormState = (
    nextTargets: TargetOutput[],
    nextMinerId: MachineId = minerId,
    nextBeltId: BeltId = beltId,
    nextRecipeSelections: RecipeSelectionMap = recipeSelections
  ) => {
    setTargets(nextTargets);
    setMinerId(nextMinerId);
    setBeltId(nextBeltId);
    setRecipeSelections(nextRecipeSelections);
  };

  React.useEffect(() => {
    if (initialValues) {
      const initialTargets = initialValues.targets || [
        {
          itemId: initialValues.itemId,
          rate: initialValues.rate,
          mode: 'rate',
          machineCount: 1,
          beltTier: 'mk1',
          beltCount: 1,
          pipeTier: 'mk1',
          pipeCount: 1,
          nodeMinerId: 'miner_mk1',
          nodeClockSpeed: 100,
        }
      ];

      const targetsMatch = JSON.stringify(targets) === JSON.stringify(initialTargets);
      if (!targetsMatch) {
        setTargets(initialTargets);
      }
      if (minerId !== initialValues.minerId) {
        setMinerId(initialValues.minerId);
      }
      if (beltId !== initialValues.beltId) {
        setBeltId(initialValues.beltId);
      }
      if (initialValues.pipeTier && pipeTier !== initialValues.pipeTier) {
        setPipeTier(initialValues.pipeTier);
      }
      if (initialValues.extractorTier && extractorTier !== initialValues.extractorTier) {
        setExtractorTier(initialValues.extractorTier);
      }
      if (initialValues.overclock !== undefined && overclock !== initialValues.overclock) {
        setOverclock(initialValues.overclock);
      }
      if (initialValues.somersloopMultiplier !== undefined && somersloopMultiplier !== initialValues.somersloopMultiplier) {
        setSomersloopMultiplier(initialValues.somersloopMultiplier);
      }
      if (initialValues.wholeMachineMode !== undefined && wholeMachineMode !== initialValues.wholeMachineMode) {
        setWholeMachineMode(initialValues.wholeMachineMode);
      }
      if (initialValues.costMultiplier !== undefined && costMultiplier !== initialValues.costMultiplier) {
        setCostMultiplier(initialValues.costMultiplier);
      }
      if (initialValues.powerMultiplier !== undefined && powerMultiplier !== initialValues.powerMultiplier) {
        setPowerMultiplier(initialValues.powerMultiplier);
      }
      if (initialValues.defaultNodePurity !== undefined && defaultNodePurity !== initialValues.defaultNodePurity) {
        setDefaultNodePurity(initialValues.defaultNodePurity);
      }
      if (initialValues.disableAnimations !== undefined && disableAnimations !== initialValues.disableAnimations) {
        setDisableAnimations(initialValues.disableAnimations);
      }
      // NOTE: availableInputs is intentionally NOT synced from initialValues here.
      // It is user-driven local state pushed to the plan on Calculate; syncing it
      // back would wipe a just-added row whenever App re-issues lastInput.
      const recipesMatch = JSON.stringify(recipeSelections) === JSON.stringify(initialValues.recipeSelections || {});
      if (!recipesMatch) {
        setRecipeSelections(initialValues.recipeSelections || {});
      }
    }
  }, [initialValues]);

  // Collapse the supply rows into a {itemId: rate} map (last entry wins on dupes).
  const buildAvailableInputsMap = (): Record<string, number> => {
    const map: Record<string, number> = {};
    for (const inp of availableInputs) {
      if (inp.itemId && items[inp.itemId] && inp.rate > 0) {
        map[inp.itemId] = (map[inp.itemId] || 0) + inp.rate;
      }
    }
    return map;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (targets.length > 0) {
      onCalculate(
        targets[0].itemId,
        targets[0].rate,
        minerId,
        beltId,
        recipeSelections,
        targets,
        pipeTier,
        extractorTier,
        overclock,
        somersloopMultiplier,
        wholeMachineMode,
        buildAvailableInputsMap(),
        costMultiplier,
        powerMultiplier,
        disableAnimations,
        defaultNodePurity
      );
    }
  };

  const availableMiners = Object.values(machines).filter(m => m.id.startsWith('miner'));
  const availableBelts = Object.values(belts);

  // Inspect the production chain so we only surface controls that are relevant:
  // the extractor tier (only when a fluid extractor is used) and the pipe tier
  // (only when the chain actually transports a fluid).
  const chainUsage = React.useMemo(() => {
    try {
      return analyzeChainUsage(targets.map(t => t.itemId), recipeSelections);
    } catch {
      // On any analysis failure, fall back to showing the controls.
      return { machineIds: new Set<MachineId>(), usesExtractor: true, usesFluid: true };
    }
  }, [targets, recipeSelections]);

  const alternateRecipeCandidates = React.useMemo(() => {
    const candidatesMap = new Map<string, any>();
    for (const t of targets) {
      try {
        const itemCandidates = getAlternateRecipeCandidates(t.itemId, recipeSelections);
        for (const cand of itemCandidates) {
          candidatesMap.set(cand.itemId, cand);
        }
      } catch (err) {
        // Safe catch for partial or virtual items
      }
    }
    return Array.from(candidatesMap.values());
  }, [targets, recipeSelections]);

  const handleAlternateRecipeChange = (itemId: string, recipeId: string) => {
    const nextSelections: RecipeSelectionMap = { ...recipeSelections, [itemId]: recipeId };
    updateFormState(targets, minerId, beltId, nextSelections);
  };

  const altCount = Object.keys(recipeSelections).length;

  const minerBaseRate = (minerId === 'miner_mk3' ? 240 : minerId === 'miner_mk2' ? 120 : 60) * getNodePurityMultiplier(defaultNodePurity);
  const extractorSpec = extractorTier === 'mk3' ? '250%' : extractorTier === 'mk2' ? '200%' : '100%';
  const beltSpec = `${belts[beltId]?.capacity ?? 60}/m`;
  const pipeSpec = pipeTier === 'mk2' ? '600 m³/m' : '300 m³/m';

  return (
    <div className="sf-prod-armor-wrap relative w-full min-h-full flex flex-col">
      <form onSubmit={handleSubmit} className="sf-prod-armor-frame relative w-full flex-1 text-white">
        <span className="sf-prod-bracket sf-prod-bracket--lt" aria-hidden="true" />
        <span className="sf-prod-bracket sf-prod-bracket--lb" aria-hidden="true" />
        <span className="sf-prod-bracket sf-prod-bracket--rt" aria-hidden="true" />
        <span className="sf-prod-bracket sf-prod-bracket--rb" aria-hidden="true" />

        <div className="sf-prod-armor-core">
          <style dangerouslySetInnerHTML={{ __html: `
            .sf-tscroll::-webkit-scrollbar { width: 3px; }
            .sf-tscroll::-webkit-scrollbar-track { background: transparent; }
            .sf-tscroll::-webkit-scrollbar-thumb { background: #2a2d33; border-radius: 2px; }
            .sf-tscroll::-webkit-scrollbar-thumb:hover { background: #f48721; }
          ` }} />

          {/* ── Armored Header ── */}
          <div className="sf-prod-head relative z-10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="sf-power-hazard-chevrons" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="font-mono text-xs sm:text-sm font-black tracking-[0.14em] uppercase truncate">
                <span className="text-white">FICSIT</span>
                <span className="text-[#f48721]/80 mx-1.5">//</span>
                <span className="text-[#cbd5e1]">Production Control</span>
              </div>
            </div>
            <div className="sf-prod-target-pill shrink-0">
              <Zap size={12} className="fill-[#f48721]" />
              <span>{targets.length} {targets.length === 1 ? 'target' : 'targets'}</span>
            </div>
          </div>

          {/* ── Chamber 1: Target Outputs Armored Bay ── */}
          <div className="sf-prod-bay-frame relative z-10">
            <div className="sf-prod-bay-core flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Crosshair size={13} className="text-[#f48721]" />
                  <span className="text-[10px] font-mono tracking-[0.18em] text-[#e2e8f0] uppercase font-bold">
                    Target Outputs
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const newTargets = [...targets, {
                      itemId: 'iron_plate', rate: 60, mode: 'rate' as const,
                      machineCount: 1, beltTier: 'mk1' as const, beltCount: 1,
                      pipeTier: 'mk1' as const, pipeCount: 1,
                      nodeMinerId: 'miner_mk1' as const, nodeClockSpeed: 100,
                    }];
                    updateFormState(newTargets, minerId, beltId, recipeSelections);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono tracking-[0.14em] uppercase font-black text-[#f48721] hover:text-[#ffb263] hover:bg-[#f48721]/10 transition-colors cursor-pointer"
                >
                  <Plus size={11} strokeWidth={3} /> Add Target
                </button>
              </div>

              <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[210px] sf-tscroll">
                {targets.map((target, idx) => {
                  const itemData = items[target.itemId];
                  return (
                    <div
                      key={idx}
                      className="sf-prod-target-card shrink-0 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 px-3 py-2"
                    >
                      {/* Backlit Target Item Selector */}
                      <button
                        type="button"
                        onClick={() => { setEditingTargetIndex(idx); setIsModalOpen(true); }}
                        className="flex items-center gap-3 flex-1 min-w-[175px] group cursor-pointer text-left"
                        style={{ outline: 'none' }}
                        title="Change target item"
                      >
                        <div className="sf-power-icon-lit w-11 h-11 p-1.5">
                          {itemData?.imageUrl && (
                            <AppImage idKey={itemData.id} fallbackUrl={itemData.imageUrl} alt={itemData.name} className="w-full h-full object-contain" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-black text-[#f8fafc] group-hover:text-[#f48721] transition-colors truncate">
                              {itemData?.name || 'Select Item'}
                            </span>
                            <ChevronDown size={12} className="text-[#64748b] group-hover:text-[#f48721] transition-colors shrink-0" />
                          </div>
                          <span className="text-[9px] font-mono tracking-[0.14em] uppercase text-[#7c8596] block">
                            Click to swap target
                          </span>
                        </div>
                      </button>

                      {/* Mode & Numeric Controls */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <div className="relative flex items-center rounded-[5px] px-2.5 py-1.5 bg-[#0e131d] border border-[#2b3448] hover:border-[#f48721]/60 transition-colors">
                          <select
                            value={target.mode || 'rate'}
                            onChange={(e) => {
                              const newTargets = [...targets];
                              const mode = e.target.value as TargetMode;
                              newTargets[idx].mode = mode;
                              if (mode === 'machine' && !newTargets[idx].recipeId) {
                                newTargets[idx].machineCount = 1;
                                const ar = recipes.filter(r => r.outputItemId === target.itemId);
                                newTargets[idx].recipeId = ar[0]?.id || '';
                              } else if (mode === 'belt' && !newTargets[idx].beltTier) {
                                newTargets[idx].beltTier = 'mk1'; newTargets[idx].beltCount = 1;
                              } else if (mode === 'pipe' && !newTargets[idx].pipeTier) {
                                newTargets[idx].pipeTier = 'mk1'; newTargets[idx].pipeCount = 1;
                              } else if (mode === 'resource' && !newTargets[idx].nodeMinerId) {
                                newTargets[idx].nodeMinerId = 'miner_mk1'; newTargets[idx].nodeClockSpeed = 100;
                              }
                              updateFormState(newTargets, minerId, beltId, recipeSelections);
                            }}
                            className="text-[11px] font-mono font-bold text-[#e2e8f0] bg-transparent border-none outline-none cursor-pointer pr-4 appearance-none"
                          >
                            <option value="rate" className="bg-[#111214]">Items/min</option>
                            <option value="machine" className="bg-[#111214]">Machines</option>
                            <option value="belt" className="bg-[#111214]">Belts</option>
                            <option value="pipe" className="bg-[#111214]">Pipes</option>
                            <option value="resource" className="bg-[#111214]">Resource Node</option>
                          </select>
                          <ChevronDown size={11} className="text-[#8E9299] pointer-events-none absolute right-2" />
                        </div>

                        {/* Rate mode */}
                        {(target.mode === 'rate' || !target.mode) && (
                          <StepperNumberBox
                            value={target.rate}
                            min={0.001}
                            arrowStep={10}
                            suffix="/m"
                            widthClass="w-16"
                            onChange={(next) => {
                              const n = [...targets];
                              n[idx] = { ...n[idx], rate: next };
                              updateFormState(n, minerId, beltId, recipeSelections);
                            }}
                          />
                        )}

                        {/* Machine mode */}
                        {target.mode === 'machine' && (
                          <>
                            <div className="relative flex items-center rounded-[5px] px-2.5 py-1.5 bg-[#0e131d] border border-[#2b3448] hover:border-[#f48721]/60 transition-colors">
                              <select
                                value={target.recipeId || ''}
                                onChange={(e) => { const n = [...targets]; n[idx] = { ...n[idx], recipeId: e.target.value }; updateFormState(n, minerId, beltId, recipeSelections); }}
                                className="text-[11px] font-mono text-[#e2e8f0] bg-transparent border-none outline-none cursor-pointer pr-4 appearance-none max-w-[155px]"
                              >
                                {recipes.filter(r => r.outputItemId === target.itemId).map(r => (
                                  <option key={r.id} value={r.id} className="bg-[#111214]">{r.name || formatRecipeLabel(r.id)} ({r.outputRate}/m)</option>
                                ))}
                                {recipes.filter(r => r.outputItemId === target.itemId).length === 0 && <option value="" className="bg-[#111214]">No recipes</option>}
                              </select>
                              <ChevronDown size={11} className="text-[#8E9299] pointer-events-none absolute right-2" />
                            </div>
                            <StepperNumberBox
                              value={target.machineCount ?? 1}
                              min={0.1}
                              arrowStep={1}
                              prefix="×"
                              widthClass="w-12"
                              onChange={(next) => {
                                const n = [...targets];
                                n[idx] = { ...n[idx], machineCount: next };
                                updateFormState(n, minerId, beltId, recipeSelections);
                              }}
                            />
                          </>
                        )}

                        {/* Belt mode */}
                        {target.mode === 'belt' && (
                          <>
                            <div className="relative flex items-center rounded-[5px] px-2.5 py-1.5 bg-[#0e131d] border border-[#2b3448] hover:border-[#f48721]/60 transition-colors">
                              <select
                                value={target.beltTier || 'mk1'}
                                onChange={(e) => { const n = [...targets]; n[idx] = { ...n[idx], beltTier: e.target.value as BeltId }; updateFormState(n, minerId, beltId, recipeSelections); }}
                                className="text-[11px] font-mono text-[#e2e8f0] bg-transparent border-none outline-none cursor-pointer pr-4 appearance-none"
                              >
                                {availableBelts.map(b => <option key={b.id} value={b.id} className="bg-[#111214]">{b.name}</option>)}
                              </select>
                              <ChevronDown size={11} className="text-[#8E9299] pointer-events-none absolute right-2" />
                            </div>
                            <StepperNumberBox
                              value={target.beltCount ?? 1}
                              min={0.1}
                              arrowStep={1}
                              prefix="×"
                              widthClass="w-12"
                              onChange={(next) => {
                                const n = [...targets];
                                n[idx] = { ...n[idx], beltCount: next };
                                updateFormState(n, minerId, beltId, recipeSelections);
                              }}
                            />
                          </>
                        )}

                        {/* Pipe mode */}
                        {target.mode === 'pipe' && (
                          <>
                            <div className="relative flex items-center rounded-[5px] px-2.5 py-1.5 bg-[#0e131d] border border-[#2b3448] hover:border-[#f48721]/60 transition-colors">
                              <select
                                value={target.pipeTier || 'mk1'}
                                onChange={(e) => { const n = [...targets]; n[idx] = { ...n[idx], pipeTier: e.target.value as 'mk1' | 'mk2' }; updateFormState(n, minerId, beltId, recipeSelections); }}
                                className="text-[11px] font-mono text-[#e2e8f0] bg-transparent border-none outline-none cursor-pointer pr-4 appearance-none"
                              >
                                <option value="mk1" className="bg-[#111214]">Mk.1 (300/m)</option>
                                <option value="mk2" className="bg-[#111214]">Mk.2 (600/m)</option>
                              </select>
                              <ChevronDown size={11} className="text-[#8E9299] pointer-events-none absolute right-2" />
                            </div>
                            <StepperNumberBox
                              value={target.pipeCount ?? 1}
                              min={0.1}
                              arrowStep={1}
                              prefix="×"
                              widthClass="w-12"
                              onChange={(next) => {
                                const n = [...targets];
                                n[idx] = { ...n[idx], pipeCount: next };
                                updateFormState(n, minerId, beltId, recipeSelections);
                              }}
                            />
                          </>
                        )}

                        {/* Resource mode */}
                        {target.mode === 'resource' && (
                          <>
                            <select
                              value={target.nodePurity || defaultNodePurity}
                              onChange={(e) => { const n = [...targets]; n[idx] = { ...n[idx], nodePurity: e.target.value as NodePurity }; updateFormState(n, minerId, beltId, recipeSelections); }}
                              className="text-[10.5px] font-mono text-[#e2e8f0] bg-[#0e131d] border border-[#2b3448] rounded-[5px] px-2 py-1.5 outline-none cursor-pointer"
                            >
                              <option value="impure" className="bg-[#111214]">Impure</option>
                              <option value="normal" className="bg-[#111214]">Normal</option>
                              <option value="pure" className="bg-[#111214]">Pure</option>
                            </select>
                            <select
                              value={target.nodeMinerId || 'miner_mk1'}
                              onChange={(e) => { const n = [...targets]; n[idx] = { ...n[idx], nodeMinerId: e.target.value as MachineId }; updateFormState(n, minerId, beltId, recipeSelections); }}
                              className="text-[10.5px] font-mono text-[#e2e8f0] bg-[#0e131d] border border-[#2b3448] rounded-[5px] px-2 py-1.5 outline-none cursor-pointer"
                            >
                              {availableMiners.map(m => <option key={m.id} value={m.id} className="bg-[#111214]">{m.name.replace('Miner ', '')}</option>)}
                            </select>
                            <StepperNumberBox
                              value={target.nodeClockSpeed ?? 100}
                              min={1}
                              max={250}
                              arrowStep={25}
                              suffix="%"
                              widthClass="w-12"
                              onChange={(next) => {
                                const n = [...targets];
                                n[idx] = { ...n[idx], nodeClockSpeed: next };
                                updateFormState(n, minerId, beltId, recipeSelections);
                              }}
                            />
                          </>
                        )}

                        {/* Remove */}
                        {targets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => { const n = targets.filter((_, i) => i !== idx); updateFormState(n, minerId, beltId, recipeSelections); }}
                            className="p-1 text-[#64748b] hover:text-[#ef4444] transition-colors cursor-pointer"
                            title="Remove target"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Chamber 2: Available Inputs & Extraction Hardware Bay ── */}
          <div className="sf-prod-bay-frame relative z-10">
            <div className="sf-prod-bay-core flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsInputsOpen(o => !o)}
                  className="flex items-center gap-2 text-[10px] font-mono tracking-[0.18em] uppercase font-bold transition-colors cursor-pointer"
                  style={{ color: availableInputs.length > 0 ? '#2dd4bf' : '#e2e8f0' }}
                >
                  <Package size={13} className={availableInputs.length > 0 ? 'text-[#2dd4bf]' : 'text-[#cbd5e1]'} />
                  <span>Available Inputs</span>
                  {availableInputs.length > 0 && (
                    <span className="px-1.5 py-[1px] rounded bg-[#2dd4bf] text-black text-[9px] font-black">
                      {availableInputs.length}
                    </span>
                  )}
                  {isInputsOpen ? <ChevronDown size={11} className="text-[#7c8596]" /> : <ChevronRight size={11} className="text-[#7c8596]" />}
                </button>
                <button
                  type="button"
                  onClick={() => { setIsInputsOpen(true); setAvailableInputs(prev => [...prev, { itemId: 'iron_ingot', rate: 60 }]); }}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono tracking-[0.14em] uppercase font-black text-[#f48721] hover:text-[#ffb263] hover:bg-[#f48721]/10 transition-colors cursor-pointer"
                >
                  <Plus size={11} strokeWidth={3} /> Add Input
                </button>
              </div>

              {isInputsOpen && (
                <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[160px] sf-tscroll">
                  {availableInputs.length === 0 ? (
                    <div className="sf-prod-hardware-card text-[10px] font-mono text-[#7c8596] leading-relaxed px-3 py-2">
                      Declare items you already produce or import. The planner consumes them as free sources and only builds the shortfall.
                    </div>
                  ) : availableInputs.map((inp, idx) => {
                    const itemData = items[inp.itemId];
                    return (
                      <div key={idx} className="sf-prod-hardware-card shrink-0 flex items-center gap-2 px-2.5 py-1.5">
                        <button
                          type="button"
                          onClick={() => { setEditingSupplyIndex(idx); setIsModalOpen(true); }}
                          className="flex items-center gap-2 flex-1 min-w-0 group cursor-pointer"
                          style={{ outline: 'none' }}
                        >
                          <div className="sf-power-icon-lit w-7 h-7 p-0.5 shrink-0">
                            {itemData?.imageUrl && (
                              <AppImage idKey={itemData.id} fallbackUrl={itemData.imageUrl} alt={itemData.name} className="w-full h-full object-contain" />
                            )}
                          </div>
                          <span className="text-xs font-semibold text-[#e2e8f0] group-hover:text-white transition-colors truncate">{itemData?.name || 'Select Item'}</span>
                          <ChevronDown size={10} className="text-[#555b66] group-hover:text-[#2dd4bf] transition-colors shrink-0 ml-auto" />
                        </button>

                        <div className="flex items-center gap-1 rounded px-2 py-1 focus-within:border-[#2dd4bf]" style={{ background: '#080a0f', border: '1px solid #262e40' }}>
                          <DecimalInput
                            value={inp.rate}
                            min={0}
                            ariaLabel={`${itemData?.name || inp.itemId} available rate`}
                            onChange={(next) => {
                              const n = [...availableInputs];
                              n[idx] = { ...n[idx], rate: next };
                              setAvailableInputs(n);
                            }}
                            className="w-16 text-right text-xs font-mono font-bold text-[#2dd4bf] bg-transparent border-none outline-none tabular-nums"
                          />
                          <span className="text-[9px] text-[#6b7280] font-mono">/m</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setAvailableInputs(availableInputs.filter((_, i) => i !== idx))}
                          className="p-1 text-[#4b5563] hover:text-[#ef4444] transition-colors cursor-pointer"
                          title="Remove input"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Miner & Belt Cards Inside Chamber 2 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <HardwareBaselineCard
                  label="Miner"
                  spec={`${minerBaseRate}/m`}
                  specColor="#f48721"
                  iconIdKey={minerId}
                  iconFallbackUrl={machines[minerId]?.imageUrl}
                  value={minerId}
                  onChange={(val) => updateFormState(targets, val as MachineId, beltId, recipeSelections)}
                  options={availableMiners.map(m => ({ value: m.id, label: m.name }))}
                />

                {chainUsage.usesExtractor && (
                  <HardwareBaselineCard
                    label="Extractor"
                    spec={extractorSpec}
                    specColor="#f48721"
                    iconIdKey="water_extractor"
                    iconFallbackUrl={machines['water_extractor']?.imageUrl}
                    value={extractorTier}
                    onChange={(val) => setExtractorTier(val)}
                    options={[
                      { value: 'mk1', label: 'Mk.1 · 100%' },
                      { value: 'mk2', label: 'Mk.2 · 200%' },
                      { value: 'mk3', label: 'Mk.3 · 250%' },
                    ]}
                  />
                )}

                <HardwareBaselineCard
                  label="Belt"
                  spec={beltSpec}
                  specColor="#f48721"
                  iconIdKey={`conveyor_belt_${beltId}`}
                  value={beltId}
                  onChange={(val) => updateFormState(targets, minerId, val as BeltId, recipeSelections)}
                  options={availableBelts.map(b => ({ value: b.id, label: b.name }))}
                />

                {chainUsage.usesFluid && (
                  <HardwareBaselineCard
                    label="Pipe"
                    spec={pipeSpec}
                    specColor="#38bdf8"
                    iconIdKey={pipeTier === 'mk2' ? 'pipeline_mk2' : 'pipeline'}
                    value={pipeTier}
                    onChange={(val) => setPipeTier(val as 'mk1' | 'mk2')}
                    options={[
                      { value: 'mk1', label: 'Mk.1 · 300/m' },
                      { value: 'mk2', label: 'Mk.2 · 600/m' },
                    ]}
                  />
                )}
              </div>
            </div>
          </div>

          {/* ── Bottom Armored Control Dock & Primary CTA ── */}
          <div className="relative z-10 flex flex-wrap md:flex-nowrap items-center justify-between gap-1.5 pt-0.5 mt-auto">
            <div className="flex flex-wrap md:flex-nowrap items-center gap-1 min-w-0">
              {/* Alt Recipes */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleDrawer('alt')}
                  className={`sf-prod-dock-btn ${activeDrawer === 'alt' || altCount > 0 ? 'is-active' : ''}`}
                >
                  <FlaskConical size={12} />
                  <span>Alt Recipes</span>
                  {altCount > 0 && (
                    <span className="bg-[#f48721] text-black text-[8.5px] font-black rounded px-1">
                      {altCount}
                    </span>
                  )}
                  {activeDrawer === 'alt' ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                </button>
                {altCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setRecipeSelections({}); }}
                    className="p-1 text-[#6b7280] hover:text-[#f48721] transition-colors cursor-pointer"
                    title="Reset alt recipes"
                  >
                    <RotateCcw size={11} />
                  </button>
                )}
              </div>

              {/* World Settings */}
              {(() => {
                const worldActive = hasActiveWorldSettings({
                  recipeCostMultiplier: costMultiplier,
                  powerMultiplier,
                  defaultNodePurity,
                });
                const activeSummaryParts: string[] = [];
                if (Math.abs(costMultiplier - 1) > 1e-9) activeSummaryParts.push(`${formatMultiplier(costMultiplier)}× Cost`);
                if (Math.abs(powerMultiplier - 1) > 1e-9) activeSummaryParts.push(`${formatMultiplier(powerMultiplier)}× Pwr`);
                if (defaultNodePurity !== 'normal') activeSummaryParts.push(defaultNodePurity.toUpperCase());
                return (
                  <button
                    type="button"
                    onClick={() => toggleDrawer('world')}
                    title="Satisfactory 1.2 World Settings / Game Mode Multipliers (Recipe Cost, Power Consumption, Node Purity)"
                    className={`sf-prod-dock-btn shrink-0 ${activeDrawer === 'world' || worldActive ? 'is-active' : ''}`}
                  >
                    <Globe size={12} />
                    <span>World Settings</span>
                    {activeSummaryParts.length > 0 && (
                      <span className="bg-[#f48721] text-black text-[8.5px] font-black rounded px-1">
                        {activeSummaryParts.join(' · ')}
                      </span>
                    )}
                    {activeDrawer === 'world' ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                  </button>
                );
              })()}

              {/* Machine Tuning toggle */}
              {(() => {
                const isTuned = overclock !== 100 || somersloopMultiplier !== 1 || disableAnimations;
                return (
                  <button
                    type="button"
                    onClick={() => toggleDrawer('tuning')}
                    className={`sf-prod-dock-btn shrink-0 ${activeDrawer === 'tuning' || isTuned ? 'is-active' : ''}`}
                  >
                    <SlidersHorizontal size={12} />
                    <span>{isTuned ? 'Tuned' : 'Tuning'}</span>
                    {activeDrawer === 'tuning' ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                  </button>
                );
              })()}

              {/* Whole Machines toggle */}
              <button
                type="button"
                onClick={() => setWholeMachineMode(v => !v)}
                title="Round every machine up to a whole unit (no fractional clocks); route the surplus to an Awesome Sink"
                className="sf-prod-dock-btn shrink-0"
                style={
                  wholeMachineMode
                    ? {
                        borderColor: 'rgba(74, 222, 128, 0.55)',
                        color: '#4ade80',
                        background: 'linear-gradient(180deg, rgba(34, 197, 94, 0.16) 0%, rgba(16, 20, 30, 0.96) 100%)',
                      }
                    : undefined
                }
              >
                <Box size={12} />
                <span>Whole Machines</span>
              </button>
            </div>

            {/* Primary Armored CTA */}
            <button
              type="submit"
              className="sf-prod-calc-btn shrink-0 w-full md:w-auto"
            >
              <span className="sf-btn-scanner absolute inset-0 pointer-events-none z-10" />
              <Calculator size={13} className="relative z-20" />
              <span className="relative z-20">Calculate Flow</span>
            </button>
          </div>

        {/* ── Drawer: Alternate Recipes ── */}
        {activeDrawer === 'alt' && (
          <div className="sf-plate-well relative z-10 flex flex-col gap-3 px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={11} className="text-[#f48721]" />
                <span className="text-[9px] font-mono tracking-[0.22em] text-[#f48721] uppercase font-bold">
                  Alternate Recipes ({alternateRecipeCandidates.length})
                </span>
              </div>
              {altCount > 0 && (
                <button
                  type="button"
                  onClick={() => setRecipeSelections({})}
                  className="flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-[#8E9299] hover:text-[#f48721] transition-colors cursor-pointer"
                >
                  <RotateCcw size={10} />
                  <span>Reset Defaults</span>
                </button>
              )}
            </div>
            {alternateRecipeCandidates.length === 0 ? (
              <div className="text-[10px] text-[#6b7280] font-mono px-2.5 py-2 rounded" style={{ border: '1px solid #1e2128', background: '#0d0f12' }}>
                No alternate recipes available for this production chain.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1 sf-tscroll">
                {alternateRecipeCandidates.map((candidate) => (
                  <div key={candidate.itemId} className="flex flex-col gap-1">
                    <label className="text-[9px] font-mono tracking-widest text-[#8E9299] uppercase">
                      {items[candidate.itemId]?.name || candidate.itemId}
                    </label>
                    <CustomSelect
                      value={candidate.selectedRecipeId}
                      onChange={(value) => handleAlternateRecipeChange(candidate.itemId, value)}
                      options={candidate.recipes.map((recipe) => {
                        const rName = recipe.name || formatRecipeLabel(recipe.id);
                        const machName = machines[recipe.machineId]?.name || recipe.machineId;
                        const power = machines[recipe.machineId]?.powerUsage || 0;
                        const inputsStr = recipe.inputs
                          .map((inp) => `${inp.rate}/m ${items[inp.itemId]?.name || inp.itemId}`)
                          .join(', ');
                        return {
                          value: recipe.id,
                          label: `${rName} (${recipe.outputRate}/m) - In: ${inputsStr} (${machName}, ${power} MW)`,
                        };
                      })}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Drawer: World Settings (Satisfactory 1.2 Game Modes) ── */}
        {activeDrawer === 'world' && (
          <div className="sf-plate-well relative z-10 flex flex-col gap-3.5 px-4 py-3">

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe size={11} className="text-[#f48721]" />
                <span className="text-[9px] font-mono tracking-[0.22em] text-[#f48721] uppercase font-bold">
                  World Settings // Game Mode Multipliers (1.2)
                </span>
              </div>
              {hasActiveWorldSettings({
                recipeCostMultiplier: costMultiplier,
                powerMultiplier,
                defaultNodePurity,
              }) && (
                <button
                  type="button"
                  onClick={() => {
                    setCostMultiplier(DEFAULT_WORLD_SETTINGS.recipeCostMultiplier);
                    setPowerMultiplier(DEFAULT_WORLD_SETTINGS.powerMultiplier);
                    setDefaultNodePurity(DEFAULT_WORLD_SETTINGS.defaultNodePurity);
                  }}
                  className="flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-[#8E9299] hover:text-[#f48721] transition-colors cursor-pointer"
                  title="Reset World Settings to 1× Vanilla defaults"
                >
                  <RotateCcw size={10} />
                  <span>Reset 1×</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <MultiplierSelector
                label="Recipe Parts Cost Multiplier"
                hint="Scales recipe inputs (solids round per cycle, min 1; fluids scale continuously; outputs stay 1×)"
                value={costMultiplier}
                presets={RECIPE_COST_PRESETS}
                onChange={setCostMultiplier}
              />

              <div className="h-px bg-[#1e2128] w-full" />

              <MultiplierSelector
                label="Power Consumption Multiplier"
                hint="Scales power draw across all production buildings and extractors"
                value={powerMultiplier}
                presets={POWER_MULTIPLIER_PRESETS}
                onChange={setPowerMultiplier}
              />

              <div className="h-px bg-[#1e2128] w-full" />

              {/* Default Resource Node Purity */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-[9px] font-mono tracking-[0.18em] text-[#8E9299] uppercase font-semibold">
                    Default Resource Node Purity
                  </span>
                  <span className="text-[9px] font-mono text-[#555b66]">
                    Baseline purity for miners when no per-node override is set
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-[#0d0f12] border border-[#23262d] rounded p-0.5">
                  {NODE_PURITY_OPTIONS.map((opt) => {
                    const isActive = defaultNodePurity === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDefaultNodePurity(opt.value)}
                        className="px-2.5 py-1 text-[10px] font-mono font-bold rounded transition-colors cursor-pointer"
                        style={{
                          background: isActive ? '#f48721' : 'transparent',
                          color: isActive ? '#000' : '#8E9299',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {Math.abs(costMultiplier - 1) > 1e-9 && (
              <div
                className="text-[9px] font-mono leading-relaxed px-2.5 py-1.5 rounded"
                style={{
                  background: 'rgba(244,135,33,0.06)',
                  border: '1px solid rgba(244,135,33,0.2)',
                  color: '#d4a373',
                }}
              >
                Satisfactory 1.2 rule: Solid inputs round per craft cycle to whole integers (min 1) while fluids scale continuously; outputs &amp; byproducts remain 1×. Click <strong>Calculate Flow</strong> to apply changes.
              </div>
            )}
          </div>
        )}

        {/* ── Drawer: Machine Tuning Panel ── */}
        {activeDrawer === 'tuning' && (
          <div className="sf-plate-well relative z-10 flex flex-col gap-3 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={11} className="text-[#f48721]" />
                <span className="text-[9px] font-mono tracking-[0.22em] text-[#f48721] uppercase font-bold">
                  Machine Tuning // Overclock &amp; Somersloop
                </span>
              </div>
              {(overclock !== 100 || somersloopMultiplier !== 1 || disableAnimations) && (
                <button
                  type="button"
                  onClick={() => {
                    setOverclock(100);
                    setSomersloopMultiplier(1);
                    setDisableAnimations(false);
                  }}
                  className="flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-[#8E9299] hover:text-[#f48721] transition-colors cursor-pointer"
                >
                  <RotateCcw size={10} />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* First Row: Overclock and Somersloop */}
            <div className="flex flex-wrap items-center gap-4">
              {/* Overclock value */}
              <div className="flex flex-col gap-0.5 shrink-0" style={{ minWidth: 80 }}>
                <span className="text-[8.5px] font-mono tracking-[0.2em] text-[#cbd5e1] uppercase font-bold">Overclock</span>
                <span className="text-xl font-black font-mono leading-none" style={{ color: overclock > 100 ? '#f48721' : overclock < 100 ? '#22c55e' : '#e2e8f0' }}>
                  {overclock}<span className="text-[10px] text-[#8E9299]">%</span>
                </span>
              </div>

              {/* Slider */}
              <div className="flex items-center gap-2 flex-grow min-w-[150px]">
                <span className="text-[9px] font-mono text-[#8E9299]">1%</span>
                <input
                  type="range" min="1" max="250" value={overclock}
                  onChange={(e) => setOverclock(Number(e.target.value))}
                  className="flex-grow cursor-pointer"
                  style={{ accentColor: '#f48721', height: 4, outline: 'none' }}
                />
                <span className="text-[9px] font-mono text-[#8E9299]">250%</span>
              </div>

              <div style={{ width: 1, height: 28, background: '#1e2128', flexShrink: 0 }} className="hidden md:block" />

              {/* Somersloop */}
              <div className="flex flex-col gap-0.5 shrink-0" style={{ minWidth: 112 }}>
                <span className="text-[8.5px] font-mono tracking-[0.2em] text-[#cbd5e1] uppercase font-bold">Somersloop</span>
                <CustomSelect
                  value={String(somersloopMultiplier)}
                  onChange={(val) => setSomersloopMultiplier(Number(val))}
                  options={[
                    { value: '1', label: '1× Standard' },
                    { value: '2', label: '2× Boost' },
                  ]}
                />
              </div>

              {somersloopMultiplier > 1 && (
                <div
                  className="flex items-center gap-1.5 px-2 py-1 rounded shrink-0 text-[9px] font-mono"
                  style={{ background: 'rgba(244,135,33,0.07)', border: '1px solid rgba(244,135,33,0.15)', color: '#f48721' }}
                >
                  <Zap size={9} /> 2× output · 4× power
                </div>
              )}
            </div>

            {/* Separator Line */}
            <div className="h-px bg-[#1e2128] w-full" />

            {/* Second Row: Edge Flow Animation Option */}
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setDisableAnimations(v => !v)}
                className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-mono uppercase tracking-widest transition-all rounded justify-start text-left cursor-pointer"
                style={{
                  background: disableAnimations ? 'rgba(239,68,68,0.12)' : '#0d111a',
                  border: `1px solid ${disableAnimations ? '#ef444466' : '#2b3448'}`,
                  color: disableAnimations ? '#f87171' : '#cbd5e1',
                }}
              >
                <span
                  style={{
                    width: 10, height: 10, borderRadius: 2, flexShrink: 0,
                    background: disableAnimations ? '#ef4444' : 'transparent',
                    border: `1px solid ${disableAnimations ? '#ef4444' : '#64748b'}`,
                  }}
                />
                <span>Disable Edge Flow Animations</span>
              </button>
            </div>

          </div>
        )}
        </div>
      </form>

      <ItemModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingTargetIndex(null); setEditingSupplyIndex(null); }}
        onSelect={(id) => {
          if (editingSupplyIndex !== null) {
            const n = [...availableInputs];
            n[editingSupplyIndex].itemId = id;
            setAvailableInputs(n);
          } else if (editingTargetIndex !== null) {
            const newTargets = [...targets];
            newTargets[editingTargetIndex].itemId = id;
            if (newTargets[editingTargetIndex].mode === 'machine') {
              const ar = recipes.filter(r => r.outputItemId === id);
              newTargets[editingTargetIndex].recipeId = ar[0]?.id || '';
            }
            updateFormState(newTargets, minerId, beltId, recipeSelections);
          }
        }}
      />
    </div>
  );
}
