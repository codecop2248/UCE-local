import React, { useEffect, useMemo, useState } from 'react';
import { Wallet, ArrowDownToLine, ArrowUpFromLine, Activity } from 'lucide-react';
import { GlassCard } from '@/components/common/GlassCard';
import { GlassButton } from '@/components/common/GlassButton';
import { GlassInput } from '@/components/common/GlassInput';
import { useWallet } from '@/state/WalletContext';
import { config, getConfiguredUnderlyingDecimals } from '@/config/config';
import { ethers } from 'ethers';
import { getERC20Contract, getERC4626Contract, getBeefyVaultContract, approveIfNeeded, parseAmount, formatAmount, parseError, getExplorerTxUrl } from '@/lib/ethers';
import { toast } from '@/components/ui/sonner';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';

type PpsPoint = { time: string; pps: number };

export default function Pocketeer() {
  const { isConnected, account, signer, provider } = useWallet();
  const vaultList = (config.beefy?.vaults && config.beefy?.vaults!.length > 0)
    ? config.beefy!.vaults!
    : [config.beefy?.vaultAddress || ethers.ZeroAddress];
  const [selectedVault, setSelectedVault] = useState<string>(vaultList[0] || ethers.ZeroAddress);
  const [assetAddress, setAssetAddress] = useState<string>('');
  const [assetDecimals, setAssetDecimals] = useState<number>(18);
  const [shareDecimals, setShareDecimals] = useState<number>(18);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState<'none' | 'deposit' | 'withdraw'>('none');
  const [balanceShares, setBalanceShares] = useState<bigint>(0n);
  const [pps, setPps] = useState<number>(1);
  const [series, setSeries] = useState<PpsPoint[]>([]);

  const readProvider = useMemo(() => provider || new ethers.JsonRpcProvider(config.rpcUrl), [provider]);

  // Discover underlying asset and decimals
  useEffect(() => {
    (async () => {
      if (!selectedVault || selectedVault === ethers.ZeroAddress) return;
      const vault = getERC4626Contract(selectedVault, readProvider);
      const asset = await vault.asset();
      setAssetAddress(asset);
      // Prefer configured decimals if we recognize the asset
      const configured = getConfiguredUnderlyingDecimals(asset);
      if (configured !== null) {
        setAssetDecimals(configured);
      } else {
        const erc20 = getERC20Contract(asset, readProvider);
        try {
          const d: number = await erc20.decimals();
          setAssetDecimals(Number(d));
        } catch {
          setAssetDecimals(18);
        }
      }
      try {
        const mooDecimals: number = await getERC20Contract(selectedVault, readProvider).decimals();
        setShareDecimals(Number(mooDecimals));
      } catch {
        setShareDecimals(18);
      }
    })();
  }, [selectedVault, readProvider]);

  // Load balance and PPS
  const loadBalances = async () => {
    if (!selectedVault) return;
    const vault = getERC4626Contract(selectedVault, readProvider);
    const totalAssets: bigint = await vault.totalAssets();
    const totalSupply: bigint = await vault.totalSupply();
    const ppsNow = totalSupply === 0n
      ? 1
      : Number(ethers.formatUnits(totalAssets, assetDecimals)) / Number(ethers.formatUnits(totalSupply, shareDecimals));
    setPps(ppsNow);
    if (account) {
      const erc20Vault = getERC20Contract(selectedVault, readProvider);
      const bal: bigint = await erc20Vault.balanceOf(account);
      setBalanceShares(bal);
    }
  };

  useEffect(() => {
    loadBalances();
    const id = setInterval(loadBalances, 30 * 60 * 1000); // every 30 minutes
    return () => clearInterval(id);
  }, [selectedVault, account, readProvider, assetDecimals]);

  // Build series (keep last 48 points ~ 24h)
  useEffect(() => {
    setSeries((prev) => {
      const next: PpsPoint[] = [...prev, { time: new Date().toLocaleTimeString(), pps: Number(pps.toFixed(6)) }];
      return next.slice(-48);
    });
  }, [pps]);

  const balanceSharesReadable = useMemo(() => {
    try {
      return Number(ethers.formatUnits(balanceShares, shareDecimals)).toLocaleString(undefined, { maximumFractionDigits: 6 });
    } catch {
      return formatAmount(balanceShares, shareDecimals);
    }
  }, [balanceShares, shareDecimals]);

  const handleDeposit = async () => {
    if (!isConnected || !signer || !account || !amount) return;
    setBusy('deposit');
    try {
      const assets = parseAmount(amount, assetDecimals);
      const erc20 = getERC20Contract(assetAddress, signer);
      const approveId = toast.loading('Approving underlying...');
      await approveIfNeeded(assetAddress, account, selectedVault, assets, signer);
      toast.success('Approval confirmed', { id: approveId });
      const vault = getERC4626Contract(selectedVault, signer);
      const pendingId = toast.loading('Depositing to vault...');
      const tx = await vault.deposit(assets, account);
      await tx.wait();
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Deposit confirmed · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Deposit confirmed', { id: pendingId });
      setAmount('');
      await loadBalances();
    } catch (e) {
      toast.error(parseError(e));
    } finally {
      setBusy('none');
    }
  };

  const handleWithdraw = async () => {
    if (!isConnected || !signer || !account || !amount) return;
    setBusy('withdraw');
    try {
      const shares = parseAmount(amount, shareDecimals);
      const vault = getERC4626Contract(selectedVault, signer);
      const pendingId = toast.loading('Withdrawing from vault...');
      const tx = await vault.redeem(shares, account, account);
      await tx.wait();
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Withdraw confirmed · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Withdraw confirmed', { id: pendingId });
      setAmount('');
      await loadBalances();
    } catch (e) {
      toast.error(parseError(e));
    } finally {
      setBusy('none');
    }
  };

  const ppsConfig = {
    pps: {
      label: 'mooToken -> underlying',
      color: 'hsl(var(--primary))'
    }
  } as const;

  // Discover want() per vault to show a list
  const [vaultMeta, setVaultMeta] = useState<Record<string, { want: string; name: string; symbol: string }> >({});
  useEffect(() => {
    (async () => {
      const entries = await Promise.all(vaultList.map(async (v) => {
        try {
          const beefy = getBeefyVaultContract(v, readProvider);
          const [want, name, symbol] = await Promise.all([
            beefy.want(),
            beefy.name(),
            beefy.symbol(),
          ]);
          return [v, { want, name, symbol }] as const;
        } catch {
          return [v, { want: '-', name: 'Vault', symbol: 'MOO' }] as const;
        }
      }));
      const meta: Record<string, { want: string; name: string; symbol: string }> = {};
      entries.forEach(([addr, m]) => { meta[addr] = m; });
      setVaultMeta(meta);
    })();
  }, [readProvider]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <GlassCard className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">Pocketeer</h1>
            <p className="text-muted-foreground">Connect your pocket and interact with the Beefy vault.</p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Wallet className="h-4 w-4" />
            {account ? account.slice(0, 6) + '...' + account.slice(-4) : 'Not connected'}
          </div>
        </div>
        {(!selectedVault || selectedVault === ethers.ZeroAddress) && (
          <div className="mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">Set a valid Beefy vault in config.</div>
        )}

        {vaultList.length > 0 && (
          <div className="mt-4 grid gap-3">
            <div className="text-sm text-muted-foreground">Vaults ({vaultList.length})</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {vaultList.map((v) => (
                <button
                  key={v}
                  onClick={() => setSelectedVault(v)}
                  className={`glass rounded-lg p-3 text-left border ${selectedVault===v? 'border-primary/40' : 'border-glass-border/30'} hover:border-primary/40 transition-smooth`}
                >
                  <div className="text-sm font-medium">{vaultMeta[v]?.name || 'Vault' } <span className="text-muted-foreground">({vaultMeta[v]?.symbol || 'MOO'})</span></div>
                  <div className="text-xs text-muted-foreground break-all">{v}</div>
                  <div className="text-xs mt-1">want: <span className="font-mono">{vaultMeta[v]?.want || '-'}</span></div>
                </button>
              ))}
            </div>
          </div>
        )}
      </GlassCard>

      <GlassCard className="p-6" variant="elevated">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="text-sm text-muted-foreground">Underlying</div>
            <div className="glass rounded-lg p-3 font-mono text-sm border border-glass-border/30 overflow-hidden text-ellipsis whitespace-nowrap">
              {assetAddress || '—'}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-sm text-muted-foreground">Your mooShares</div>
            <div className="glass rounded-lg p-3 font-mono text-sm border border-glass-border/30 overflow-hidden text-ellipsis whitespace-nowrap">
              {balanceSharesReadable}
            </div>
          </div>
          <div className="space-y-2">
            <div className="text-sm text-muted-foreground">1 moo ≈ underlying</div>
            <div className="glass rounded-lg p-3 font-mono text-sm border border-glass-border/30 overflow-hidden text-ellipsis whitespace-nowrap">
              {pps.toFixed(6)}
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <GlassInput label="Amount" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <GlassButton variant="primary" className="w-full" onClick={handleDeposit} disabled={!amount || busy!=='none'}>
            <ArrowDownToLine className="h-4 w-4 mr-2" /> Deposit for yield
          </GlassButton>
          <GlassButton variant="secondary" className="w-full" onClick={handleWithdraw} disabled={!amount || busy!=='none'}>
            <ArrowUpFromLine className="h-4 w-4 mr-2" /> Withdraw funds
          </GlassButton>
        </div>
      </GlassCard>

      <GlassCard className="p-6" variant="elevated">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Activity className="h-4 w-4"/> Metrics</h2>
        <ChartContainer className="h-64 w-full" config={ppsConfig}>
          <AreaChart data={series} margin={{ left: 12, right: 12 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="time" tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tickLine={false} axisLine={false} width={60} domain={["auto", "auto"]} />
            <Area dataKey="pps" type="monotone" stroke="var(--color-pps)" fill="var(--color-pps)" fillOpacity={0.2} />
            <ChartTooltip content={<ChartTooltipContent />} />
          </AreaChart>
        </ChartContainer>
      </GlassCard>
    </div>
  );
}


