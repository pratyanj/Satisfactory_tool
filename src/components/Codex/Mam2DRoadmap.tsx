import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Crosshair,
  Layers,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type MamTree } from '../../engine/data';
import { MamNodePlate } from './MamNodePlate';
import {
  computeMamTreeLayout,
  getNodeNeighborhood,
  resolveMamNodeMedia,
  type MamEdge,
  type PositionedMamNode,
} from './mamUtils';

interface Mam2DRoadmapProps {
  treeKey: string;
  tree: MamTree;
  selectedNodeId: string | null;
  completedNodes: Set<string>;
  onSelectNode: (nodeId: string) => void;
  onSwitchTo3D: () => void;
}

const NODE_W = 152;
const NODE_H = 132;
const CELL_W = 208;
const CELL_H = 190;
const PAD = 64;

/** Converts orthogonal polyline points into a clean SVG path with rounded elbows. */
function buildRoundedOrthoPath(pts: { x: number; y: number }[], radius = 8): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  // Deduplicate consecutive identical points
  const clean: { x: number; y: number }[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 0.5) {
      clean.push(pts[i]);
    }
  }
  if (clean.length < 2) return '';
  if (clean.length === 2) {
    return `M ${clean[0].x} ${clean[0].y} L ${clean[1].x} ${clean[1].y}`;
  }

  let d = `M ${clean[0].x} ${clean[0].y}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    const next = clean[i + 1];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const ux1 = dx1 / len1;
    const uy1 = dy1 / len1;
    const ux2 = dx2 / len2;
    const uy2 = dy2 / len2;

    const pInX = curr.x - ux1 * r;
    const pInY = curr.y - uy1 * r;
    const pOutX = curr.x + ux2 * r;
    const pOutY = curr.y + uy2 * r;

    d += ` L ${pInX.toFixed(1)} ${pInY.toFixed(1)} Q ${curr.x.toFixed(1)} ${curr.y.toFixed(
      1
    )} ${pOutX.toFixed(1)} ${pOutY.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function build2DEdgeWaypoints(
  edge: MamEdge,
  pPos: { x: number; y: number },
  cPos: { x: number; y: number }
): { x: number; y: number }[] {
  const x1 = pPos.x + NODE_W / 2;
  const y1 = pPos.y + NODE_H;
  const inSpread = edge.inCount > 1 ? (edge.inIdx - (edge.inCount - 1) / 2) * 20 : 0;
  const x2 = cPos.x + NODE_W / 2 + inSpread;
  const y2 = cPos.y - 4;
  const gap = CELL_H - NODE_H; // 58px open vertical corridor between adjacent rows

  // Give each parent in a shared row corridor its own distinct horizontal bus Y,
  // while keeping all siblings from the same parent aligned on one crisp bus.
  const parentOffset =
    edge.corridorLaneCount > 1
      ? (edge.corridorLane - (edge.corridorLaneCount - 1) / 2) * 10
      : 0;
  const topCorridorY = y1 + gap * 0.5 + parentOffset;
  const bottomCorridorY = y2 - gap * 0.45 + (edge.inCount > 1 ? (edge.inIdx - 0.5) * 6 : 0);
  const gutterX = PAD + edge.gutterCol * CELL_W + CELL_W / 2 + (edge.outIdx - (edge.outCount - 1) / 2) * 6;

  switch (edge.routeKind) {
    case 'straight':
      return [
        { x: x1, y: y1 },
        { x: x2, y: y2 },
      ];
    case 'elbow':
      return [
        { x: x1, y: y1 },
        { x: x1, y: topCorridorY },
        { x: x2, y: topCorridorY },
        { x: x2, y: y2 },
      ];
    case 'top-corridor':
      return [
        { x: x1, y: y1 },
        { x: x1, y: topCorridorY },
        { x: x2, y: topCorridorY },
        { x: x2, y: y2 },
      ];
    case 'bottom-corridor':
      return [
        { x: x1, y: y1 },
        { x: x1, y: bottomCorridorY },
        { x: x2, y: bottomCorridorY },
        { x: x2, y: y2 },
      ];
    case 'gutter-bypass':
    case 'gutter-diagonal':
      return [
        { x: x1, y: y1 },
        { x: x1, y: topCorridorY },
        { x: gutterX, y: topCorridorY },
        { x: gutterX, y: bottomCorridorY },
        { x: x2, y: bottomCorridorY },
        { x: x2, y: y2 },
      ];
  }
}

export function Mam2DRoadmap({
  treeKey,
  tree,
  selectedNodeId,
  completedNodes,
  onSelectNode,
  onSwitchTo3D,
}: Mam2DRoadmapProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });

  const layout = useMemo(() => computeMamTreeLayout(tree), [tree]);
  const neighborhood = useMemo(
    () => getNodeNeighborhood(tree, selectedNodeId),
    [tree, selectedNodeId]
  );

  const canvasW = layout.colCount * CELL_W + PAD * 2;
  const canvasH = layout.rowCount * CELL_H + PAD * 2;

  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const pNode of layout.nodes) {
      map.set(pNode.node.id, {
        x: PAD + pNode.col * CELL_W + (CELL_W - NODE_W) / 2,
        y: PAD + pNode.row * CELL_H + (CELL_H - NODE_H) / 2,
      });
    }
    return map;
  }, [layout.nodes]);

  const fitToViewport = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth || 800;
    const vh = el.clientHeight || 600;
    const topSafe = 58;
    const bottomSafe = 44;
    const availW = Math.max(200, vw - 48);
    const availH = Math.max(200, vh - topSafe - bottomSafe);
    const scale = Math.min(1.06, Math.max(0.32, Math.min(availW / canvasW, availH / canvasH)));
    const x = (vw - canvasW * scale) / 2;
    const y = topSafe + (availH - canvasH * scale) / 2;
    setTransform({ x, y, scale });
  }, [canvasW, canvasH]);

  // Fit tree whenever tree changes or viewport resizes initially
  useEffect(() => {
    fitToViewport();
  }, [treeKey, fitToViewport]);

  const focusSelected = useCallback(() => {
    const el = viewportRef.current;
    if (!el || !selectedNodeId) return;
    const pos = nodePositions.get(selectedNodeId);
    if (!pos) return;
    const vw = el.clientWidth || 800;
    const vh = el.clientHeight || 600;
    const targetScale = Math.max(transform.scale, 1);
    const cx = pos.x + NODE_W / 2;
    const cy = pos.y + NODE_H / 2;
    setTransform({
      x: vw / 2 - cx * targetScale,
      y: vh / 2 - cy * targetScale,
      scale: targetScale,
    });
  }, [nodePositions, selectedNodeId, transform.scale]);

  const zoomAroundCenter = useCallback((factor: number) => {
    const el = viewportRef.current;
    const vw = el?.clientWidth || 800;
    const vh = el?.clientHeight || 600;
    const cx = vw / 2;
    const cy = vh / 2;
    setTransform((prev) => {
      const nextScale = Math.min(2.0, Math.max(0.28, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  }, []);

  // Non-passive wheel zoom anchored at cursor
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY > 0 ? 0.9 : 1.11;
      setTransform((prev) => {
        const nextScale = Math.min(2.0, Math.max(0.28, prev.scale * factor));
        const ratio = nextScale / prev.scale;
        return {
          scale: nextScale,
          x: mx - (mx - prev.x) * ratio,
          y: my - (my - prev.y) * ratio,
        };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: transform.x,
      origY: transform.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
    setTransform((prev) => ({
      ...prev,
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    }));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    dragRef.current.moved = false;
  };

  return (
    <div
      ref={viewportRef}
      className="mam2d-viewport"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Top-Left Telemetry Badge */}
      <div className="mam3d-hud-top-left">
        <div className="mam3d-hud-chip">
          <span className="ib-plate-hazard" aria-hidden="true" />
          <span className="mam3d-hud-tree-name">{tree.name.toUpperCase()}</span>
          <span className="mam3d-hud-count">{tree.nodes.length} NODES</span>
        </div>
      </div>

      {/* Top-Right Toolbar (with 2D / 3D Switcher) */}
      <div
        className="mam3d-hud-toolbar"
        role="toolbar"
        aria-label="2D Roadmap Controls"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mam-dim-switch" role="group" aria-label="View dimension">
          <button type="button" className="mam-dim-btn is-active">
            <Layers size={12} />
            <span>2D</span>
          </button>
          <button type="button" className="mam-dim-btn" onClick={onSwitchTo3D}>
            <Box size={12} />
            <span>3D</span>
          </button>
        </div>

        <span className="mam3d-tool-divider" aria-hidden="true" />

        <button
          type="button"
          className="mam3d-tool-btn"
          onClick={fitToViewport}
          title="Fit entire research tree in view"
        >
          <Maximize2 size={13} />
          <span>Fit</span>
        </button>

        {selectedNodeId && (
          <button
            type="button"
            className="mam3d-tool-btn"
            onClick={focusSelected}
            title="Center on selected node"
          >
            <Crosshair size={13} />
          </button>
        )}

        <span className="mam3d-tool-divider" aria-hidden="true" />

        <button
          type="button"
          className="mam3d-tool-btn"
          onClick={() => zoomAroundCenter(1.18)}
          title="Zoom In"
          aria-label="Zoom In"
        >
          <ZoomIn size={13} />
        </button>
        <button
          type="button"
          className="mam3d-tool-btn"
          onClick={() => zoomAroundCenter(0.84)}
          title="Zoom Out"
          aria-label="Zoom Out"
        >
          <ZoomOut size={13} />
        </button>
      </div>

      {/* Bottom Hint */}
      <div className="mam3d-hud-hint">
        <span>2D SCHEMATIC • DRAG: PAN • SCROLL: ZOOM • CLICK NODE TO INSPECT</span>
      </div>

      {/* Pannable & Zoomable 2D World */}
      <div
        className="mam2d-world"
        style={{
          width: canvasW,
          height: canvasH,
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
      >
        {/* SVG Connecting Lines */}
        <svg className="mam2d-svg" width={canvasW} height={canvasH}>
          <defs>
            <marker
              id="mam2d-arrow-default"
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#38bdf8" />
            </marker>
            <marker
              id="mam2d-arrow-done"
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path d="M 0 1 L 6 3.5 L 0 6 Z" fill="#22c55e" />
            </marker>
            <marker
              id="mam2d-arrow-active"
              markerWidth="8"
              markerHeight="8"
              refX="6.5"
              refY="4"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 Z" fill="#f48721" />
            </marker>
          </defs>

          {layout.edges
            .map((edge) => {
              const touchesSelected = Boolean(
                selectedNodeId &&
                  ((edge.from.node.id === selectedNodeId &&
                    neighborhood.children.has(edge.to.node.id)) ||
                    (edge.to.node.id === selectedNodeId &&
                      (neighborhood.ancestors.has(edge.from.node.id) ||
                        edge.from.node.id === selectedNodeId)) ||
                    (neighborhood.ancestors.has(edge.from.node.id) &&
                      neighborhood.ancestors.has(edge.to.node.id)))
              );
              const bothDone =
                completedNodes.has(edge.from.node.id) && completedNodes.has(edge.to.node.id);
              const priority = touchesSelected ? 2 : bothDone ? 1 : 0;
              return { edge, touchesSelected, bothDone, priority };
            })
            .sort((a, b) => a.priority - b.priority)
            .map(({ edge, touchesSelected, bothDone }) => {
              const pPos = nodePositions.get(edge.from.node.id);
              const cPos = nodePositions.get(edge.to.node.id);
              if (!pPos || !cPos) return null;

              const waypoints = build2DEdgeWaypoints(edge, pPos, cPos);
              const d = buildRoundedOrthoPath(waypoints, 9);

              const stroke = touchesSelected
                ? '#f48721'
                : bothDone
                ? '#22c55e'
                : '#38bdf8';
              const markerId = touchesSelected
                ? 'url(#mam2d-arrow-active)'
                : bothDone
                ? 'url(#mam2d-arrow-done)'
                : 'url(#mam2d-arrow-default)';

              return (
                <g key={edge.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke="#080a0f"
                    strokeWidth={6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={touchesSelected ? 2.6 : 2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={touchesSelected ? 1 : bothDone ? 0.85 : 0.65}
                    markerEnd={markerId}
                  />
                </g>
              );
            })}
        </svg>

        {/* Clean Machined Image + Name Node Cards */}
        {layout.nodes.map((pNode: PositionedMamNode) => {
          const { node } = pNode;
          const pos = nodePositions.get(node.id);
          if (!pos) return null;

          const isSelected = node.id === selectedNodeId;
          const isDone = completedNodes.has(node.id);
          const isLinked =
            neighborhood.ancestors.has(node.id) || neighborhood.children.has(node.id);
          const { imageKey, fallbackUrl } = resolveMamNodeMedia(node, tree.icon);

          return (
            <button
              key={node.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectNode(node.id);
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                dragRef.current.active = false;
                dragRef.current.moved = false;
              }}
              style={{
                left: pos.x,
                top: pos.y,
                width: NODE_W,
                height: NODE_H,
              }}
              className={`mam2d-node-card ${isSelected ? 'is-selected' : ''} ${
                isDone ? 'is-done' : ''
              } ${isLinked ? 'is-linked' : ''}`}
              title={node.name}
            >
              <MamNodePlate
                name={node.name}
                imageKey={imageKey}
                fallbackUrl={fallbackUrl}
                isDone={isDone}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
