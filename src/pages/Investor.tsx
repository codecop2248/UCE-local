import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { ArrowDownUp, Settings, TrendingUp } from 'lucide-react';
import { useWallet } from '@/state/WalletContext';
import { useFamilyContext } from '@/components/layout/FamilySwitcher';
import { GlassCard } from '@/components/common/GlassCard';
import { GlassButton } from '@/components/common/GlassButton';
import { GlassInput } from '@/components/common/GlassInput';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { config, getFamilyAssets, isValidSwapPair } from '@/config/config';
import { formatAmount, parseAmount, getUCEContract, getTokenDecimals, getOxAssetAddress, approveIfNeeded, getAllowance } from '@/lib/ethers';
import { ethers } from 'ethers';
import { toast } from '@/components/ui/sonner';
import { TokenSelect } from '@/components/common/TokenSelect';

interface SwapFormData {
  tokenInAddress: string;
  tokenOutAddress: string;
  amountIn: string;
  amountOut: string;
  referralCode: string;
}

export default function Investor() {
  const { isConnected, account, signer } = useWallet();
  const { selectedFamily } = useFamilyContext();
  const [activeTab, setActiveTab] = useState<'exactIn' | 'exactOut'>('exactIn');
  const [isLoading, setIsLoading] = useState(false);
  const [quote, setQuote] = useState<string>('');
  const [oxAddress, setOxAddress] = useState<string>('');
  const [decimalsIn, setDecimalsIn] = useState<number>(18);
  const [decimalsOut, setDecimalsOut] = useState<number>(18);
  const [needsApproval, setNeedsApproval] = useState<boolean>(false);
  const [skipProbeOnce, setSkipProbeOnce] = useState<boolean>(false);

  // Dedicated read-only provider for previews/reads
  const readProvider = useMemo(() => new ethers.JsonRpcProvider(config.rpcUrl), []);
  
  const [formData, setFormData] = useState<SwapFormData>({
    tokenInAddress: '',
    tokenOutAddress: '',
    amountIn: '',
    amountOut: '',
    referralCode: '',
  });

  // Fetch dynamic ox asset for the family using read provider
  useEffect(() => {
    let mounted = true;
    (async () => {
      console.log('[INVESTOR] Resolving ox asset for family', selectedFamily);
      const ox = await getOxAssetAddress(selectedFamily, readProvider as any);
      console.log('[INVESTOR] oxAddress resolved:', ox);
      if (mounted) setOxAddress(ox);
    })();
    return () => { mounted = false; };
  }, [selectedFamily, readProvider]);

  const familyAssets = useMemo(() => getFamilyAssets(selectedFamily, oxAddress), [selectedFamily, oxAddress]);

  // Auto-select sensible defaults when family or ox address changes
  useEffect(() => {
    const familyConfig = config.families[selectedFamily];
    setFormData(prev => {
      let tokenInAddress = prev.tokenInAddress;
      let tokenOutAddress = prev.tokenOutAddress;
      const firstUnderlying = familyConfig.underlying[0]?.address || '';
      const hasOx = !!oxAddress && oxAddress !== '0x0000000000000000000000000000000000000000';

      if (!tokenInAddress && hasOx) {
        tokenInAddress = firstUnderlying;
      }
      if (!tokenOutAddress && hasOx && tokenInAddress) {
        const isInUnderlying = familyConfig.underlying.some(a => a.address.toLowerCase() === tokenInAddress.toLowerCase());
        tokenOutAddress = isInUnderlying ? oxAddress : firstUnderlying;
      }
      if (tokenInAddress === prev.tokenInAddress && tokenOutAddress === prev.tokenOutAddress) return prev;
      console.log('[INVESTOR] Defaults set', { tokenInAddress, tokenOutAddress });
      return { ...prev, tokenInAddress, tokenOutAddress };
    });
  }, [selectedFamily, oxAddress]);

  const isValidPair = useMemo(() => {
    if (!formData.tokenInAddress || !formData.tokenOutAddress) return false;
    const valid = isValidSwapPair(selectedFamily, formData.tokenInAddress, formData.tokenOutAddress, oxAddress);
    return valid;
  }, [selectedFamily, formData.tokenInAddress, formData.tokenOutAddress, oxAddress]);

  useEffect(() => {
    console.log('[INVESTOR] Pair change', {
      tokenIn: formData.tokenInAddress,
      tokenOut: formData.tokenOutAddress,
      oxAddress,
      isValidPair
    });
  }, [formData.tokenInAddress, formData.tokenOutAddress, oxAddress, isValidPair]);

  // Keep decimals in sync with selected tokens via read provider
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!formData.tokenInAddress && !formData.tokenOutAddress) return;
      const dIn = formData.tokenInAddress ? await getTokenDecimals(formData.tokenInAddress, readProvider) : 18;
      const dOut = formData.tokenOutAddress ? await getTokenDecimals(formData.tokenOutAddress, readProvider) : 18;
      console.log('[INVESTOR] Decimals resolved', { dIn, dOut });
      if (mounted) {
        setDecimalsIn(dIn);
        setDecimalsOut(dOut);
      }
    })();
    return () => { mounted = false; };
  }, [formData.tokenInAddress, formData.tokenOutAddress, readProvider]);

  const handleTokenSelect = useCallback((field: 'tokenIn' | 'tokenOut', address: string) => {
    console.log('[INVESTOR] Token select', field, address);
    setFormData(prev => {
      const updates: Partial<SwapFormData> = {};
      if (field === 'tokenIn') {
        updates.tokenInAddress = address;
        if (!prev.tokenOutAddress) {
          const familyConfig = config.families[selectedFamily];
          const isSelectingUnderlying = familyConfig.underlying.some(a => a.address.toLowerCase() === address.toLowerCase());
          updates.tokenOutAddress = isSelectingUnderlying ? (oxAddress || familyConfig.oxAsset) : familyConfig.underlying[0]?.address || '';
        }
      } else {
        updates.tokenOutAddress = address;
        if (!prev.tokenInAddress) {
          const familyConfig = config.families[selectedFamily];
          const isSelectingOx = (oxAddress || familyConfig.oxAsset).toLowerCase() === address.toLowerCase();
          updates.tokenInAddress = isSelectingOx ? familyConfig.underlying[0]?.address || '' : (oxAddress || familyConfig.oxAsset);
        }
      }
      const next = { ...prev, ...updates } as SwapFormData;
      console.log('[INVESTOR] Token selection result', next);
      return next;
    });
  }, [selectedFamily, oxAddress]);

  const swapTokens = useCallback(() => {
    setFormData(prev => {
      const next = {
        ...prev,
        tokenInAddress: prev.tokenOutAddress,
        tokenOutAddress: prev.tokenInAddress,
        amountIn: prev.amountOut,
        amountOut: prev.amountIn,
      } as SwapFormData;
      console.log('[INVESTOR] Swap tokens clicked', next);
      return next;
    });
  }, []);

  const handleAmountChange = useCallback((value: string, field: 'amountIn' | 'amountOut') => {
    console.log('[INVESTOR] Amount change', field, value);
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  // Live quote using read provider
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setQuote('');
        console.log('[INVESTOR] Quote attempt', {
          activeTab,
          tokenIn: formData.tokenInAddress,
          tokenOut: formData.tokenOutAddress,
          amountIn: formData.amountIn,
          amountOut: formData.amountOut,
          isValidPair,
        });
        if (!isValidPair) return;
        const uce = getUCEContract(selectedFamily, readProvider);
        if (activeTab === 'exactIn') {
          if (!formData.amountIn) return;
          const amtIn = parseAmount(formData.amountIn, decimalsIn);
          if (amtIn <= 0n) return;
          const quoted: bigint = await uce.previewSwapExactIn(formData.tokenInAddress, formData.tokenOutAddress, amtIn);
          const q = formatAmount(quoted, decimalsOut);
          console.log('[INVESTOR] Quote result (out)', q);
          if (mounted) setQuote(q);
        } else {
          if (!formData.amountOut) return;
          const amtOut = parseAmount(formData.amountOut, decimalsOut);
          if (amtOut <= 0n) return;
          const requiredIn: bigint = await uce.previewSwapExactOut(formData.tokenInAddress, formData.tokenOutAddress, amtOut);
          const q = formatAmount(requiredIn, decimalsIn);
          console.log('[INVESTOR] Quote result (in)', q);
          if (mounted) setQuote(q);
        }
      } catch (e) {
        console.error('[INVESTOR] Quote error', e);
      }
    })();
    return () => { mounted = false; };
  }, [activeTab, formData.amountIn, formData.amountOut, formData.tokenInAddress, formData.tokenOutAddress, isValidPair, selectedFamily, decimalsIn, decimalsOut, readProvider]);

  const handleApprove = useCallback(async () => {
    if (!isConnected || !account || !signer) return;
    try {
      const amt = activeTab === 'exactIn' ? parseAmount(formData.amountIn || '0', decimalsIn) : parseAmount(quote || '0', decimalsIn);
      if (amt <= 0n) return;
      console.log('[INVESTOR] Approve click', { token: formData.tokenInAddress, spender: config.families[selectedFamily].uce, amt: amt.toString() });
      const id = toast.loading('Approving token...');
      await approveIfNeeded(formData.tokenInAddress, account, config.families[selectedFamily].uce, amt, signer);
      toast.success('Approval confirmed', { id });
      // Optimistically flip to Swap and skip one probe to avoid RPC rate-limit
      setNeedsApproval(false);
      setSkipProbeOnce(true);
    } catch (e: any) {
      toast.error(`Approval failed: ${e?.message || 'Unknown error'}`);
      console.error('[INVESTOR] Approve failed', e);
    }
  }, [isConnected, account, signer, selectedFamily, formData.tokenInAddress, activeTab, formData.amountIn, quote, decimalsIn]);

  const handleSwap = useCallback(async () => {
    console.log('[INVESTOR] Swap click', {
      isConnected,
      account,
      signerReady: !!signer,
      tokenIn: formData.tokenInAddress,
      tokenOut: formData.tokenOutAddress,
      activeTab,
      amountIn: formData.amountIn,
      amountOut: formData.amountOut,
      isValidPair,
    });
    if (!isConnected || !account || !signer) return;
    if (!isValidPair) return;

    setIsLoading(true);
    const pendingId = toast.loading('Transaction pending...');
    try {
      const uceWrite = getUCEContract(selectedFamily, signer);
      const uceRead = getUCEContract(selectedFamily, readProvider);
      const referral = BigInt(Number(formData.referralCode || '0'));

      let txHash = '';

      if (activeTab === 'exactIn') {
        const amtIn = parseAmount(formData.amountIn, decimalsIn);
        let quotedOut: bigint;
        try {
          quotedOut = await uceRead.previewSwapExactIn(formData.tokenInAddress, formData.tokenOutAddress, amtIn);
          console.log('[INVESTOR] previewSwapExactIn via readProvider', quotedOut.toString());
        } catch (e) {
          const scale = BigInt(10) ** BigInt(decimalsOut - decimalsIn >= 0 ? decimalsOut - decimalsIn : 0);
          quotedOut = decimalsOut >= decimalsIn ? amtIn * scale : amtIn / (BigInt(10) ** BigInt(decimalsIn - decimalsOut));
          console.warn('[INVESTOR] preview fallback used (exactIn)', quotedOut.toString());
        }
        const inputIsUnderlying = config.families[selectedFamily].underlying.some(a => a.address.toLowerCase() === formData.tokenInAddress.toLowerCase());
        if (inputIsUnderlying) {
          console.log('[INVESTOR] Approving if needed', { token: formData.tokenInAddress, spender: config.families[selectedFamily].uce, amtIn: amtIn.toString() });
          await approveIfNeeded(formData.tokenInAddress, account, config.families[selectedFamily].uce, amtIn, signer);
        }
        console.log('[INVESTOR] Sending swapExactIn');
        const tx = await uceWrite.swapExactIn(formData.tokenInAddress, formData.tokenOutAddress, amtIn, account, referral);
        txHash = tx.hash;
        console.log('[INVESTOR] Tx sent', txHash);
        await tx.wait();
        console.log('[INVESTOR] Tx confirmed');
      } else {
        const amtOut = parseAmount(formData.amountOut, decimalsOut);
        let requiredIn: bigint;
        try {
          requiredIn = await uceRead.previewSwapExactOut(formData.tokenInAddress, formData.tokenOutAddress, amtOut);
          console.log('[INVESTOR] previewSwapExactOut via readProvider', requiredIn.toString());
        } catch (e) {
          const scale = BigInt(10) ** BigInt(decimalsIn - decimalsOut >= 0 ? decimalsIn - decimalsOut : 0);
          requiredIn = decimalsIn >= decimalsOut ? amtOut * scale : amtOut / (BigInt(10) ** BigInt(decimalsOut - decimalsIn));
          console.warn('[INVESTOR] preview fallback used (exactOut)', requiredIn.toString());
        }
        const maxIn = requiredIn; // 1:1 model; no slippage padding
        const inputIsUnderlying = config.families[selectedFamily].underlying.some(a => a.address.toLowerCase() === formData.tokenInAddress.toLowerCase());
        if (inputIsUnderlying) {
          console.log('[INVESTOR] Approving if needed', { token: formData.tokenInAddress, spender: config.families[selectedFamily].uce, maxIn: maxIn.toString() });
          await approveIfNeeded(formData.tokenInAddress, account, config.families[selectedFamily].uce, maxIn, signer);
        }
        console.log('[INVESTOR] Sending swapExactOut', { maxIn: maxIn.toString() });
        const tx = await uceWrite.swapExactOut(formData.tokenInAddress, formData.tokenOutAddress, amtOut, maxIn, account, referral);
        txHash = tx.hash;
        console.log('[INVESTOR] Tx sent', txHash);
        await tx.wait();
        console.log('[INVESTOR] Tx confirmed');
      }

      // Success toast with explorer link
      const link = `https://sepolia.basescan.org/tx/${txHash}`;
      toast.success(
        (
          <span>
            Swap confirmed · <a href={link} target="_blank" rel="noreferrer" className="underline">View on BaseScan</a>
          </span>
        ),
        { id: pendingId }
      );

      setFormData(prev => ({ ...prev, amountIn: '', amountOut: '' }));
      setQuote('');
    } catch (error: any) {
      const msg = error?.message?.slice(0, 200) || 'Unknown error';
      toast.error(`Transaction failed: ${msg}`, { id: pendingId });
      console.error('[INVESTOR] Swap failed', error);
    } finally {
      setIsLoading(false);
    }
  }, [isConnected, account, signer, isValidPair, selectedFamily, activeTab, formData, decimalsIn, decimalsOut, readProvider]);

  // Determine if approval is required for current input amount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!isConnected || !account || !signer) return;
        if (!isValidPair) return;
        const inputIsUnderlying = config.families[selectedFamily].underlying.some(a => a.address.toLowerCase() === formData.tokenInAddress.toLowerCase());
        if (!inputIsUnderlying) { setNeedsApproval(false); return; }
        const amt = activeTab === 'exactIn' ? parseAmount(formData.amountIn || '0', decimalsIn) : parseAmount(quote || '0', decimalsIn);
        if (amt <= 0n) { setNeedsApproval(false); return; }
        if (skipProbeOnce) { if (mounted) { setNeedsApproval(false); setSkipProbeOnce(false); } return; }
        const allowance = await getAllowance(formData.tokenInAddress, account, config.families[selectedFamily].uce, signer);
        console.log('[INVESTOR] allowance check', allowance?.toString(), 'needed', amt.toString());
        if (!mounted) return;
        setNeedsApproval(!(allowance !== null && allowance >= amt));
      } catch (e) {
        console.warn('[INVESTOR] allowance probe failed, defaulting to require approval once', e);
        if (mounted) setNeedsApproval(true);
      }
    })();
    return () => { mounted = false; };
  }, [isConnected, account, signer, isValidPair, selectedFamily, formData.tokenInAddress, activeTab, formData.amountIn, quote, decimalsIn, skipProbeOnce]);

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto">
        <GlassCard className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4 bg-gradient-primary bg-clip-text text-transparent">
            Connect Your Wallet
          </h2>
          <p className="text-muted-foreground mb-6">
            Connect your wallet to start swapping assets with Orbit UCE.
          </p>
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
            <TrendingUp className="h-8 w-8 text-primary" />
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-6">
      {/* Family Info */}
      <GlassCard className="p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Swap {selectedFamily} Assets</h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            Live Quotes
          </div>
        </div>
      </GlassCard>

      {/* Swap Interface */}
      <GlassCard className="p-6" variant="elevated">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'exactIn' | 'exactOut')}>
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="exactIn">Exact In</TabsTrigger>
            <TabsTrigger value="exactOut">Exact Out</TabsTrigger>
          </TabsList>

          <TabsContent value="exactIn" className="space-y-4">
            {/* From Token */}
            <div className="space-y-2">
              <Label>From</Label>
              <div className="flex gap-2">
                <TokenSelect
                  assets={familyAssets}
                  value={formData.tokenInAddress}
                  onChange={(addr) => handleTokenSelect('tokenIn', addr)}
                  placeholder="Select token"
                />
              </div>
              <GlassInput
                placeholder="0.0"
                value={formData.amountIn}
                onChange={(e) => handleAmountChange(e.target.value, 'amountIn')}
              />
            </div>

            {/* Swap Button */}
            <div className="flex justify-center">
              <GlassButton
                variant="ghost"
                onClick={swapTokens}
                className="rounded-full w-10 h-10 p-0"
              >
                <ArrowDownUp className="h-4 w-4" />
              </GlassButton>
            </div>

            {/* To Token */}
            <div className="space-y-2">
              <Label>To</Label>
              <div className="flex gap-2">
                <TokenSelect
                  assets={familyAssets}
                  value={formData.tokenOutAddress}
                  onChange={(addr) => handleTokenSelect('tokenOut', addr)}
                  placeholder="Select token"
                />
              </div>
              <GlassInput
                placeholder="0.0"
                value={quote || formData.amountOut}
                readOnly
                suffix={isLoading && <LoadingSpinner size="sm" />}
              />
            </div>
          </TabsContent>

          <TabsContent value="exactOut" className="space-y-4">
            <div className="space-y-2">
              <Label>To</Label>
              <div className="flex gap-2">
                <TokenSelect
                  assets={familyAssets}
                  value={formData.tokenOutAddress}
                  onChange={(addr) => handleTokenSelect('tokenOut', addr)}
                  placeholder="Select token"
                />
              </div>
              <GlassInput
                placeholder="0.0"
                value={formData.amountOut}
                onChange={(e) => handleAmountChange(e.target.value, 'amountOut')}
              />
            </div>

            <div className="flex justify-center">
              <GlassButton
                variant="ghost"
                onClick={swapTokens}
                className="rounded-full w-10 h-10 p-0"
              >
                <ArrowDownUp className="h-4 w-4" />
              </GlassButton>
            </div>

            <div className="space-y-2">
              <Label>From</Label>
              <div className="flex gap-2">
                <TokenSelect
                  assets={familyAssets}
                  value={formData.tokenInAddress}
                  onChange={(addr) => handleTokenSelect('tokenIn', addr)}
                  placeholder="Select token"
                />
              </div>
              <GlassInput
                placeholder="0.0"
                value={quote || formData.amountIn}
                readOnly
                suffix={isLoading && <LoadingSpinner size="sm" />}
              />
            </div>
          </TabsContent>
        </Tabs>

        {/* Settings */}
        <div className="mt-6 space-y-4">
          <GlassInput
            label="Referral Code (Optional)"
            placeholder="Enter referral code"
            value={formData.referralCode}
            onChange={(e) => setFormData(prev => ({ ...prev, referralCode: e.target.value }))}
          />
        </div>

        {/* Validation Messages */}
        {!isValidPair && formData.tokenInAddress && formData.tokenOutAddress && (
          <div className="mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
            Invalid pair. Allowed: underlying ↔ 0x{selectedFamily}, and s0x{selectedFamily} → 0x{selectedFamily}.
          </div>
        )}

        {/* Action Button(s) */}
        {needsApproval ? (
          <GlassButton
            variant="secondary"
            className="w-full mt-6"
            onClick={handleApprove}
            disabled={!isValidPair || isLoading || (activeTab === 'exactIn' ? !formData.amountIn : !formData.amountOut)}
          >
            {isLoading && <LoadingSpinner size="sm" />}
            {isLoading ? 'Approving...' : 'Approve'}
          </GlassButton>
        ) : (
          <GlassButton
            variant="primary"
            className="w-full mt-6"
            onClick={handleSwap}
            disabled={!isValidPair || isLoading || (activeTab === 'exactIn' ? !formData.amountIn : !formData.amountOut)}
            glow={isValidPair && !isLoading}
          >
            {isLoading && <LoadingSpinner size="sm" />}
            {isLoading ? 'Swapping...' : 'Swap'}
          </GlassButton>
        )}
      </GlassCard>
    </div>
  );
}