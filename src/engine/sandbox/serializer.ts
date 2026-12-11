/**
 * FICSIT Sandbox — State Serializer
 *
 * Handles save/load of sandbox layouts to localStorage and URL share hashes.
 */

import type {
  SandboxState,
  SandboxAction,
  SandboxMachine,
  SandboxBelt,
  ClipboardEntry,
  BlueprintEntry,
  SandboxPowerLine,
  MachineRotation,
} from './types';
import { getMachineFootprint, getMachinePorts, getMachineMaxConnections } from './machineRegistry';
import { canPlace, getRotatedFootprint, rotatePortRelative } from './snapping';

const STORAGE_KEY = 'ficsit_sandbox_v1';
const BLUEPRINT_KEY = 'ficsit_blueprints_v1';

export function loadBlueprints(): BlueprintEntry[] {
  try {
    return JSON.parse(localStorage.getItem(BLUEPRINT_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function saveBlueprint(entry: BlueprintEntry): void {
  try {
    const list = loadBlueprints();
    list.push(entry);
    localStorage.setItem(BLUEPRINT_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('[Sandbox] Failed to save blueprint', e);
  }
}

export function deleteBlueprint(id: string): void {
  try {
    const list = loadBlueprints().filter((b) => b.id !== id);
    localStorage.setItem(BLUEPRINT_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn('[Sandbox] Failed to delete blueprint', e);
  }
}

// ─── ID Generator ─────────────────────────────────────────────────────────────

function generateId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// ─── Footprint Map (for collision checks in manifold generation) ──────────────

function buildFootprintMap(machines: SandboxMachine[]) {
  const map = new Map<string, { width: number; height: number }>();
  for (const m of machines) {
    map.set(m.machineId, getMachineFootprint(m.machineId));
  }
  return map;
}

export const DEFAULT_STATE: SandboxState = {
  machines: [],
  belts: [],
  powerLines: [],
  selectedMachineId: null,
  selectedMachineIds: [],
  selectedBeltId: null,
  selectedPowerLineId: null,
  clipboard: null,
  viewOffset: { x: 80, y: 80 },
  zoom: 1.0,
  cellSize: 64,
  showGrid: true,
  activeBeltTier: 'mk1',
};

// ─── LocalStorage ─────────────────────────────────────────────────────────────

export function saveToLocalStorage(state: SandboxState): void {
  try {
    // Strip transient UI state before persisting
    const persisted: SandboxState = {
      ...state,
      selectedMachineId: null,
      selectedMachineIds: [],
      selectedBeltId: null,
      selectedPowerLineId: null,
      clipboard: null,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
  } catch (e) {
    console.warn('[Sandbox] Failed to save to localStorage', e);
  }
}

export function loadFromLocalStorage(): SandboxState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SandboxState;
    // Merge with defaults so new fields added in future versions are present
    return {
      ...DEFAULT_STATE,
      ...parsed,
      powerLines: parsed.powerLines ?? [],
      activeBeltTier: parsed.activeBeltTier ?? 'mk1',
    };
  } catch (e) {
    console.warn('[Sandbox] Failed to load from localStorage', e);
    return null;
  }
}


// ─── URL Share Hash ───────────────────────────────────────────────────────────

/**
 * Serialize only the layout (machines + belts) into a base64 URL fragment.
 * Viewport state is excluded to make shared URLs start with a clean view.
 */
export function generateShareHash(state: SandboxState): string {
  const payload = {
    m: state.machines,
    b: state.belts,
    p: state.powerLines ?? [],
  };
  return encodeURIComponent(btoa(JSON.stringify(payload)));
}

export function loadFromShareHash(hash: string): Partial<SandboxState> | null {
  try {
    const decoded = JSON.parse(atob(decodeURIComponent(hash)));
    return {
      machines: decoded.m ?? [],
      belts:    decoded.b ?? [],
      powerLines: decoded.p ?? [],
    };
  } catch (e) {
    console.warn('[Sandbox] Failed to parse share hash', e);
    return null;
  }
}

// ─── Sandbox Reducer ──────────────────────────────────────────────────────────

export function sandboxReducer(state: SandboxState, action: SandboxAction): SandboxState {
  switch (action.type) {
    case 'PLACE_MACHINE': {
      const fp = getMachineFootprint(action.machine.machineId);
      const fpMap = buildFootprintMap(state.machines);
      fpMap.set(action.machine.machineId, fp);
      if (!canPlace(state, action.machine.machineId, action.machine.position, fp, fpMap, undefined, action.machine.rotation)) {
        console.warn('[FICSIT Sandbox] Blocked PLACE_MACHINE due to overlap validation at', action.machine.position);
        return state;
      }
      return {
        ...state,
        machines: [...state.machines, action.machine],
        selectedMachineId: action.machine.instanceId,
        selectedMachineIds: [],
      };
    }

    case 'MOVE_MACHINE': {
      const targetMach = state.machines.find((m) => m.instanceId === action.instanceId);
      if (!targetMach) return state;
      const fp = getMachineFootprint(targetMach.machineId);
      const fpMap = buildFootprintMap(state.machines);
      const stateWithout = {
        ...state,
        machines: state.machines.filter((m) => m.instanceId !== action.instanceId),
      };
      if (!canPlace(stateWithout, targetMach.machineId, action.position, fp, fpMap, targetMach.instanceId, targetMach.rotation)) {
        console.warn('[FICSIT Sandbox] Blocked MOVE_MACHINE due to overlap validation at', action.position);
        return state;
      }
      return {
        ...state,
        machines: state.machines.map((m) =>
          m.instanceId === action.instanceId
            ? { ...m, position: action.position }
            : m
        ),
      };
    }

    case 'ROTATE_MACHINE': {
      const targetMach = state.machines.find((m) => m.instanceId === action.instanceId);
      if (!targetMach) return state;
      const next = ((targetMach.rotation + 90) % 360) as MachineRotation;
      const fp = getMachineFootprint(targetMach.machineId);
      const fpMap = buildFootprintMap(state.machines);
      const stateWithout = {
        ...state,
        machines: state.machines.filter((m) => m.instanceId !== action.instanceId),
      };
      if (!canPlace(stateWithout, targetMach.machineId, targetMach.position, fp, fpMap, targetMach.instanceId, next)) {
        console.warn('[FICSIT Sandbox] Blocked ROTATE_MACHINE due to overlap at', targetMach.position);
        return state;
      }
      return {
        ...state,
        machines: state.machines.map((m) =>
          m.instanceId === action.instanceId ? { ...m, rotation: next } : m
        ),
      };
    }

    case 'BULK_ROTATE': {
      if (action.instanceIds.length === 0) return state;
      const idSet = new Set(action.instanceIds);
      const fpMap = buildFootprintMap(state.machines);
      let changed = false;
      const updatedMachines = state.machines.map((m) => {
        if (!idSet.has(m.instanceId)) return m;
        const next = ((m.rotation + 90) % 360) as MachineRotation;
        const fp = getMachineFootprint(m.machineId);
        const othersState = {
          ...state,
          machines: state.machines.filter((x) => x.instanceId !== m.instanceId),
        };
        if (!canPlace(othersState, m.machineId, m.position, fp, fpMap, m.instanceId, next)) {
          return m;
        }
        changed = true;
        return { ...m, rotation: next };
      });
      return changed ? { ...state, machines: updatedMachines } : state;
    }

    case 'DELETE_MACHINE':
      return {
        ...state,
        machines: state.machines.filter((m) => m.instanceId !== action.instanceId),
        belts: state.belts.filter(
          (b) =>
            b.from.machineInstanceId !== action.instanceId &&
            b.to.machineInstanceId   !== action.instanceId
        ),
        powerLines: (state.powerLines ?? []).filter(
          (pl) =>
            pl.fromMachineId !== action.instanceId &&
            pl.toMachineId   !== action.instanceId
        ),

        selectedMachineId:
          state.selectedMachineId === action.instanceId ? null : state.selectedMachineId,
        selectedMachineIds: state.selectedMachineIds.filter((id) => id !== action.instanceId),
        selectedBeltId: null,
        selectedPowerLineId: null,
      };

    case 'SELECT_MACHINE':
      return {
        ...state,
        selectedMachineId: action.instanceId,
        selectedMachineIds: [],
        selectedBeltId: null,
        selectedPowerLineId: null,
      };

    case 'SELECT_BELT':
      return {
        ...state,
        selectedBeltId: action.beltId,
        selectedMachineId: null,
        selectedMachineIds: [],
        selectedPowerLineId: null,
      };

    case 'SET_BELT_TIER':
      return {
        ...state,
        belts: state.belts.map((b) =>
          b.beltId === action.beltId ? { ...b, tier: action.tier } : b
        ),
      };

    case 'SET_ACTIVE_BELT_TIER':
      return {
        ...state,
        activeBeltTier: action.tier,
      };

    case 'SET_RECIPE':
      return {
        ...state,
        machines: state.machines.map((m) =>
          m.instanceId === action.instanceId
            ? { ...m, recipeId: action.recipeId }
            : m
        ),
      };

    case 'SET_OVERCLOCK':
      return {
        ...state,
        machines: state.machines.map((m) =>
          m.instanceId === action.instanceId
            ? { ...m, overclock: Math.max(1, Math.min(250, action.overclock)) }
            : m
        ),
      };

    case 'TOGGLE_SWITCH':
      return {
        ...state,
        machines: state.machines.map((m) =>
          m.instanceId === action.instanceId
            ? { ...m, switchOn: m.switchOn === false ? true : false }
            : m
        ),
      };

    case 'SET_FUEL':
      return {
        ...state,
        machines: state.machines.map((m) =>
          m.instanceId === action.instanceId
            ? { ...m, fuelId: action.fuelId }
            : m
        ),
      };

    case 'ADD_BELT':
      return { ...state, belts: [...state.belts, action.belt] };

    case 'DELETE_BELT':
      return {
        ...state,
        belts: state.belts.filter((b) => b.beltId !== action.beltId),
        selectedBeltId: state.selectedBeltId === action.beltId ? null : state.selectedBeltId,
      };

    case 'ADD_POWER_LINE':
      return { ...state, powerLines: [...(state.powerLines ?? []), action.line] };

    case 'DELETE_POWER_LINE':
      return {
        ...state,
        powerLines: (state.powerLines ?? []).filter((pl) => pl.lineId !== action.lineId),
        selectedPowerLineId: state.selectedPowerLineId === action.lineId ? null : state.selectedPowerLineId,
      };


    case 'SELECT_POWER_LINE':
      return {
        ...state,
        selectedPowerLineId: action.lineId,
        selectedMachineId: null,
        selectedMachineIds: [],
        selectedBeltId: null,
      };

    case 'SET_VIEWPORT':
      return {
        ...state,
        viewOffset: action.offset,
        zoom: action.zoom,
      };

    case 'TOGGLE_GRID':
      return { ...state, showGrid: !state.showGrid };

    case 'LOAD_STATE':
      return action.state;

    case 'IMPORT_STATE':
      return {
        ...state,
        machines: action.machines,
        belts: action.belts,
        powerLines: action.powerLines,
        selectedMachineId: null,
        selectedMachineIds: [],
        selectedBeltId: null,
        selectedPowerLineId: null,
      };

    case 'CLEAR_ALL':
      return {
        ...DEFAULT_STATE,
        viewOffset: state.viewOffset,
        zoom: state.zoom,
        activeBeltTier: state.activeBeltTier,
        showGrid: state.showGrid,
      };

    // ── Phase 4: Multi-Selection & Arrays ──────────────────────────────────────

    case 'SELECT_MULTIPLE_MACHINES':
      return {
        ...state,
        selectedMachineIds: action.instanceIds,
        selectedMachineId: action.instanceIds.length === 1 ? action.instanceIds[0] : null,
        selectedBeltId: null,
        selectedPowerLineId: null,
      };

    case 'SELECT_ADD_MACHINE': {
      const alreadyIn = state.selectedMachineIds.includes(action.instanceId);
      const newIds = alreadyIn
        ? state.selectedMachineIds.filter((id) => id !== action.instanceId)
        : [...state.selectedMachineIds, action.instanceId];
      return {
        ...state,
        selectedMachineIds: newIds,
        selectedMachineId: newIds.length === 1 ? newIds[0] : null,
        selectedBeltId: null,
        selectedPowerLineId: null,
      };
    }

    case 'COPY_SELECTION': {
      // Collect the IDs to copy: prefer multi-select, fallback to single
      const ids =
        state.selectedMachineIds.length > 0
          ? state.selectedMachineIds
          : state.selectedMachineId
          ? [state.selectedMachineId]
          : [];
      if (ids.length === 0) return state;

      const selected = state.machines.filter((m) => ids.includes(m.instanceId));
      const minCol = Math.min(...selected.map((m) => m.position.col));
      const minRow = Math.min(...selected.map((m) => m.position.row));

      const clipboard: ClipboardEntry[] = selected.map((m) => ({
        machineId: m.machineId,
        relCol: m.position.col - minCol,
        relRow: m.position.row - minRow,
        rotation: m.rotation,
        recipeId: m.recipeId,
        overclock: m.overclock,
        fuelId: m.fuelId,
        switchOn: m.switchOn,
      }));

      return { ...state, clipboard };
    }

    case 'LOAD_CLIPBOARD': {
      return {
        ...state,
        clipboard: action.clipboard,
      };
    }

    case 'PLACE_MACHINE_ARRAY': {
      const fpMap = buildFootprintMap(state.machines);
      const validMachines: SandboxMachine[] = [];
      const tempState = { ...state, machines: [...state.machines] };
      for (const mach of action.machines) {
        const fp = getMachineFootprint(mach.machineId);
        fpMap.set(mach.machineId, fp);
        if (canPlace(tempState, mach.machineId, mach.position, fp, fpMap, undefined, mach.rotation)) {
          validMachines.push(mach);
          tempState.machines.push(mach);
        } else {
          console.warn('[FICSIT Sandbox] Blocked PLACE_MACHINE_ARRAY element due to overlap validation at', mach.position);
        }
      }
      if (validMachines.length === 0) return state;
      return {
        ...state,
        machines: [...state.machines, ...validMachines],
        selectedMachineIds: validMachines.map((m) => m.instanceId),
        selectedMachineId: null,
      };
    }


    case 'BULK_SET_OVERCLOCK': {
      const idSet = new Set(action.instanceIds);
      return {
        ...state,
        machines: state.machines.map((m) =>
          idSet.has(m.instanceId)
            ? { ...m, overclock: Math.max(1, Math.min(250, action.overclock)) }
            : m
        ),
      };
    }

    case 'BULK_DELETE': {
      const idSet = new Set(action.instanceIds);
      return {
        ...state,
        machines: state.machines.filter((m) => !idSet.has(m.instanceId)),
        belts: state.belts.filter(
          (b) =>
            !idSet.has(b.from.machineInstanceId) &&
            !idSet.has(b.to.machineInstanceId)
        ),
        powerLines: (state.powerLines ?? []).filter(
          (pl) => !idSet.has(pl.fromMachineId) && !idSet.has(pl.toMachineId)
        ),

        selectedMachineIds: [],
        selectedMachineId: null,
        selectedBeltId: null,
      };
    }

    case 'GENERATE_MANIFOLD': {
      const { machineIds, portType, beltTier } = action;
      const targetMachines = state.machines.filter((m) => machineIds.includes(m.instanceId));
      if (targetMachines.length === 0) return state;

      // Sort machines by position for consistent manifold ordering
      const sorted = [...targetMachines].sort((a, b) =>
        a.position.col !== b.position.col
          ? a.position.col - b.position.col
          : a.position.row - b.position.row
      );

      const newMachines: SandboxMachine[] = [];
      const newBelts: ReturnType<typeof state.belts.slice> = [];

      // We need a footprint map that includes all existing + newly placed machines
      const allMachines = [...state.machines];
      const fpMap = buildFootprintMap(allMachines);

      const manifoldMachineId =
        portType === 'input' ? (action.splitterMachineId ?? 'conveyor_splitter') : 'conveyor_merger';
      const manifoldFp = getMachineFootprint(manifoldMachineId);
      fpMap.set(manifoldMachineId, manifoldFp);

      for (const target of sorted) {
        const targetFp = getRotatedFootprint(getMachineFootprint(target.machineId), target.rotation);
        const ports = getMachinePorts(target.machineId);
        const matchPort = ports.find((p) => p.type === portType && p.medium === 'belt');
        if (!matchPort) continue;

        const rotMatchPort = rotatePortRelative(matchPort.relX, matchPort.relY, target.rotation);
        // Place the manifold node outside the rotated input/output side
        const manifoldCol = target.position.col + Math.round(rotMatchPort.relX * (targetFp.width - 1));
        const manifoldRow =
          portType === 'input'
            ? target.position.row - manifoldFp.height
            : target.position.row + targetFp.height;

        const manifoldPos = { col: manifoldCol, row: manifoldRow };

        // Build a test state including already-queued manifold machines
        const testState = { ...state, machines: [...allMachines, ...newMachines] };
        fpMap.set(manifoldMachineId, manifoldFp);

        const placeable = canPlace(testState, manifoldMachineId, manifoldPos, manifoldFp, fpMap);
        if (!placeable) continue; // Skip blocked cells (Option A)

        const manifoldInstance: SandboxMachine = {
          instanceId: generateId(),
          machineId: manifoldMachineId,
          position: manifoldPos,
          rotation: 0,
          recipeId: null,
          overclock: 100,
        };
        newMachines.push(manifoldInstance);

        // Belt: manifold → target machine input  (or target out → manifold for output)
        const manifoldPorts = getMachinePorts(manifoldMachineId);
        const manifoldConnPort =
          portType === 'input'
            ? manifoldPorts.find((p) => p.type === 'output')
            : manifoldPorts.find((p) => p.type === 'input');

        if (manifoldConnPort) {
          newBelts.push({
            beltId: generateId(),
            from: portType === 'output'
              ? { machineInstanceId: target.instanceId, portId: matchPort.id }
              : { machineInstanceId: manifoldInstance.instanceId, portId: manifoldConnPort.id },
            to: portType === 'output'
              ? { machineInstanceId: manifoldInstance.instanceId, portId: manifoldConnPort.id }
              : { machineInstanceId: target.instanceId, portId: matchPort.id },
            tier: beltTier,
          });
        }
      }

      // Daisy-chain manifold nodes together
      for (let i = 0; i < newMachines.length - 1; i++) {
        const a = newMachines[i];
        const b = newMachines[i + 1];
        const aPorts = getMachinePorts(a.machineId);
        const bPorts = getMachinePorts(b.machineId);

        // For splitters: chain out→in. For mergers: chain out→in too (they have multiple ins).
        const aOut = aPorts.find(
          (p) => p.type === 'output' && (portType === 'output' || p.id !== 'out0')
        ) ?? aPorts.find((p) => p.type === 'output');
        const bIn = bPorts.find((p) => p.type === 'input' && p.id === 'in0');

        if (aOut && bIn) {
          newBelts.push({
            beltId: generateId(),
            from: { machineInstanceId: a.instanceId, portId: aOut.id },
            to: { machineInstanceId: b.instanceId, portId: bIn.id },
            tier: beltTier,
          });
        }
      }

      return {
        ...state,
        machines: [...state.machines, ...newMachines],
        belts: [...state.belts, ...newBelts],
      };
    }

    case 'AUTO_WIRE_ARRAY': {
      const { machineIds, poleMachineId } = action;
      const targetMachines = state.machines.filter((m) => machineIds.includes(m.instanceId));
      if (targetMachines.length === 0) return state;

      // Sort machines by position for consistent pole placing ordering
      const sorted = [...targetMachines].sort((a, b) =>
        a.position.col !== b.position.col
          ? a.position.col - b.position.col
          : a.position.row - b.position.row
      );

      const newMachines: SandboxMachine[] = [];
      const newPowerLines: SandboxPowerLine[] = [];

      const allMachines = [...state.machines];
      const fpMap = buildFootprintMap(allMachines);

      const poleFp = getMachineFootprint(poleMachineId);
      fpMap.set(poleMachineId, poleFp);

      for (const target of sorted) {
        if (getMachineMaxConnections(target.machineId) === 0) continue;
        if (!target.position) continue;

        const targetFp = getRotatedFootprint(getMachineFootprint(target.machineId), target.rotation);

        
        // Find a free cell adjacent to the target machine (prefer bottom-right or right)
        const candidatePositions = [
          { col: target.position.col + targetFp.width, row: target.position.row + targetFp.height - 1 }, // Right-bottom
          { col: target.position.col + targetFp.width, row: target.position.row },                       // Right-top
          { col: target.position.col, row: target.position.row + targetFp.height },                       // Bottom-left
          { col: target.position.col + targetFp.width - 1, row: target.position.row + targetFp.height },   // Bottom-right
          { col: target.position.col - 1, row: target.position.row },                                   // Left
        ];

        let polePos = null;
        for (const pos of candidatePositions) {
          const testState = { ...state, machines: [...allMachines, ...newMachines] };
          if (canPlace(testState, poleMachineId, pos, poleFp, fpMap)) {
            polePos = pos;
            break;
          }
        }

        if (!polePos) continue; // Skip if no adjacent space was found (Option A)

        const poleInstance: SandboxMachine = {
          instanceId: generateId(),
          machineId: poleMachineId,
          position: polePos,
          rotation: 0,
          recipeId: null,
          overclock: 100,
        };
        newMachines.push(poleInstance);

        // Add power wire from pole to target machine
        newPowerLines.push({
          lineId: generateId(),
          fromMachineId: poleInstance.instanceId,
          toMachineId: target.instanceId,
        });
      }

      // Daisy-chain consecutive poles together
      for (let i = 0; i < newMachines.length - 1; i++) {
        const p1 = newMachines[i];
        const p2 = newMachines[i + 1];
        newPowerLines.push({
          lineId: generateId(),
          fromMachineId: p1.instanceId,
          toMachineId: p2.instanceId,
        });
      }

      return {
        ...state,
        machines: [...state.machines, ...newMachines],
        powerLines: [...(state.powerLines ?? []), ...newPowerLines],
      };
    }

    default:
      return state;
  }
}

// ─── Undo / Redo History Wrapper ──────────────────────────────────────────────

export interface SandboxSnapshot {
  machines: SandboxMachine[];
  belts: SandboxBelt[];
  powerLines: SandboxPowerLine[];
}

export interface SandboxHistoryState {
  present: SandboxState;
  past: SandboxSnapshot[];
  future: SandboxSnapshot[];
}

const MAX_HISTORY_STEPS = 50;

const TRANSIENT_ACTIONS = new Set<SandboxAction['type']>([
  'SELECT_MACHINE',
  'SELECT_MULTIPLE_MACHINES',
  'SELECT_ADD_MACHINE',
  'SELECT_BELT',
  'SELECT_POWER_LINE',
  'COPY_SELECTION',
  'LOAD_CLIPBOARD',
  'SET_VIEWPORT',
  'TOGGLE_GRID',
  'SET_ACTIVE_BELT_TIER',
]);

function takeSnapshot(state: SandboxState): SandboxSnapshot {
  return {
    machines: state.machines,
    belts: state.belts,
    powerLines: state.powerLines ?? [],
  };
}

function applySnapshot(state: SandboxState, snap: SandboxSnapshot): SandboxState {
  const validIds = new Set(snap.machines.map((m) => m.instanceId));
  const validBelts = new Set(snap.belts.map((b) => b.beltId));
  const validLines = new Set(snap.powerLines.map((l) => l.lineId));
  return {
    ...state,
    machines: snap.machines,
    belts: snap.belts,
    powerLines: snap.powerLines,
    selectedMachineId:
      state.selectedMachineId && validIds.has(state.selectedMachineId)
        ? state.selectedMachineId
        : null,
    selectedMachineIds: state.selectedMachineIds.filter((id) => validIds.has(id)),
    selectedBeltId:
      state.selectedBeltId && validBelts.has(state.selectedBeltId) ? state.selectedBeltId : null,
    selectedPowerLineId:
      state.selectedPowerLineId && validLines.has(state.selectedPowerLineId)
        ? state.selectedPowerLineId
        : null,
  };
}

export function createInitialHistoryState(initial: SandboxState): SandboxHistoryState {
  return { present: initial, past: [], future: [] };
}

export function sandboxHistoryReducer(
  history: SandboxHistoryState,
  action: SandboxAction
): SandboxHistoryState {
  if (action.type === 'UNDO') {
    if (history.past.length === 0) return history;
    const prevSnap = history.past[history.past.length - 1];
    return {
      past: history.past.slice(0, -1),
      present: applySnapshot(history.present, prevSnap),
      future: [takeSnapshot(history.present), ...history.future].slice(0, MAX_HISTORY_STEPS),
    };
  }

  if (action.type === 'REDO') {
    if (history.future.length === 0) return history;
    const [nextSnap, ...restFuture] = history.future;
    return {
      past: [...history.past, takeSnapshot(history.present)].slice(-MAX_HISTORY_STEPS),
      present: applySnapshot(history.present, nextSnap),
      future: restFuture,
    };
  }

  const nextPresent = sandboxReducer(history.present, action);
  if (nextPresent === history.present) return history;

  const mutatedLayout =
    nextPresent.machines !== history.present.machines ||
    nextPresent.belts !== history.present.belts ||
    nextPresent.powerLines !== history.present.powerLines;

  if (TRANSIENT_ACTIONS.has(action.type) || !mutatedLayout) {
    return { ...history, present: nextPresent };
  }

  return {
    past: [...history.past, takeSnapshot(history.present)].slice(-MAX_HISTORY_STEPS),
    present: nextPresent,
    future: [],
  };
}

// ─── JSON Export / Import ─────────────────────────────────────────────────────

const VALID_ROTATIONS = new Set<number>([0, 90, 180, 270]);

export function serializeSandboxJson(state: SandboxState): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      machines: state.machines,
      belts: state.belts,
      powerLines: state.powerLines ?? [],
    },
    null,
    2
  );
}

export function parseSandboxJson(
  raw: string
):
  | { ok: true; machines: SandboxMachine[]; belts: SandboxBelt[]; powerLines: SandboxPowerLine[] }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.machines)) {
      return { ok: false, error: 'Invalid layout file: missing machines array.' };
    }

    const machines: SandboxMachine[] = parsed.machines
      .filter(
        (m: any) =>
          m &&
          typeof m.instanceId === 'string' &&
          typeof m.machineId === 'string' &&
          m.position &&
          Number.isFinite(Number(m.position.col)) &&
          Number.isFinite(Number(m.position.row))
      )
      .map((m: any) => {
        const rawRot = Number(m.rotation);
        const rotation: MachineRotation = VALID_ROTATIONS.has(rawRot)
          ? (rawRot as MachineRotation)
          : 0;
        const rawClock = Number(m.overclock ?? 100);
        return {
          instanceId: m.instanceId,
          machineId: m.machineId,
          position: {
            col: Math.max(0, Math.round(Number(m.position.col))),
            row: Math.max(0, Math.round(Number(m.position.row))),
          },
          rotation,
          recipeId: typeof m.recipeId === 'string' ? m.recipeId : null,
          overclock: Number.isFinite(rawClock) ? Math.max(1, Math.min(250, rawClock)) : 100,
          ...(m.switchOn !== undefined ? { switchOn: Boolean(m.switchOn) } : {}),
          ...(typeof m.fuelId === 'string' ? { fuelId: m.fuelId } : {}),
        };
      });

    const machineIds = new Set(machines.map((m) => m.instanceId));

    const belts: SandboxBelt[] = Array.isArray(parsed.belts)
      ? parsed.belts.filter(
          (b: any) =>
            b &&
            typeof b.beltId === 'string' &&
            b.from &&
            b.to &&
            machineIds.has(b.from.machineInstanceId) &&
            machineIds.has(b.to.machineInstanceId)
        )
      : [];

    const powerLines: SandboxPowerLine[] = Array.isArray(parsed.powerLines)
      ? parsed.powerLines.filter(
          (pl: any) =>
            pl &&
            typeof pl.lineId === 'string' &&
            machineIds.has(pl.fromMachineId) &&
            machineIds.has(pl.toMachineId)
        )
      : [];

    return { ok: true, machines, belts, powerLines };
  } catch {
    return { ok: false, error: 'Failed to parse JSON file.' };
  }
}
