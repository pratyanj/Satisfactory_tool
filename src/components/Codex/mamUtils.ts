import { buildings, items, type MamNode, type MamTree, type MamUnlock } from '../../engine/data';

const MAM_PROGRESS_STORAGE_KEY = 'ficsit_mam_researched_v1';

/**
 * Curated icon overrides for research-only M.A.M. nodes that don't unlock a direct item/building
 * so every node displays a distinct, meaningful Satisfactory icon.
 */
const NODE_ICON_OVERRIDES: Record<string, string> = {
  caterium_electronics: 'mam_research_key',
  nutritional_processor: 'object_scanner',
  structural_analysis: 'alien_protein',
  hostile_organism_detection: 'hatcher_remains',
  inflated_pocket_dimension: 'character_upgrade',
  expanded_toolbelt: 'character_upgrade',
  expanded_toolbelt_mycelia: 'character_upgrade',
  expanded_toolbelt_sulfur: 'character_upgrade',
  inflated_pocket_dimension_quartz: 'character_upgrade',
  inflated_pocket_dimension_sulfur: 'character_upgrade',
  field_generator: 'mercer_sphere',
  awesome: 'ficsit_coupon',
  alien_energy_harvesting: 'alien_power_building',
  manual_depot_uploader: 'central_storage',
  production_amplifier: 'somersloop',
  depot_expansion_2: 'central_storage',
  depot_expansion_3: 'central_storage',
  depot_expansion_4: 'central_storage',
  depot_expansion_5: 'central_storage',
  upload_speed_30: 'central_storage',
  upload_speed_60: 'central_storage',
  upload_speed_120: 'central_storage',
  upload_speed_240: 'central_storage',
  mycelia_analysis: 'mycelia',
  medical_properties: 'medical_inhaler',
  synthetic_polyester_fabric: 'fabric',
  blue_slug: 'blue_power_slug',
  slug_scanning: 'object_scanner',
  yellow_slug: 'yellow_power_slug',
  overclocking: 'power_shard',
  purple_slug: 'purple_power_slug',
  synthetic_power_shards: 'power_shard',
  quartz_analysis: 'raw_quartz',
  radio_signal_scanning: 'radar_tower',
  sulfur_analysis: 'sulfur',
  experimental_power_generation: 'coal_generator',
};

export type MamRouteKind =
  | 'straight'
  | 'elbow'
  | 'top-corridor'
  | 'bottom-corridor'
  | 'gutter-bypass'
  | 'gutter-diagonal';

export interface PositionedMamNode {
  node: MamNode;
  col: number;
  row: number;
  /** Normalized 3D coordinates centered around (0, 0, 0) */
  wx: number;
  wy: number;
  wz: number;
  code: string;
}

export interface MamEdge {
  id: string;
  from: PositionedMamNode;
  to: PositionedMamNode;
  routeKind: MamRouteKind;
  /** Gutter column index in normalized coordinates (when route uses a vertical gutter) */
  gutterCol: number;
  outIdx: number;
  outCount: number;
  inIdx: number;
  inCount: number;
  /** Distinct horizontal lane index among parents sharing the same row corridor */
  corridorLane: number;
  corridorLaneCount: number;
}

export interface MamTreeLayout {
  nodes: PositionedMamNode[];
  edges: MamEdge[];
  colCount: number;
  rowCount: number;
  spanX: number;
  spanZ: number;
  minCol: number;
  midCol: number;
}

export const MAM_COL_SPACING = 6.8;
export const MAM_ROW_SPACING = 6.2;

/**
 * Resolves the icon key and fallback image URL for a M.A.M. research node.
 */
export function resolveMamNodeMedia(
  node: MamNode,
  treeIcon?: string
): { imageKey: string; fallbackUrl?: string } {
  let imageKey: string = treeIcon ?? 'mam';

  if (node.icon) {
    imageKey = node.icon;
  } else if (NODE_ICON_OVERRIDES[node.id]) {
    imageKey = NODE_ICON_OVERRIDES[node.id];
  } else {
    const itemOrBuildingUnlock = node.unlocks.find(
      (u) => u.type === 'item' || u.type === 'building'
    );
    if (itemOrBuildingUnlock?.id) {
      imageKey = itemOrBuildingUnlock.id;
    } else {
      const recipeUnlock = node.unlocks.find((u) => u.type === 'recipe');
      if (recipeUnlock?.id) {
        imageKey = recipeUnlock.id.replace(/^recipe_/, '');
      } else if (items[node.id] || buildings[node.id]) {
        imageKey = node.id;
      } else if (node.cost[0]?.itemId) {
        imageKey = node.cost[0].itemId;
      }
    }
  }

  const fallbackUrl = items[imageKey]?.imageUrl || buildings[imageKey]?.imageUrl;
  return { imageKey, fallbackUrl };
}

