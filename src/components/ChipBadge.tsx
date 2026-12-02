import React from 'react';

interface ChipBadgeProps {
  value: number;
  color: string;
  size?: 'sm' | 'md';
  count?: number;
}

export const ChipBadge: React.FC<ChipBadgeProps> = ({
  value,
  color,
  size = 'sm',
  count,
}) => {
  const outerDim = size === 'md' ? 'w-14 h-14' : 'w-11 h-11';
  const innerDim = size === 'md' ? 'w-10 h-10' : 'w-8 h-8';
  const pillText = size === 'md' ? 'text-[10px]' : 'text-[9px]';
  const formatted =
    value >= 1000 ? `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k` : String(value);

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div
        className={`relative ${outerDim} rounded-full flex items-center justify-center shadow-md border-[3px] border-dashed border-white/75 select-none overflow-hidden`}
        style={{ backgroundColor: color }}
        title={`Ficha de ${value.toLocaleString('es-ES')}`}
      >
        <div
          className={`${innerDim} rounded-full overflow-hidden flex items-center justify-center ring-1 ring-black/40 bg-[#2C3035]`}
        >
          <img
            src="/logo.png"
            alt={`Ficha ${formatted}`}
            className="w-full h-full object-contain pointer-events-none"
            draggable={false}
          />
        </div>
        <span
          className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 bg-black/90 text-white border border-white/30 px-1.5 py-[1px] rounded-full ${pillText} font-mono-tabular font-bold leading-none shadow-sm`}
        >
          {formatted}
        </span>
      </div>
      {count !== undefined && (
        <span className="text-[11px] font-mono-tabular font-semibold text-slate-300">
          ×{count}
        </span>
      )}
    </div>
  );
};
