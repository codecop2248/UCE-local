import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useWallet } from '@/state/WalletContext';
import { useFamilyContext } from '@/components/layout/FamilySwitcher';
import { GlassCard } from '@/components/common/GlassCard';
import { GlassButton } from '@/components/common/GlassButton';
import { GlassInput } from '@/components/common/GlassInput';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Label } from '@/components/ui/label';
import { config } from '@/config/config';
import { ethers } from 'ethers';
import { getERC20Contract, getERC4626Contract, formatAmount, parseAmount, approveIfNeeded, getOxAssetAddress, getTokenDecimals, getExplorerTxUrl } from '@/lib/ethers';
import { toast } from '@/components/ui/sonner';

export default function Staking() {
  const { isConnected, account, signer } = useWallet();
  const { selectedFamily } = useFamilyContext();

  const [oxBal, setOxBal] = useState<string>('0.0');
  const [sBal, setSBal] = useState<string>('0.0');
  const [totalAssets, setTotalAssets] = useState<string>('0.0');
  const [totalSupply, setTotalSupply] = useState<string>('0.0');
  const [stakedAssets, setStakedAssets] = useState<string>('0.0');
  const [amount, setAmount] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [oxAddress, setOxAddress] = useState<string>('');
  const sAddress = useMemo(() => config.families[selectedFamily].sOxAsset || '', [selectedFamily]);
  const [vaultAsset, setVaultAsset] = useState<string>('');
  const [assetDecimals, setAssetDecimals] = useState<number>(18);
  // Resolve ox asset dynamically if not configured
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        console.log('[STAKING] resolving ox asset for family', selectedFamily);
        const readProvider = new ethers.JsonRpcProvider(config.rpcUrl);
        const ox = await getOxAssetAddress(selectedFamily, readProvider as any);
        console.log('[STAKING] ox resolved', ox);
        if (mounted) setOxAddress(ox);
      } catch (e) {
        console.warn('[Staking] failed to resolve ox asset', e);
        if (mounted) setOxAddress('');
      }
    })();
    return () => { mounted = false; };
  }, [selectedFamily]);


  const decimals = 18; // share token usually 18

  const refresh = useCallback(async () => {
    if (!isConnected) { console.log('[STAKING] refresh skip: not connected'); return; }
    if (!account) { console.log('[STAKING] refresh skip: no account'); return; }
    if (!signer) { console.log('[STAKING] refresh skip: no signer'); return; }
    if (!sAddress) { console.log('[STAKING] refresh skip: no sAddress'); return; }
    if (!vaultAsset) { console.log('[STAKING] refresh skip: no vaultAsset'); return; }
    try {
      console.log('[STAKING] refresh', { account, sAddress, vaultAsset, assetDecimals });
      const erc20 = getERC20Contract(vaultAsset, signer);
      const sVault = getERC4626Contract(sAddress, signer);
      const [bal, sbal, ta, ts] = await Promise.all([
        erc20.balanceOf(account),
        getERC20Contract(sAddress, signer).balanceOf(account),
        sVault.totalAssets(),
        sVault.totalSupply(),
      ]);
      console.log('[STAKING] raw balances', {
        userAssetBal: bal?.toString?.(),
        userShareBal: sbal?.toString?.(),
        totalAssets: ta?.toString?.(),
        totalSupply: ts?.toString?.()
      });
      let userAssetsFromShares = 0n;
      try {
        userAssetsFromShares = await sVault.convertToAssets(sbal);
        console.log('[STAKING] convertToAssets(user shares)', userAssetsFromShares?.toString?.());
      } catch {}
      setOxBal(formatAmount(bal, assetDecimals));
      setSBal(formatAmount(sbal, decimals));
      setTotalAssets(formatAmount(ta, assetDecimals));
      setTotalSupply(formatAmount(ts, decimals));
      setStakedAssets(formatAmount(userAssetsFromShares, assetDecimals));
    } catch (e) {
      console.error('[Staking] refresh failed', e);
    }
  }, [isConnected, account, signer, sAddress, vaultAsset, assetDecimals]);

  useEffect(() => { refresh(); }, [refresh]);

  // Auto-refresh: on new blocks when available, else poll every 8s; also on tab focus
  useEffect(() => {
    if (!isConnected) return;
    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        const prov: any = signer?.provider;
        if (prov && typeof prov.on === 'function' && typeof prov.off === 'function') {
          const onBlock = () => refresh();
          prov.on('block', onBlock);
          cleanup = () => prov.off('block', onBlock);
        } else {
          const id = setInterval(() => { refresh(); }, 8000);
          cleanup = () => clearInterval(id as unknown as number);
        }
      } catch {
        const id = setInterval(() => { refresh(); }, 8000);
        cleanup = () => clearInterval(id as unknown as number);
      }
    })();
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { if (cleanup) cleanup(); document.removeEventListener('visibilitychange', onVis); };
  }, [isConnected, signer, refresh]);

  const handleDeposit = useCallback(async () => {
    if (!isConnected || !account || !signer || !sAddress || !vaultAsset) return;
    try {
      setIsLoading(true);
      const assets = parseAmount(amount, assetDecimals);
      if (assets <= 0n) return;
      await approveIfNeeded(vaultAsset, account, sAddress, assets, signer);
      const sVault = getERC4626Contract(sAddress, signer);
      const tx = await sVault.deposit(assets, account);
      const txHash = tx.hash;
      const id = toast.loading('Depositing...');
      await tx.wait();
      const link = getExplorerTxUrl(txHash);
      toast.success(
        link ? (
          <span>
            Deposit confirmed · <a href={link} target="_blank" rel="noreferrer" className="underline">View on Explorer</a>
          </span>
        ) : 'Deposit confirmed',
        { id }
      );
      setAmount('');
      await refresh();
    } catch (e: any) {
      toast.error(e?.message || 'Deposit failed');
      console.error('[Staking] deposit failed', e);
    } finally {
      setIsLoading(false);
    }
  }, [isConnected, account, signer, sAddress, vaultAsset, amount, assetDecimals, refresh]);

  const handleRedeem = useCallback(async () => {
    if (!isConnected || !account || !signer || !sAddress) return;
    try {
      setIsLoading(true);
      const shares = parseAmount(amount, decimals);
      if (shares <= 0n) return;
      const sVault = getERC4626Contract(sAddress, signer);
      const tx = await sVault.redeem(shares, account, account);
      const txHash = tx.hash;
      const id = toast.loading('Redeeming...');
      await tx.wait();
      const link = getExplorerTxUrl(txHash);
      toast.success(
        link ? (
          <span>
            Redeem confirmed · <a href={link} target="_blank" rel="noreferrer" className="underline">View on Explorer</a>
          </span>
        ) : 'Redeem confirmed',
        { id }
      );
      setAmount('');
      await refresh();
    } catch (e: any) {
      toast.error(e?.message || 'Redeem failed');
      console.error('[Staking] redeem failed', e);
    } finally {
      setIsLoading(false);
    }
  }, [isConnected, account, signer, sAddress, amount, refresh]);

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto">
        <GlassCard className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4 bg-gradient-primary bg-clip-text text-transparent">Connect Your Wallet</h2>
          <p className="text-muted-foreground">Connect to stake your 0x assets.</p>
        </GlassCard>
      </div>
    );
  }

  // Fetch vault's underlying asset and decimals
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!sAddress) { console.log('[STAKING] no sAddress to resolve vault asset'); setVaultAsset(''); return; }
        const readProvider = new ethers.JsonRpcProvider(config.rpcUrl);
        const sVault = getERC4626Contract(sAddress, readProvider);
        const code = await readProvider.getCode(sAddress);
        console.log('[STAKING] sVault code length', code?.length || 0);
        if (!code || code === '0x') {
          console.warn('[STAKING] sAddress has no code on this RPC/network', sAddress);
        }
        const a: string = await sVault.asset();
        const d = await getTokenDecimals(a, readProvider);
        console.log('[STAKING] vault.asset resolved', { asset: a, decimals: d });
        if (mounted) { setVaultAsset(a); setAssetDecimals(d || 18); }
      } catch (e) {
        console.warn('[Staking] vault asset resolution failed', e);
        // Fallback: use resolved ox address if available
        if (mounted) {
          if (oxAddress && oxAddress !== ethers.ZeroAddress) {
            console.log('[STAKING] fallback to oxAddress as vault asset', oxAddress);
            setVaultAsset(oxAddress);
          } else {
            setVaultAsset('');
          }
          setAssetDecimals(18);
        }
      }
    })();
    return () => { mounted = false; };
  }, [sAddress]);

  const oxConfigured = (oxAddress && oxAddress !== ethers.ZeroAddress) || !!vaultAsset;
  if (!sAddress || !oxConfigured) {
    return (
      <div className="max-w-md mx-auto">
        <GlassCard className="p-8 text-center">
          <h2 className="text-xl font-semibold mb-2">Staking Not Configured</h2>
          <p className="text-muted-foreground">Missing oxAsset or sOxAsset address for {selectedFamily}.</p>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-6">
      <GlassCard className="p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Stake 0x{selectedFamily}</h1>
          <div className="text-sm text-muted-foreground">Simple ERC-4626 staking</div>
        </div>
      </GlassCard>

      <GlassCard className="p-6" variant="elevated">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>0x Balance</Label>
            <div className="font-mono text-lg">{oxBal}</div>
          </div>
          <div>
            <Label>s0x Balance</Label>
            <div className="font-mono text-lg">{sBal}</div>
          </div>
          <div>
            <Label>Total Assets</Label>
            <div className="font-mono text-sm text-muted-foreground">{totalAssets}</div>
          </div>
          <div>
            <Label>Total Shares</Label>
            <div className="font-mono text-sm text-muted-foreground">{totalSupply}</div>
          </div>
          <div className="col-span-2">
            <Label>Your Staked (assets)</Label>
            <div className="font-mono text-sm text-muted-foreground">{stakedAssets}</div>
          </div>
        </div>

        <div className="mt-6 space-y-2">
          <Label>Amount</Label>
          <GlassInput
            placeholder="0.0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            suffix={isLoading && <LoadingSpinner size="sm" />}
          />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <GlassButton variant="primary" onClick={handleDeposit} disabled={isLoading || !amount}>
            {isLoading ? 'Depositing...' : 'Stake'}
          </GlassButton>
          <GlassButton variant="secondary" onClick={handleRedeem} disabled={isLoading || !amount}>
            {isLoading ? 'Redeeming...' : 'Unstake'}
          </GlassButton>
        </div>
      </GlassCard>
    </div>
  );
}