/**
 * Resolves the icon key and fallback URL for a M.A.M. unlock entry in the Inspector.
 */
export function resolveMamUnlockMedia(
  unlock: MamUnlock,
  nodeFallbackImageKey?: string
): { imageKey: string; fallbackUrl?: string } {
  let imageKey = unlock.id ? unlock.id.replace(/^recipe_/, '') : '';

  if (!imageKey) {
    const unlockType = unlock.type as string;
    if (unlockType === 'scanner') imageKey = 'object_scanner';
    else if (unlockType === 'research') imageKey = 'mam_research_key';
    else imageKey = nodeFallbackImageKey || 'mam_research_key';
  }

  const fallbackUrl = items[imageKey]?.imageUrl || buildings[imageKey]?.imageUrl;
  return { imageKey, fallbackUrl };
}

/**
 * Normalizes and centers a M.A.M. tree's (y=col, x=depth) grid coordinates into 3D/2D space
 * and computes collision-free corridor routing metadata for every edge.
 */
export function computeMamTreeLayout(tree: MamTree | undefined): MamTreeLayout {
  if (!tree || tree.nodes.length === 0) {
    return {
      nodes: [],
      edges: [],
      colCount: 1,
      rowCount: 1,
      spanX: MAM_COL_SPACING,
      spanZ: MAM_ROW_SPACING,
      minCol: 0,
      midCol: 0,
    };
  }

  const cols = tree.nodes.map((n) => n.y);
  const rows = tree.nodes.map((n) => n.x);
  const minCol = Math.min(...cols);
  const maxCol = Math.max(...cols);
  const minRow = Math.min(...rows);
  const maxRow = Math.max(...rows);

  const midCol = (minCol + maxCol) / 2;
  const midRow = (minRow + maxRow) / 2;

  const byId = new Map<string, PositionedMamNode>();
  const occupied = new Set<string>();

  const positioned: PositionedMamNode[] = tree.nodes.map((node) => {
    const col = node.y - minCol;
    const row = node.x - minRow;
    const wx = (node.y - midCol) * MAM_COL_SPACING;
    const wz = (node.x - midRow) * MAM_ROW_SPACING;
    const wy = 0.45;

    occupied.add(`${row},${col}`);
    const item: PositionedMamNode = {
      node,
      col,
      row,
      wx,
      wy,
      wz,
      code: `NODE_${node.id.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase()}`,
    };
    byId.set(node.id, item);
    return item;
  });

  const isColClearBetween = (col: number, rStartExcl: number, rEndExcl: number): boolean => {
    for (const n of positioned) {
      if (n.row > rStartExcl && n.row < rEndExcl && Math.abs(n.col - col) < 0.75) {
        return false;
      }
    }
    return true;
  };

  // Raw edges first so we can compute stable sibling port indices
  const rawEdges: { from: PositionedMamNode; to: PositionedMamNode }[] = [];
  for (const child of positioned) {
    for (const parentId of child.node.parents) {
      const parent = byId.get(parentId);
      if (parent) rawEdges.push({ from: parent, to: child });
    }
  }

  const outgoingByParent = new Map<string, { from: PositionedMamNode; to: PositionedMamNode }[]>();
  const incomingByChild = new Map<string, { from: PositionedMamNode; to: PositionedMamNode }[]>();
  for (const e of rawEdges) {
    const outList = outgoingByParent.get(e.from.node.id) ?? [];
    outList.push(e);
    outgoingByParent.set(e.from.node.id, outList);

    const inList = incomingByChild.get(e.to.node.id) ?? [];
    inList.push(e);
    incomingByChild.set(e.to.node.id, inList);
  }

  outgoingByParent.forEach((list) =>
    list.sort((a, b) => a.to.col - b.to.col || a.to.row - b.to.row)
  );
  incomingByChild.forEach((list) =>
    list.sort((a, b) => a.from.col - b.from.col || a.from.row - b.from.row)
  );

  // Compute distinct horizontal corridor lanes per (corridorRow, parentId) so different parents
  // never share the exact same horizontal bus Y coordinate.
  const parentsPerRow = new Map<number, string[]>();
  for (const { from, to } of rawEdges) {
    if (from.col !== to.col) {
      const list = parentsPerRow.get(from.row) ?? [];
      if (!list.includes(from.node.id)) {
        list.push(from.node.id);
        parentsPerRow.set(from.row, list);
      }
    }
  }
  parentsPerRow.forEach((pids) =>
    pids.sort((a, b) => (byId.get(a)?.col ?? 0) - (byId.get(b)?.col ?? 0))
  );

  const edges: MamEdge[] = rawEdges.map(({ from, to }) => {
    const outList = outgoingByParent.get(from.node.id) ?? [];
    const inList = incomingByChild.get(to.node.id) ?? [];
    const outIdx = Math.max(0, outList.findIndex((e) => e.to.node.id === to.node.id));
    const inIdx = Math.max(0, inList.findIndex((e) => e.from.node.id === from.node.id));
    const rowParents = parentsPerRow.get(from.row) ?? [from.node.id];
    const corridorLane = Math.max(0, rowParents.indexOf(from.node.id));
    const corridorLaneCount = rowParents.length;

    let routeKind: MamRouteKind;
    let gutterCol = from.col + 0.5;

    if (Math.abs(from.col - to.col) < 0.01) {
      if (isColClearBetween(from.col, from.row, to.row)) {
        routeKind = 'straight';
      } else {
        routeKind = 'gutter-bypass';
        gutterCol = from.col + 0.5;
      }
    } else if (to.row === from.row + 1) {
      routeKind = 'elbow';
    } else if (isColClearBetween(to.col, from.row, to.row)) {
      routeKind = 'top-corridor';
    } else if (isColClearBetween(from.col, from.row, to.row)) {
      routeKind = 'bottom-corridor';
    } else {
      routeKind = 'gutter-diagonal';
      gutterCol = to.col + (from.col > to.col ? 0.5 : -0.5);
    }

    return {
      id: `${from.node.id}->${to.node.id}`,
      from,
      to,
      routeKind,
      gutterCol,
      outIdx,
      outCount: outList.length,
      inIdx,
      inCount: inList.length,
      corridorLane,
      corridorLaneCount,
    };
  });

  const colCount = maxCol - minCol + 1;
  const rowCount = maxRow - minRow + 1;

  return {
    nodes: positioned,
    edges,
    colCount,
    rowCount,
    spanX: Math.max(1, colCount) * MAM_COL_SPACING,
    spanZ: Math.max(1, rowCount) * MAM_ROW_SPACING,
    minCol,
    midCol,
  };
}

