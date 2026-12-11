/**
 * FICSIT Sandbox — Machine Inspector Panel
 *
 * Shown in the right column when a machine is selected.
 * Provides custom interfaces for production machines (recipe, overclock),
 * power switches (ON/OFF breaker toggle), biomass burners (fuel selection),
 * and general generators (capacity scaling details).
 */

import React, { useCallback, useMemo } from 'react';
import { recipes, machines, items } from '../../engine/data';
import { getRecipesForMachine, computeMachineThroughput } from '../../engine/sandbox/simulation';
import {
  getMachineEntry,
  getMachineName,
  getMachinePowerProduction,
  getMachineImageUrl,
  BIOMASS_FUELS,
} from '../../engine/sandbox/machineRegistry';
import type { SandboxMachine, SandboxAction, FactoryStats } from '../../engine/sandbox/types';
import { AppImage } from '../Common/AppImage';
import { CustomSelect } from '../Common/CustomSelect';
import {
  SandboxInspectorHeader,
  SandboxInspectorSection,
  PowerShardOverclockControl,
} from './SandboxPrimitives';

interface MachineInspectorProps {
  machine: SandboxMachine;
  dispatch: React.Dispatch<SandboxAction>;
  stats: FactoryStats;
}

export function MachineInspector({ machine, dispatch, stats }: MachineInspectorProps) {
  const entry = getMachineEntry(machine.machineId);
  const accent = entry?.accentColor ?? '#f48721';
  const machineImageUrl = getMachineImageUrl(machine.machineId);

  const handleOverclockChange = useCallback(
    (overclock: number) => {
      dispatch({ type: 'SET_OVERCLOCK', instanceId: machine.instanceId, overclock });
    },
    [dispatch, machine.instanceId]
  );

  const handleDelete = useCallback(() => {
    dispatch({ type: 'DELETE_MACHINE', instanceId: machine.instanceId });
  }, [dispatch, machine.instanceId]);

  const handleRotate = useCallback(() => {
    dispatch({ type: 'ROTATE_MACHINE', instanceId: machine.instanceId });
  }, [dispatch, machine.instanceId]);

  // ── Switch Toggling ────────────────────────────────────────────────────────
  const handleSwitchToggle = useCallback(() => {
    dispatch({ type: 'TOGGLE_SWITCH', instanceId: machine.instanceId });
  }, [dispatch, machine.instanceId]);

  // ── Fuel Changing (Biomass Burner) ─────────────────────────────────────────
  const handleFuelChange = useCallback(
    (fuelId: string) => {
      dispatch({ type: 'SET_FUEL', instanceId: machine.instanceId, fuelId });
    },
    [dispatch, machine.instanceId]
  );

  // ── Recipe Changing (Production) ───────────────────────────────────────────
  const handleRecipeChange = useCallback(
    (recipeId: string) => {
      dispatch({ type: 'SET_RECIPE', instanceId: machine.instanceId, recipeId });
    },
    [dispatch, machine.instanceId]
  );

  const isSwitch = machine.machineId === 'power_switch';
  const isBiomass = machine.machineId === 'biomass_burner';
  const isGenerator = entry?.category === 'power' && machine.machineId !== 'power_switch';

  const clockPct = machine.overclock ?? 100;

  // Shared Rotate + Delete header controls
  const headerActions = (
    <div className="inspector-actions">
      <button
        type="button"
        className="inspector-icon-btn"
        onClick={handleRotate}
        title="Rotate 90° (R)"
        aria-label="Rotate machine"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3" />
        </svg>
      </button>
      <button
        type="button"
        className="inspector-icon-btn inspector-delete-btn"
        onClick={handleDelete}
        title="Delete machine (Del)"
        aria-label="Delete machine"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14H6L5 6" />
          <path d="M10 11v6M14 11v6" />
          <path d="M9 6V4h6v2" />
        </svg>
      </button>
    </div>
  );

  const positionSection = (
    <SandboxInspectorSection label="CHASSIS TELEMETRY">
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
        <span className="text-slate-500">GRID COORD</span>
        <span>({machine.position.col}, {machine.position.row})</span>
      </div>
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 mt-1">
        <span className="text-slate-500">ORIENTATION</span>
        <span style={{ color: '#f48721' }}>{machine.rotation}°</span>
      </div>
    </SandboxInspectorSection>
  );

  // ─── Case 1: Power Switch Panel ─────────────────────────────────────────────
  if (isSwitch) {
    const isClosed = machine.switchOn !== false;
    const switchAccent = isClosed ? '#10b981' : '#ef4444';

    return (
      <div className="machine-inspector">
        <SandboxInspectorHeader
          title="Power Switch"
          subtitle={`1×1 foundation · ${isClosed ? 'GRID BRIDGED' : 'ISOLATED'}`}
          accent={switchAccent}
          imageIdKey="power_switch"
          fallbackIcon={<span style={{ color: switchAccent, fontSize: 18 }}>⚡</span>}
          badge={(
            <span
              className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
              style={{
                color: switchAccent,
                background: `${switchAccent}1a`,
                border: `1px solid ${switchAccent}44`,
              }}
            >
              {isClosed ? 'ON' : 'OFF'}
            </span>
          )}
          actions={headerActions}
        />

        <div className="sandbox-inspector-body">
          <SandboxInspectorSection label="CIRCUIT BREAKER CONTROL" accentBorder={switchAccent}>
            <button
              type="button"
              className={`power-switch-toggle-btn ${isClosed ? 'is-on' : 'is-off'}`}
              onClick={handleSwitchToggle}
              style={{ '--switch-color': switchAccent } as React.CSSProperties}
            >
              <div className="toggle-switch-handle" />
              <span className="toggle-switch-text">
                {isClosed ? 'BREAKER CLOSED (ON)' : 'BREAKER OPEN (OFF)'}
              </span>
            </button>
            <p className="switch-help-text" style={{ marginTop: 8 }}>
              {isClosed
                ? 'Grids are bridged. Power flows through this switch.'
                : 'Grids are isolated. The power flow is cut.'}
            </p>
          </SandboxInspectorSection>

          {positionSection}
        </div>
      </div>
    );
  }

  // ─── Case 2: Biomass Burner / Generator Panel ──────────────────────────────
  if (isGenerator) {
    const nominalProd = getMachinePowerProduction(machine.machineId, machine.fuelId);
    const actualProd  = nominalProd * (clockPct / 100);
    const activeFuelId = machine.fuelId ?? 'solid_biofuel';
    const fuelOptions = BIOMASS_FUELS.map((f) => ({
      value: f.fuelId,
      label: `${f.name} (${f.powerProduction} MW)`,
    }));

    let generatorDetails = '';
    if (machine.machineId === 'coal_generator') generatorDetails = 'Requires Coal & Water. High carbon footprint.';
    else if (machine.machineId === 'fuel_generator') generatorDetails = 'Requires Liquid Fuel. Highly scalable.';
    else if (machine.machineId === 'nuclear_power_plant') generatorDetails = 'Requires Uranium Rods & Water. Produces toxic Nuclear Waste.';
    else if (isBiomass) generatorDetails = 'Requires Biomass Fuel. Hand-fed or automated in 1.0.';

    return (
      <div className="machine-inspector">
        <SandboxInspectorHeader
          title={getMachineName(machine.machineId)}
          subtitle={`${entry?.footprint.width ?? 1}×${entry?.footprint.height ?? 1} foundations · Generator`}
          accent={accent}
          imageIdKey={machineImageUrl ? machine.machineId : undefined}
          imageFallbackUrl={machineImageUrl}
          fallbackIcon={<span style={{ color: accent, fontSize: 18 }}>⚡</span>}
          badge={(
            <span className="text-[10px] font-mono font-bold text-[#22d3ee]">
              {actualProd.toFixed(1)} MW
            </span>
          )}
          actions={headerActions}
        />

        <div className="sandbox-inspector-body">
          {isBiomass && (
            <SandboxInspectorSection
              label="BIOMASS FUEL TYPE"
              rightMeta={<span className="text-[10px] font-mono text-[#22d3ee]">{nominalProd} MW base</span>}
            >
              <div className="flex items-center gap-2">
                <div className="sf-power-icon-lit w-9 h-9 rounded-md border border-[#2a3448] flex items-center justify-center shrink-0">
                  <AppImage
                    idKey={activeFuelId}
                    fallbackUrl={items[activeFuelId]?.imageUrl}
                    alt={items[activeFuelId]?.name ?? activeFuelId}
                    className="w-6 h-6 object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <CustomSelect
                    value={activeFuelId}
                    onChange={handleFuelChange}
                    options={fuelOptions}
                  />
                </div>
              </div>
            </SandboxInspectorSection>
          )}

          <PowerShardOverclockControl
            id={`overclock-${machine.instanceId}`}
            label="GENERATOR CLOCK SPEED"
            value={clockPct}
            accent={accent}
            onChange={handleOverclockChange}
          />

          <SandboxInspectorSection
            label="POWER OUTPUT"
            accentBorder="#22d3ee"
            rightMeta={clockPct !== 100 ? <span className="text-[10px] font-mono text-slate-400">base {nominalProd} MW</span> : undefined}
          >
            <div className="inspector-power-row">
              <span className="inspector-power-val text-power">{actualProd.toFixed(1)}</span>
              <span className="inspector-power-unit text-power">MW</span>
            </div>
            <p className="switch-help-text" style={{ marginTop: 6 }}>
              {generatorDetails}
            </p>
          </SandboxInspectorSection>

          {positionSection}
        </div>
      </div>
    );
  }

  // ─── Case 3: Production/Extraction Machine Panel ────────────────────────────
  const machineData = machines[machine.machineId];
  const availableRecipes = useMemo(() => getRecipesForMachine(machine.machineId), [machine.machineId]);
  const throughput = computeMachineThroughput(machine);
  const selectedRecipe = recipes.find((r) => r.id === machine.recipeId);
  const selectedOutputItem = selectedRecipe ? items[selectedRecipe.outputItemId] : undefined;

  const recipeOptions = useMemo(() => ([
    { value: '', label: '— Select a recipe —' },
    ...availableRecipes.map((r) => ({
      value: r.id,
      label: `${r.name ?? items[r.outputItemId]?.name ?? r.id}${r.isAlternate ? ' [ALT]' : ''}`,
    })),
  ]), [availableRecipes]);

  const basePower = machineData?.powerUsage ?? 0;
  const clockedPower = throughput?.powerMW ?? basePower;

  return (
    <div className="machine-inspector">
      <SandboxInspectorHeader
        title={machineData?.name ?? machine.machineId}
        subtitle={`${entry?.footprint.width ?? 1}×${entry?.footprint.height ?? 1} foundations`}
        accent={accent}
        imageIdKey={machineImageUrl ? machine.machineId : undefined}
        imageFallbackUrl={machineImageUrl}
        fallbackIcon={<span style={{ color: accent, fontSize: 18 }}>⚙</span>}
        badge={throughput ? (
          <span className="text-[10px] font-mono font-bold" style={{ color: accent }}>
            {throughput.outputRate.toFixed(1)}/m
          </span>
        ) : undefined}
        actions={headerActions}
      />

      <div className="sandbox-inspector-body">
        <SandboxInspectorSection
          label="RECIPE"
          rightMeta={selectedRecipe?.isAlternate ? (
            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#f48721]/15 text-[#f48721] border border-[#f48721]/30">
              ALT
            </span>
          ) : undefined}
        >
          {availableRecipes.length === 0 ? (
            <p className="inspector-empty">No recipes available for this machine.</p>
          ) : (
            <div className="flex items-center gap-2">
              <div className="sf-power-icon-lit w-9 h-9 rounded-md border border-[#2a3448] flex items-center justify-center shrink-0">
                {selectedRecipe ? (
                  <AppImage
                    idKey={selectedRecipe.outputItemId}
                    fallbackUrl={selectedOutputItem?.imageUrl}
                    alt={selectedOutputItem?.name ?? selectedRecipe.outputItemId}
                    className="w-6 h-6 object-contain"
                  />
                ) : (
                  <span className="text-slate-600 text-xs font-mono">?</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <CustomSelect
                  value={machine.recipeId ?? ''}
                  onChange={handleRecipeChange}
                  options={recipeOptions}
                />
              </div>
            </div>
          )}
        </SandboxInspectorSection>

        <PowerShardOverclockControl
          id={`overclock-${machine.instanceId}`}
          label="OVERCLOCK SPEED"
          value={machine.overclock}
          accent={accent}
          onChange={handleOverclockChange}
        />

        {throughput && selectedRecipe ? (
          <SandboxInspectorSection
            label="THROUGHPUT TELEMETRY"
            rightMeta={<span className="text-[10px] font-mono text-slate-400">per min</span>}
          >
            <div className="inspector-rates">
              {selectedRecipe.inputs.map((input) => {
                const inputItem = items[input.itemId];
                return (
                  <div key={input.itemId} className="inspector-rate-row inspector-rate-input">
                    <div className="sf-power-icon-lit w-6 h-6 rounded border border-[#2a3448] flex items-center justify-center shrink-0">
                      <AppImage
                        idKey={input.itemId}
                        fallbackUrl={inputItem?.imageUrl}
                        alt={inputItem?.name ?? input.itemId}
                        className="w-4 h-4 object-contain"
                      />
                    </div>
                    <span className="inspector-rate-item">{inputItem?.name ?? input.itemId}</span>
                    <span className="inspector-rate-val">
                      -{(throughput.inputRates[input.itemId] ?? 0).toFixed(1)}
                      <span className="inspector-rate-unit">/m</span>
                    </span>
                  </div>
                );
              })}

              <div className="inspector-rate-row inspector-rate-output">
                <div className="sf-power-icon-lit w-6 h-6 rounded border border-[#f48721]/40 flex items-center justify-center shrink-0">
                  <AppImage
                    idKey={selectedRecipe.outputItemId}
                    fallbackUrl={selectedOutputItem?.imageUrl}
                    alt={selectedOutputItem?.name ?? selectedRecipe.outputItemId}
                    className="w-4 h-4 object-contain"
                  />
                </div>
                <span className="inspector-rate-item">{selectedOutputItem?.name ?? selectedRecipe.outputItemId}</span>
                <span className="inspector-rate-val" style={{ color: accent }}>
                  +{throughput.outputRate.toFixed(1)}
                  <span className="inspector-rate-unit">/m</span>
                </span>
              </div>

              {selectedRecipe.byproducts?.map((bp) => {
                const bpItem = items[bp.itemId];
                return (
                  <div key={bp.itemId} className="inspector-rate-row inspector-rate-byproduct">
                    <div className="sf-power-icon-lit w-6 h-6 rounded border border-[#a78bfa]/40 flex items-center justify-center shrink-0">
                      <AppImage
                        idKey={bp.itemId}
                        fallbackUrl={bpItem?.imageUrl}
                        alt={bpItem?.name ?? bp.itemId}
                        className="w-4 h-4 object-contain"
                      />
                    </div>
                    <span className="inspector-rate-item">{bpItem?.name ?? bp.itemId}</span>
                    <span className="inspector-rate-val" style={{ color: '#a78bfa' }}>
                      +{(bp.rate * machine.overclock / 100).toFixed(1)}
                      <span className="inspector-rate-unit">/m</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </SandboxInspectorSection>
        ) : (
          <SandboxInspectorSection label="THROUGHPUT TELEMETRY">
            <div className="inspector-empty-state">
              <span>⚡ Select a recipe to view throughput</span>
            </div>
          </SandboxInspectorSection>
        )}

        <SandboxInspectorSection
          label="POWER DRAW"
          accentBorder="#f59e0b"
          rightMeta={machine.overclock !== 100 ? <span className="text-[10px] font-mono text-slate-400">base {basePower} MW</span> : undefined}
        >
          <div className="inspector-power-row">
            <span className="inspector-power-val">{clockedPower.toFixed(1)}</span>
            <span className="inspector-power-unit">MW</span>
          </div>
        </SandboxInspectorSection>

        {positionSection}
      </div>
    </div>
  );
}
