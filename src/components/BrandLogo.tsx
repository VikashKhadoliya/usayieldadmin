import React from 'react';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  className?: string;
}

export default function BrandLogo({
  variant = 'dark',
  size = 'md',
  showSubtitle = true,
  className = '',
}: BrandLogoProps) {
  const isLight = variant === 'light';

  // Sizing definitions for typography
  const dimensions = {
    sm: { text: 'text-xl', sub: 'text-[9px] tracking-wider' },
    md: { text: 'text-2xl', sub: 'text-[10px] tracking-widest' },
    lg: { text: 'text-3xl', sub: 'text-[11px] tracking-widest' },
  }[size];

  return (
    <div className={`inline-flex flex-col select-none ${className}`}>
      {/* Pure Typographic Wordmark */}
      <div className={`font-black tracking-tight leading-none ${dimensions.text}`}>
        <span className={isLight ? 'text-white' : 'text-[#0F172A]'}>USA</span>
        <span className="text-[#10B981]">Yield</span>
      </div>

      {/* Subtle fine subtitle without any cluttered imagery */}
      {showSubtitle && (
        <span
          className={`font-bold uppercase mt-1 leading-none ${dimensions.sub} ${
            isLight ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          Rate Comparison
        </span>
      )}
    </div>
  );
}
