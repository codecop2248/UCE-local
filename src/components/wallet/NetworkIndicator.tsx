import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useWallet } from '@/state/WalletContext';
import { config } from '@/config/config';
import { cn } from '@/lib/utils';

const networkNames: Record<number, string> = {
  1: 'Ethereum',
  11155111: 'Sepolia',
  137: 'Polygon',
  42161: 'Arbitrum',
  8453: 'Base',
  84532: 'Base Sepolia',
};

export function NetworkIndicator() {
  const { chainId, isConnected, isWrongNetwork } = useWallet();

  if (!isConnected) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <WifiOff className="h-4 w-4" />
        <span className="text-xs hidden sm:inline">Not Connected</span>
      </div>
    );
  }

  const networkName = chainId ? (networkNames[chainId] || `Chain ${chainId}`) : 'Unknown';
  const targetNetworkName = networkNames[config.chainId] || `Chain ${config.chainId}`;

  return (
    <div className={cn(
      "flex items-center gap-2 px-3 py-1 rounded-lg text-xs",
      "glass border-glass-border/30",
      isWrongNetwork 
        ? "text-destructive border-destructive/30" 
        : "text-green-600 border-green-600/30"
    )}>
      <Wifi className="h-3 w-3" />
      <span className="font-medium hidden sm:inline">
        {isWrongNetwork ? `${networkName} → ${targetNetworkName}` : networkName}
      </span>
      <div className={cn(
        "w-2 h-2 rounded-full",
        isWrongNetwork ? "bg-destructive" : "bg-green-600"
      )} />
    </div>
  );
}