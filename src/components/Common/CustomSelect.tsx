import React from 'react';
import { ChevronDown } from 'lucide-react';

interface Option {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: Option[];
}

export function CustomSelect({ value, onChange, options }: CustomSelectProps) {
  const selectedOption = options.find(o => o.value === value) || options[0];

  return (
    <div className="relative w-full">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-1.5 rounded-[5px] outline-none transition-all text-xs text-[#e2e8f0] bg-[#080a0f] border border-[#222838] font-mono cursor-pointer appearance-none pr-7 hover:border-[#f48721]/60 focus:border-[#f48721] hover:text-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)]"
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            className="bg-[#111214] text-[#e4e3e0] font-mono py-1"
          >
            {option.label}
          </option>
        ))}
      </select>
      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
        <ChevronDown size={12} className="text-[#8E9299]" />
      </div>
    </div>
  );
}

