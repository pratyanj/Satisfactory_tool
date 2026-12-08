import React from 'react';
import { AppImage } from '../Common/AppImage';
import { BaseEdge, EdgeProps, getSmoothStepPath, EdgeLabelRenderer } from '@xyflow/react';

export const SatisfactoryEdge = React.memo(function SatisfactoryEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  label,
  labelStyle,
  labelBgStyle,
  data,
}: EdgeProps) {
  let sY = sourceY;
  let tY = targetY;

  const totalSplits = data?.totalSplits as number | undefined;
  const splitIndex = data?.splitIndex as number | undefined;

  if (totalSplits && totalSplits > 1 && typeof splitIndex === 'number') {
    const offsetDistance = 24; // Elegant 24px vertical spacing between parallel belts
    const offset = (splitIndex - (totalSplits - 1) / 2) * offsetDistance;
    sY += offset;
    tY += offset;
  }

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY: sY,
    sourcePosition,
    targetX,
    targetY: tY,
    targetPosition,
    borderRadius: 8,
  });

  const isOverloaded = !!data?.isOverloaded;
  const isFluid = !!data?.isFluid;
  const flowRate = (data?.rate as number) || 0;

  // Belt/pipe planning info (B)
  const lanes = (data?.lanes as number) ?? 1;
  const utilizationPct = (data?.utilizationPct as number) ?? 100;
  const transportName = (data?.transportName as string) ?? (isFluid ? 'Pipe' : 'Belt');
  const transportNoun = (data?.transportNoun as string) ?? (isFluid ? 'Pipe' : 'Belt');
  const recommendedTier = data?.recommendedTier as string | null | undefined;

  // Animation duration inversely proportional to flow
  const duration = isOverloaded ? 0.45 : Math.max(0.6, 3 / (flowRate / 60 + 0.5));

  // Armored conduit colors matching Option 2 manifold sockets
  const channelStroke = isOverloaded ? '#6b1818' : isFluid ? '#0d364a' : '#202938';
  const coreRailStroke = isOverloaded ? '#ef4444' : '#38bdf8';
  const flowStroke = isOverloaded ? '#fca5a5' : isFluid ? '#67e8f9' : '#38bdf8';
  // Dash+gap periods sum to 20 to match @keyframes dash (20 -> 0) seamlessly
  const flowDashArray = isFluid ? '12, 8' : '5, 15';

  return (
    <>
      {/* Layer 1: Solid Outer Armored Conduit Casing */}
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: '#090b10',
          strokeWidth: isOverloaded ? 9 : 8,
          strokeDasharray: 'none',
          animation: 'none',
          strokeLinecap: 'butt',
          strokeLinejoin: 'round',
          transition: 'stroke 0.25s, stroke-width 0.25s',
        }}
      />

      {/* Layer 2: Solid Inner Machined Channel Bed */}
      <path
        d={edgePath}
        fill="none"
        stroke={channelStroke}
        strokeWidth={isOverloaded ? 5 : 4.5}
        strokeLinecap="butt"
        strokeLinejoin="round"
        style={{ strokeDasharray: 'none', animation: 'none' }}
      />

      {/* Layer 3a: Luminous Inner Track Rail (always visible even when animations are off) */}
      <path
        d={edgePath}
        fill="none"
        stroke={coreRailStroke}
        strokeWidth={1.25}
        strokeOpacity={isOverloaded ? 0.55 : 0.3}
        strokeLinecap="butt"
        strokeLinejoin="round"
        style={{ strokeDasharray: 'none', animation: 'none' }}
      />

      {/* Layer 3b: Animated Conduit Energy / Item Pulse */}
      {!data?.disableAnimations && (
        <path
          d={edgePath}
          fill="none"
          stroke={flowStroke}
          strokeWidth={2.2}
          strokeLinecap="round"
          style={{
            strokeDasharray: flowDashArray,
            animation: `dash ${duration}s linear infinite`,
            opacity: 0.92,
          }}
        />
      )}

      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className="nodrag nopan"
          >
            <div
              className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold flex items-center gap-1.5 ${
                isOverloaded
                  ? 'bg-[#2b0b0e] text-[#fecaca] border-[#ef4444] shadow-[0_0_12px_rgba(239,68,68,0.28)]'
                  : isFluid
                  ? 'bg-[#071620] text-[#bae6fd] border-[#0284c7] shadow-[0_4px_12px_rgba(0,0,0,0.85)]'
                  : 'bg-[#090d14] text-[#e2e8f0] border-[#263246] shadow-[0_4px_12px_rgba(0,0,0,0.85)]'
              }`}
            >
              {isFluid && (
                <span title="Pipe (fluid)" className="shrink-0" style={{ color: '#67e8f9' }}>
                  <svg width="9" height="11" viewBox="0 0 9 11" fill="currentColor" aria-hidden="true">
                    <path d="M4.5 0C4.5 0 0 5 0 7.5A4.5 4.5 0 0 0 9 7.5C9 5 4.5 0 4.5 0Z" />
                  </svg>
                </span>
              )}
              {data?.itemImageUrl && (
                <AppImage
                  idKey={undefined}
                  fallbackUrl={data.itemImageUrl as string}
                  className="w-4 h-4 object-contain shrink-0"
                  alt="Item"
                />
              )}
              {label}
            </div>

            {/* Belt/pipe planning line (B): lanes × tier + utilization */}
            <div className="mt-0.5 flex items-center justify-center gap-1 whitespace-nowrap">
              <span
                className={`px-1.5 py-px rounded text-[8px] font-mono font-bold border ${
                  isOverloaded
                    ? 'bg-[#20090b] text-[#fca5a5] border-[#7f1d1d]'
                    : 'bg-[#080b10] text-[#94a3b8] border-[#1e2636]'
                }`}
                title={`${lanes}× ${transportName} at ${utilizationPct}% capacity`}
              >
                {lanes > 1 ? `${lanes}× ${transportName}` : `${transportName} · ${utilizationPct}%`}
              </span>
              {recommendedTier && (
                <span
                  className="px-1.5 py-px rounded text-[8px] font-mono font-bold bg-[#071f13] text-[#4ade80] border border-[#15803d]"
                  title={`A single ${recommendedTier} carries ${flowRate.toFixed(0)}/min — upgrade to use one ${transportNoun.toLowerCase()} instead of ${lanes}.`}
                >
                  → 1× {recommendedTier}
                </span>
              )}
            </div>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
