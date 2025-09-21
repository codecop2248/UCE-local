import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TokenIcon } from '@/components/common/TokenIcon';
import type { AssetConfig } from '@/config/config';

export interface TokenSelectProps {
  assets: AssetConfig[];
  value: string;
  onChange: (address: string) => void;
  placeholder?: string;
}

export function TokenSelect({ assets, value, onChange, placeholder = 'Select token' }: TokenSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="glass flex-1 px-3 py-2 rounded-lg border-glass-border/30 focus:border-primary/50">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" className="z-50">
        {assets.map((asset) => (
          <SelectItem key={asset.address} value={asset.address}>
            <div className="flex items-center gap-2">
              <TokenIcon symbol={asset.symbol} size={16} />
              <span>{asset.symbol} - {asset.name}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}


