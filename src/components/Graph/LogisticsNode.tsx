import { Handle, Position, useReactFlow, useNodeConnections, NodeProps, useUpdateNodeInternals } from '@xyflow/react';
import React, { useEffect } from 'react';
import { AppImage } from '../Common/AppImage';

export const LogisticsNode = React.memo(function LogisticsNode({ id, data }: NodeProps) {
  const isSplitter = data.type === 'splitter';
  const imgUrl = isSplitter
    ? 'https://satisfactory.wiki.gg/wiki/Special:FilePath/Conveyor_Splitter.png'
    : 'https://satisfactory.wiki.gg/wiki/Special:FilePath/Conveyor_Merger.png';

  const { setNodes } = useReactFlow();
  const isFlipped = !!data.isFlipped;
  const updateNodeInternals = useUpdateNodeInternals();

  const connections = useNodeConnections({ id });
  const defaultTargetSide = isFlipped ? 'right' : 'left';
  const defaultSourceSide = isFlipped ? 'left' : 'right';
  const hasPort = (side: 'left' | 'right' | 'top' | 'bottom') =>
    connections.some((c) => {
      if (c.target === id) return (c.targetHandle || defaultTargetSide) === side;
      if (c.source === id) return (c.sourceHandle || defaultSourceSide) === side;
      return false;
    });

  const hasLeft = hasPort('left');
  const hasRight = hasPort('right');
  const hasTop = hasPort('top');
  const hasBottom = hasPort('bottom');

  useEffect(() => {
    updateNodeInternals(id);
  }, [isFlipped, id, updateNodeInternals]);

  const toggleFlip = (e: React.MouseEvent) => {
    e.stopPropagation();
    setNodes((nodes) =>
      nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, isFlipped: !isFlipped } } : n))
    );
  };

  return (
    <div
      className="sf-logi-node group"
      title={`${isSplitter ? 'Splitter' : 'Merger'} - Click to highlight flow path`}
    >
      {/* Conditional port collars matching connected handles */}
      {hasLeft && <div className="sf-mn-port sf-mn-port-left !h-5 !w-1.5 !-left-1" aria-hidden="true" />}
      {hasRight && <div className="sf-mn-port sf-mn-port-right !h-5 !w-1.5 !-right-1" aria-hidden="true" />}
      {hasTop && <div className="sf-logi-port-tb sf-logi-port-top" aria-hidden="true" />}
      {hasBottom && <div className="sf-logi-port-tb sf-logi-port-bottom" aria-hidden="true" />}

      <svg className="sf-mn-frame-svg" viewBox="0 0 56 56" fill="none" aria-hidden="true">
        <polygon
          className="sf-mn-frame-outline"
          points="8,1 48,1 55,8 55,48 48,55 8,55 1,48 1,8"
        />
      </svg>

      <Handle
        id={isFlipped ? 'right' : 'left'}
        type="target"
        position={isFlipped ? Position.Right : Position.Left}
        className={`w-2 h-2 bg-[#38bdf8] border-none ${isFlipped ? '-right-1' : '-left-1'}`}
      />
      <Handle
        id={isFlipped ? 'right' : 'left'}
        type="source"
        position={isFlipped ? Position.Right : Position.Left}
        className="w-2 h-2 opacity-0"
      />

      <Handle id="top" type="target" position={Position.Top} className="w-2 h-2 bg-purple-500 border-none -top-1" />
      <Handle id="top" type="source" position={Position.Top} className="w-2 h-2 opacity-0 -top-1" />

      <Handle id="bottom" type="target" position={Position.Bottom} className="w-2 h-2 bg-purple-500 border-none -bottom-1" />
      <Handle id="bottom" type="source" position={Position.Bottom} className="w-2 h-2 opacity-0 -bottom-1" />

      <div className="sf-logi-armor">
        <div className="w-full h-full rounded-[4px] bg-[#090c12] border border-[#07090e] p-1 flex items-center justify-center shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)]">
          <AppImage
            idKey={isSplitter ? 'conveyor_attachment_splitter_smart' : 'conveyor_attachment_merger_priority'}
            fallbackUrl={imgUrl}
            alt={data.type as string}
            className="w-full h-full object-contain drop-shadow-md select-none pointer-events-none"
          />
        </div>
      </div>

      <Handle
        id={isFlipped ? 'left' : 'right'}
        type="source"
        position={isFlipped ? Position.Left : Position.Right}
        className={`w-2 h-2 bg-[#38bdf8] border-none ${isFlipped ? '-left-1' : '-right-1'}`}
      />
      <Handle
        id={isFlipped ? 'left' : 'right'}
        type="target"
        position={isFlipped ? Position.Left : Position.Right}
        className="w-2 h-2 opacity-0"
      />

      <button
        type="button"
        onClick={toggleFlip}
        className="absolute -top-2.5 -right-2.5 w-5 h-5 bg-[#0a0d13] hover:bg-[#38bdf8] border border-[#323845] hover:border-[#38bdf8] rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 cursor-pointer z-50 text-[#94a3b8] hover:text-black shadow-lg"
        title={`Flip ${isSplitter ? 'Splitter' : 'Merger'} Direction`}
      >
        <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 7L3 12l5 5M16 17l5-5-5-5M3 12h18" />
        </svg>
      </button>

      <div className="absolute top-[60px] left-1/2 -translate-x-1/2 bg-[#070c12] text-[#bae6fd] text-[9.5px] px-1.5 py-0.5 rounded border border-[#1e2b3d] whitespace-nowrap font-mono font-bold shadow-[0_4px_10px_rgba(0,0,0,0.8)] select-none pointer-events-none tabular-nums">
        {(data.rate as number).toFixed(1)}/min
      </div>
    </div>
  );
});
