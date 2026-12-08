import React from 'react';
import { NodeProps, NodeResizer, NodeToolbar, useReactFlow, Position } from '@xyflow/react';

const COLORS = [
  '#243142',
  '#422424',
  '#24422e',
  '#423924',
  '#3d2442',
];

export const GroupNode = React.memo(function GroupNode({ id, selected, data }: NodeProps) {
  const { setNodes } = useReactFlow();
  const color = (data.color as string) || COLORS[0];

  const changeColor = (newColor: string) => {
    setNodes((nds) =>
      nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, color: newColor } } : n))
    );
  };

  return (
    <div
      className="w-full h-full border-2 border-dashed rounded-[10px] shadow-lg relative min-w-[100px] min-h-[100px] transition-colors group"
      style={{ backgroundColor: `${color}2b`, borderColor: `${color}99` }}
    >
      <NodeToolbar isVisible={selected} position={Position.Top}>
        <div className="sf-plate-bar p-1 gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => changeColor(c)}
              className="w-5 h-5 rounded-full border border-white/25 hover:scale-110 transition-transform cursor-pointer"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </NodeToolbar>

      <NodeResizer
        lineStyle={{ borderWidth: 2, borderColor: '#38bdf8' }}
        handleStyle={{
          width: 8,
          height: 8,
          backgroundColor: '#38bdf8',
          border: 'none',
          borderRadius: '50%',
        }}
        isVisible={selected}
        minWidth={100}
        minHeight={100}
      />

      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 m-2 rounded bg-[#0c0f15]/90 border border-[#222838] pointer-events-none">
        <span className="ib-plate-hazard w-2 h-2" aria-hidden="true" />
        <span className="font-mono text-[9.5px] font-extrabold tracking-[0.14em] uppercase text-[#cbd5e1]">
          {data.label ? String(data.label) : 'ZONE // GROUP'}
        </span>
      </div>
    </div>
  );
});
