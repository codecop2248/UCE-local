import React from 'react';
import { Wallet, AlertCircle, CheckCircle } from 'lucide-react';
import { useWallet } from '@/state/WalletContext';
import { shortenAddress } from '@/lib/ethers';
import { GlassButton } from '@/components/common/GlassButton';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function WalletConnect() {
  const { 
    isConnected, 
    isConnecting, 
    account, 
    error, 
    isWrongNetwork,
    connect, 
    disconnect,
    switchNetwork 
  } = useWallet();

  if (isConnecting) {
    return (
      <GlassButton variant="secondary" disabled>
        <LoadingSpinner size="sm" />
        Connecting...
      </GlassButton>
    );
  }

  if (!isConnected) {
    return (
      <div className="flex flex-col items-end gap-2">
        <GlassButton 
          variant="primary" 
          onClick={connect}
          className="gap-2"
        >
          <Wallet className="h-4 w-4" />
          Connect Wallet
        </GlassButton>
        
        {error && (
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {isWrongNetwork && (
        <GlassButton
          variant="danger"
          onClick={switchNetwork}
          className="gap-2 text-xs px-3 py-1 h-8"
        >
          <AlertCircle className="h-3 w-3" />
          Wrong Network
        </GlassButton>
      )}
      
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <GlassButton variant="secondary" className="gap-2">
            {isWrongNetwork ? (
              <AlertCircle className="h-4 w-4 text-destructive" />
            ) : (
              <CheckCircle className="h-4 w-4 text-green-400" />
            )}
            <span className="font-mono text-sm">
              {shortenAddress(account!)}
            </span>
          </GlassButton>
        </DropdownMenuTrigger>
        
        <DropdownMenuContent 
          className="glass border-glass-border/30 bg-popover/90 backdrop-blur-glass"
          align="end"
        >
          <DropdownMenuItem
            onClick={() => navigator.clipboard.writeText(account!)}
            className="cursor-pointer hover:bg-glass-bg/50"
          >
            Copy Address
          </DropdownMenuItem>
          
          <DropdownMenuSeparator className="bg-border/30" />
          
          {isWrongNetwork && (
            <>
              <DropdownMenuItem
                onClick={switchNetwork}
                className="cursor-pointer hover:bg-glass-bg/50 text-destructive"
              >
                Switch Network
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border/30" />
            </>
          )}
          
          <DropdownMenuItem
            onClick={disconnect}
            className="cursor-pointer hover:bg-glass-bg/50 text-destructive"
          >
            Disconnect
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}