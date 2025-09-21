import React, { useState, useEffect, useMemo } from 'react';
import { Building2, TrendingDown, AlertCircle } from 'lucide-react';
import { useWallet } from '@/state/WalletContext';
import { GlassCard } from '@/components/common/GlassCard';
import { GlassButton } from '@/components/common/GlassButton';
import { GlassInput } from '@/components/common/GlassInput';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { config, getFamilyAssets } from '@/config/config';
import { getUCEContract, getTokenDecimals, getOxAssetAddress, approveIfNeeded, parseAmount, parseError, getExplorerTxUrl } from '@/lib/ethers';
import { ethers } from 'ethers';
import { toast } from '@/components/ui/sonner';
import { TokenSelect } from '@/components/common/TokenSelect';

export default function Allocator() {
  const { isConnected, account, provider, signer, connect, switchNetwork, isWrongNetwork } = useWallet();
  const [isLoading, setIsLoading] = useState(true);
  const [isAllocator, setIsAllocator] = useState<boolean>(false);
  const [line, setLine] = useState<{ ceiling: bigint; dailyCap: bigint; mintedToday: bigint } | null>(null);
  const [allocatorBalance, setAllocatorBalance] = useState<bigint>(0n);
  const [allocatorDebt, setAllocatorDebt] = useState<bigint>(0n);

  const [swapAmount, setSwapAmount] = useState('');
  const [selectedAsset, setSelectedAsset] = useState('');
  const [assetDecimals, setAssetDecimals] = useState<number>(6);
  const [oxUSD, setOxUSD] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const usdAssets = getFamilyAssets('USD');
  const usdUceAddress = config.families.USD.uce;

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!account) { setIsLoading(false); return; }
      // Use read-only provider tied to config chain to avoid wallet-network mismatches
      const readProvider = new ethers.JsonRpcProvider(config.rpcUrl);
      const uce = getUCEContract('USD', readProvider);
      try {
        console.log('[ALLOCATOR] checking status for', account, 'on', config.families.USD.uce);
        const [isAlloc, debt, lineRaw, ox] = await Promise.all([
          uce.isAllocator(account),
          uce.allocatorDebt(account),
          uce.allocatorLines(account),
          getOxAssetAddress('USD', readProvider),
        ]);
        if (!mounted) return;
        setIsAllocator(Boolean(isAlloc));
        setAllocatorBalance(0n); // removed onchain balance; show 0 or compute offchain reserved if needed
        setAllocatorDebt(debt as bigint);
        setLine({ ceiling: lineRaw.ceiling, dailyCap: lineRaw.dailyCap, mintedToday: lineRaw.mintedToday });
        setOxUSD(ox);
        console.log('[ALLOCATOR] status', { isAlloc, debt: (debt as bigint).toString(), ox });
      } catch (e) {
        console.error('[ALLOCATOR] status error', e);
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [account]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!provider || !selectedAsset) return;
      const d = await getTokenDecimals(selectedAsset, provider);
      if (mounted) setAssetDecimals(d);
      console.log('[ALLOCATOR] selected asset decimals', d);
    })();
    return () => { mounted = false; };
  }, [provider, selectedAsset]);

  const handleSwap = async () => {
    if (!isAllocator || !selectedAsset || !swapAmount || !account || !signer) return;
    if (isWrongNetwork) {
      await switchNetwork();
      return;
    }
    try {
      const signerAddr = await signer.getAddress();
      if (signerAddr.toLowerCase() !== account.toLowerCase()) {
        await connect();
      }
    } catch {}
    setBusy(true);
    try {
      const uce = getUCEContract('USD', signer);
      const amount = parseAmount(swapAmount, assetDecimals);
      console.log('[ALLOCATOR] approving', { token: selectedAsset, amount: amount.toString() });
      const approveId = toast.loading('Approving asset...');
      await approveIfNeeded(selectedAsset, account, usdUceAddress, amount, signer);
      toast.success('Approval confirmed', { id: approveId });

      console.log('[ALLOCATOR] swapExactIn', { assetIn: selectedAsset, oxUSD, amount: amount.toString() });
      const txPending = toast.loading('Swapping to 0xUSD...');
      // Updated signature: swapExactIn(address assetIn, address assetOut, uint256 amountIn, address receiver, uint256 referralCode)
      const tx = await uce.swapExactIn(selectedAsset, oxUSD, amount, account, 0);
      console.log('[ALLOCATOR] tx', tx.hash);
      await tx.wait();
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Swap confirmed · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Swap confirmed', { id: txPending });
      setSwapAmount('');
    } catch (e) {
      console.error('[ALLOCATOR] swap failed', e);
      // If wallet permissions were lost, prompt reconnect
      // @ts-ignore
      if (e && (e.code === 4100)) {
        toast.error('Wallet not authorized. Reconnecting...');
        await connect();
      } else {
        toast.error(parseError(e));
      }
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <GlassCard className="p-8 text-center">
          <LoadingSpinner className="mx-auto mb-4" />
          <p className="text-muted-foreground">Checking allocator permissions...</p>
        </GlassCard>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto">
        <GlassCard className="p-8 text-center">
          <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-4">Allocator Access</h2>
          <p className="text-muted-foreground">
            Connect your wallet to access allocator functions.
          </p>
        </GlassCard>
      </div>
    );
  }

  if (!isAllocator) {
    return (
      <div className="max-w-md mx-auto">
        <GlassCard className="p-8 text-center">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 text-destructive" />
          <h2 className="text-2xl font-bold mb-4">Access Denied</h2>
          <p className="text-muted-foreground mb-4">
            You are not registered as an allocator for the USD family.
          </p>
          <p className="text-sm text-muted-foreground font-mono">
            {account}
          </p>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
              Allocator Dashboard
            </h1>
            <p className="text-muted-foreground">
              USD Family Operations
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium">Allocator Access</span>
          </div>
        </div>
        <div className="mt-4 p-4 glass rounded-lg">
          <div className="text-sm text-muted-foreground mb-1">UCE Contract</div>
          <div className="font-mono text-sm">{usdUceAddress}</div>
        </div>
      </GlassCard>

      {/* Credit Summary */}
      <GlassCard className="p-6" variant="elevated">
        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
          <TrendingDown className="h-5 w-5" />
          Credit Summary
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{Number(allocatorBalance) / 1e18}</div>
            <div className="text-sm text-muted-foreground">Balance</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-destructive">{Number(allocatorDebt) / 1e18}</div>
            <div className="text-sm text-muted-foreground">Debt</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold">{line ? Number(line.ceiling) / 1e18 : 0}</div>
            <div className="text-sm text-muted-foreground">Ceiling</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-accent">{line ? (Number(line.ceiling - line.mintedToday) / 1e18) : 0}</div>
            <div className="text-sm text-muted-foreground">Remaining Credit (approx)</div>
          </div>
        </div>
      </GlassCard>

      {/* Allocator Swap */}
      <GlassCard className="p-6" variant="elevated">
        <h2 className="text-xl font-semibold mb-6">Allocator Swap</h2>
        <div className="bg-accent/10 border border-accent/20 rounded-lg p-4 mb-6">
          <div className="flex items-center gap-2 text-accent mb-2">
            <AlertCircle className="h-4 w-4" />
            <span className="font-medium">Allocator Rules</span>
          </div>
          <ul className="text-sm text-muted-foreground space-y-1 ml-6">
            <li>• Only underlying → 0xUSD swaps allowed</li>
            <li>• 0xUSD → underlying swaps are restricted</li>
            <li>• Swaps debit allocator balances and reserved 0x</li>
          </ul>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Asset</label>
            <TokenSelect
              assets={usdAssets.filter(asset => !asset.symbol.startsWith('0x'))}
              value={selectedAsset}
              onChange={(addr) => setSelectedAsset(addr)}
              placeholder="Select asset"
            />
          </div>

          <GlassInput
            label="Amount"
            placeholder="0.0"
            value={swapAmount}
            onChange={(e) => setSwapAmount(e.target.value)}
          />

          <div className="flex items-end">
            <GlassButton
              variant="primary"
              className="w-full"
              onClick={handleSwap}
              disabled={!selectedAsset || !swapAmount || busy}
            >
              {busy ? 'Swapping...' : 'Swap to 0xUSD'}
            </GlassButton>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}