/**
 * Returns the set of ancestor node IDs and direct child node IDs related to a selected node.
 */
export function getNodeNeighborhood(
  tree: MamTree | undefined,
  selectedNodeId: string | null
): { ancestors: Set<string>; children: Set<string> } {
  const ancestors = new Set<string>();
  const children = new Set<string>();
  if (!tree || !selectedNodeId) return { ancestors, children };

  const byId = new Map<string, MamNode>();
  for (const n of tree.nodes) byId.set(n.id, n);

  const queue = [...(byId.get(selectedNodeId)?.parents ?? [])];
  while (queue.length > 0) {
    const pid = queue.shift()!;
    if (ancestors.has(pid)) continue;
    ancestors.add(pid);
    const pNode = byId.get(pid);
    if (pNode) {
      for (const gp of pNode.parents) {
        if (!ancestors.has(gp)) queue.push(gp);
      }
    }
  }

  for (const n of tree.nodes) {
    if (n.parents.includes(selectedNodeId)) {
      children.add(n.id);
    }
  }

  return { ancestors, children };
}

export function loadCompletedMamNodes(): Set<string> {
  try {
    const raw = localStorage.getItem(MAM_PROGRESS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((s): s is string => typeof s === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

export function saveCompletedMamNodes(completed: Set<string>): void {
  try {
    localStorage.setItem(MAM_PROGRESS_STORAGE_KEY, JSON.stringify(Array.from(completed)));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}
