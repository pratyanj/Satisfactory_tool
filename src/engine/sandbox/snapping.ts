/**
 * FICSIT Sandbox — Grid Snapping Utilities
 *
 * Pure math functions — no DOM, no React, fully unit-testable.
 */

import type {
  GridPosition,
  MachineFootprint,
  MachineRotation,
  SandboxMachine,
  SandboxState,
} from './types';

// ─── Rotation Helpers ─────────────────────────────────────────────────────────

/** Return grid footprint swapped for 90° and 270° clockwise rotations. */
export function getRotatedFootprint(
  footprint: MachineFootprint,
  rotation: MachineRotation = 0
): MachineFootprint {
  if (rotation === 90 || rotation === 270) {
    return { width: footprint.height, height: footprint.width };
  }
  return { width: footprint.width, height: footprint.height };
}

/** Transform normalized [0..1] port coordinates clockwise by machine rotation. */
export function rotatePortRelative(
  relX: number,
  relY: number,
  rotation: MachineRotation = 0
): { relX: number; relY: number } {
  switch (rotation) {
    case 90:
      return { relX: 1 - relY, relY: relX };
    case 180:
      return { relX: 1 - relX, relY: 1 - relY };
    case 270:
      return { relX: relY, relY: 1 - relX };
    case 0:
    default:
      return { relX, relY };
  }
}

/** Outward boundary normal vector for a rotated relative port on a machine edge. */
export function getPortOutwardNormal(relX: number, relY: number): { nx: number; ny: number } {
  const distLeft = relX;
  const distRight = 1 - relX;
  const distTop = relY;
  const distBottom = 1 - relY;
  const min = Math.min(distLeft, distRight, distTop, distBottom);
  if (min === distTop) return { nx: 0, ny: -1 };
  if (min === distBottom) return { nx: 0, ny: 1 };
  if (min === distLeft) return { nx: -1, ny: 0 };
  return { nx: 1, ny: 0 };
}

// ─── Coordinate Conversion ─────────────────────────────────────────────────────

/**
 * Convert pixel coordinates (relative to canvas origin) → grid cell.
 * Accounts for current viewport offset and zoom.
 */
export function pixelToGrid(
  pixelX: number,
  pixelY: number,
  viewOffset: { x: number; y: number },
  zoom: number,
  cellSize: number
): GridPosition {
  const worldX = (pixelX - viewOffset.x) / zoom;
  const worldY = (pixelY - viewOffset.y) / zoom;
  return {
    col: Math.floor(worldX / cellSize),
    row: Math.floor(worldY / cellSize),
  };
}

/**
 * Convert a grid position → pixel coordinates of the cell's top-left corner.
 */
export function gridToPixel(
  col: number,
  row: number,
  viewOffset: { x: number; y: number },
  zoom: number,
  cellSize: number
): { x: number; y: number } {
  return {
    x: col * cellSize * zoom + viewOffset.x,
    y: row * cellSize * zoom + viewOffset.y,
  };
}

/**
 * Snap a pixel position to the nearest grid cell top-left, then convert back to pixels.
 */
export function snapPixelToGrid(
  pixelX: number,
  pixelY: number,
  viewOffset: { x: number; y: number },
  zoom: number,
  cellSize: number
): { x: number; y: number } {
  const gridPos = pixelToGrid(pixelX, pixelY, viewOffset, zoom, cellSize);
  return gridToPixel(gridPos.col, gridPos.row, viewOffset, zoom, cellSize);
}

// ─── Collision Detection ───────────────────────────────────────────────────────

/** Returns all grid cells occupied by a machine at the given position & rotation */
export function getOccupiedCells(
  position: GridPosition,
  footprint: MachineFootprint,
  rotation: MachineRotation = 0
): GridPosition[] {
  const effective = getRotatedFootprint(footprint, rotation);
  const cells: GridPosition[] = [];
  for (let dc = 0; dc < effective.width; dc++) {
    for (let dr = 0; dr < effective.height; dr++) {
      cells.push({ col: position.col + dc, row: position.row + dr });
    }
  }
  return cells;
}

/** Build a Set of occupied cell keys (fast lookup) */
function buildOccupiedSet(machines: SandboxMachine[], footprints: Map<string, MachineFootprint>, excludeId?: string): Set<string> {
  const set = new Set<string>();
  for (const machine of machines) {
    if (machine.instanceId === excludeId) continue;
    const fp = footprints.get(machine.machineId) ?? { width: 1, height: 1 };
    for (const cell of getOccupiedCells(machine.position, fp, machine.rotation)) {
      set.add(`${cell.col},${cell.row}`);
    }
  }
  return set;
}

/**
 * Returns true if a machine can be placed at the given position without
 * overlapping existing machines.
 *
 * @param footprints - Map from machineId to MachineFootprint (pass from registry)
 * @param excludeId - Optionally exclude a specific machine from collision check (useful for move)
 * @param rotation - Optional clockwise rotation applied to footprint
 */
export function canPlace(
  state: SandboxState,
  machineId: string,
  position: GridPosition,
  footprint: MachineFootprint,
  footprints: Map<string, MachineFootprint>,
  excludeId?: string,
  rotation: MachineRotation = 0
): boolean {
  // Prevent negative grid positions
  if (position.col < 0 || position.row < 0) return false;

  const occupied = buildOccupiedSet(state.machines, footprints, excludeId);
  const candidates = getOccupiedCells(position, footprint, rotation);

  for (const cell of candidates) {
    if (occupied.has(`${cell.col},${cell.row}`)) return false;
  }
  return true;
}

// ─── Port Position Helpers ────────────────────────────────────────────────────

/**
 * Get the pixel position of a port dot on the canvas, accounting for machine rotation.
 * relX/relY are unrotated fractions (0–1) relative to the machine's base bounding box.
 */
export function portToPixel(
  machineCol: number,
  machineRow: number,
  footprint: MachineFootprint,
  relX: number,
  relY: number,
  viewOffset: { x: number; y: number },
  zoom: number,
  cellSize: number,
  rotation: MachineRotation = 0
): { x: number; y: number } {
  const rotatedFp = getRotatedFootprint(footprint, rotation);
  const rotatedPort = rotatePortRelative(relX, relY, rotation);
  const machinePixelWidth = rotatedFp.width * cellSize * zoom;
  const machinePixelHeight = rotatedFp.height * cellSize * zoom;
  const originX = machineCol * cellSize * zoom + viewOffset.x;
  const originY = machineRow * cellSize * zoom + viewOffset.y;
  return {
    x: originX + rotatedPort.relX * machinePixelWidth,
    y: originY + rotatedPort.relY * machinePixelHeight,
  };
}

// ─── Viewport Helpers ─────────────────────────────────────────────────────────

/**
 * Clamp zoom within reasonable bounds.
 */
export function clampZoom(zoom: number): number {
  return Math.max(0.15, Math.min(3.0, zoom));
}

/**
 * Zoom toward a pivot point (mouse position) without changing what's under the cursor.
 */
export function zoomAroundPoint(
  currentOffset: { x: number; y: number },
  currentZoom: number,
  newZoom: number,
  pivotX: number,
  pivotY: number
): { x: number; y: number } {
  const scale = newZoom / currentZoom;
  return {
    x: pivotX + (currentOffset.x - pivotX) * scale,
    y: pivotY + (currentOffset.y - pivotY) * scale,
  };
}
