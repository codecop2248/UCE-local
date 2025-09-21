import React from 'react';

export interface TokenIconProps {
  symbol?: string;
  size?: number;
  className?: string;
}

function getIconSrc(symbol?: string): string {
  const sym = (symbol || '').toUpperCase();
  switch (sym) {
    case '0XUSD':
      return '/0xUSD-solid.svg';
    case 'USDC':
      return '/usdc_svg.png';
    default:
      return '/placeholder.svg';
  }
}

export function TokenIcon({ symbol, size = 20, className }: TokenIconProps) {
  const src = getIconSrc(symbol);
  return (
    <img
      src={src}
      width={size}
      height={size}
      alt={symbol ? `${symbol} logo` : 'token logo'}
      className={className}
      style={{ width: size, height: size }}
    />
  );
}

export function resolveTokenIcon(symbol?: string): string {
  return getIconSrc(symbol);
}


