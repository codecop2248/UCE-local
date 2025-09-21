import React, { useState, useEffect } from 'react';
import { Shield, Users, Settings, AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useWallet } from '@/state/WalletContext';
import { useFamilyContext } from '@/components/layout/FamilySwitcher';
import { GlassCard } from '@/components/common/GlassCard';
import { GlassButton } from '@/components/common/GlassButton';
import { GlassInput } from '@/components/common/GlassInput';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { config } from '@/config/config';
import { getUCEContract, parseError, getExplorerTxUrl } from '@/lib/ethers';
import { toast } from '@/components/ui/sonner';

interface AllocatorData {
  address: string;
  balance: string;
  debt: string;
  ceiling: string;
  dailyCap: string;
  mintedToday: string;
}

interface AssetData {
  address: string;
  pocket: string;
  paused: boolean;
  vaultShares: string;
  reserved: string;
}

export default function Admin() {
  const { isConnected, account, provider, signer } = useWallet();
  const { selectedFamily } = useFamilyContext();
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [allocators, setAllocators] = useState<AllocatorData[]>([]);
  const [assets, setAssets] = useState<AssetData[]>([]);
  const [newAllocator, setNewAllocator] = useState('');
  const [creditAddress, setCreditAddress] = useState('');
  const [creditCeiling, setCreditCeiling] = useState('');
  const [creditDaily, setCreditDaily] = useState('');
  const [mintAllocAddress, setMintAllocAddress] = useState('');
  const [mintAllocAmount, setMintAllocAmount] = useState('');
  const [mintAmount, setMintAmount] = useState('');
  const [depositAsset, setDepositAsset] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [emAsset, setEmAsset] = useState('');
  const [emAmount, setEmAmount] = useState('');
  const [busy, setBusy] = useState<string>('');

  // Check if connected user is owner
  useEffect(() => {
    const checkOwner = async () => {
      if (!isConnected || !account || !provider) {
        setIsOwner(false);
        setIsLoading(false);
        return;
      }
      try {
        const uce = getUCEContract(selectedFamily, provider);
        const owner = await uce.owner();
        setIsOwner(owner.toLowerCase() === account.toLowerCase());
      } catch (error) {
        console.error('Failed to check owner:', error);
        setIsOwner(false);
      } finally {
        setIsLoading(false);
      }
    };
    checkOwner();
  }, [isConnected, account, selectedFamily, provider]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <GlassCard className="p-8 text-center">
          <LoadingSpinner className="mx-auto mb-4" />
          <p className="text-muted-foreground">Checking permissions...</p>
        </GlassCard>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto">
        <GlassCard className="p-8 text-center">
          <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-4">Admin Access Required</h2>
          <p className="text-muted-foreground">Connect your wallet to access admin controls.</p>
        </GlassCard>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="max-w-md mx-auto">
        <GlassCard className="p-8 text-center">
          <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive" />
          <h2 className="text-2xl font-bold mb-4">Access Denied</h2>
          <p className="text-muted-foreground mb-4">You don't have owner permissions for this contract.</p>
          <p className="text-sm text-muted-foreground font-mono">Current: {account}</p>
        </GlassCard>
      </div>
    );
  }

  const withBusy = async (key: string, fn: () => Promise<void>) => {
    if (!signer) return;
    try {
      setBusy(key);
      await fn();
    } catch (e: any) {
      console.error(parseError(e));
    } finally {
      setBusy('');
    }
  };

  const handleAddAllocator = () => withBusy('addAlloc', async () => {
    const uce = getUCEContract(selectedFamily, signer!);
    const id = toast.loading('Adding allocator...');
    try {
      const tx = await uce.setAllocator(newAllocator, true);
      await tx.wait();
      setNewAllocator('');
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Allocator added · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Allocator added', { id });
    } catch (e) {
      toast.error(parseError(e), { id });
      throw e;
    }
  });

  const handleSetLine = () => withBusy('setLine', async () => {
    const uce = getUCEContract(selectedFamily, signer!);
    const ceiling = BigInt(creditCeiling);
    const daily = BigInt(creditDaily);
    const id = toast.loading('Updating credit line...');
    try {
      const tx = await uce.setAllocatorLine(creditAddress, ceiling, daily);
      await tx.wait();
      setCreditAddress(''); setCreditCeiling(''); setCreditDaily('');
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Credit line updated · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Credit line updated', { id });
    } catch (e) {
      toast.error(parseError(e), { id });
      throw e;
    }
  });

  const handleMintInventory = () => withBusy('mintInv', async () => {
    const uce = getUCEContract(selectedFamily, signer!);
    const id = toast.loading('Minting inventory...');
    try {
      const tx = await uce.ownerMintInventory(BigInt(mintAmount));
      await tx.wait();
      setMintAmount('');
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Inventory minted · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Inventory minted', { id });
    } catch (e) {
      toast.error(parseError(e), { id });
      throw e;
    }
  });

  const handleMintAllocatorCredit = () => withBusy('mintAllocCredit', async () => {
    const uce = getUCEContract(selectedFamily, signer!);
    const id = toast.loading('Minting allocator credit...');
    try {
      const tx = await uce.allocatorCreditMint(mintAllocAddress, BigInt(mintAllocAmount));
      await tx.wait();
      setMintAllocAddress(''); setMintAllocAmount('');
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Allocator credit minted · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Allocator credit minted', { id });
    } catch (e) {
      toast.error(parseError(e), { id });
      throw e;
    }
  });

  const handleDeposit = () => withBusy('deposit', async () => {
    const uce = getUCEContract(selectedFamily, signer!);
    const id = toast.loading('Depositing to pocket...');
    try {
      const tx = await uce.deposit(depositAsset, account!, BigInt(depositAmount));
      await tx.wait();
      setDepositAsset(''); setDepositAmount('');
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Deposit confirmed · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Deposit confirmed', { id });
    } catch (e) {
      toast.error(parseError(e), { id });
      throw e;
    }
  });

  const handleEmergencyWithdraw = () => withBusy('emWithdraw', async () => {
    const uce = getUCEContract(selectedFamily, signer!);
    const id = toast.loading('Emergency withdrawing...');
    try {
      const tx = await uce.emergencyWithdraw(emAsset, BigInt(emAmount));
      await tx.wait();
      setEmAsset(''); setEmAmount('');
      const link = getExplorerTxUrl(tx.hash);
      toast.success(link ? (<span>Emergency withdraw confirmed · <a className="underline" href={link} target="_blank" rel="noreferrer">View</a></span>) : 'Emergency withdraw confirmed', { id });
    } catch (e) {
      toast.error(parseError(e), { id });
      throw e;
    }
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <GlassCard className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">Admin Dashboard</h1>
            <p className="text-muted-foreground">Managing {selectedFamily} family contracts</p>
          </div>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium">Owner Access</span>
          </div>
        </div>
      </GlassCard>

      <Tabs defaultValue="allocators" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="allocators">Allocators</TabsTrigger>
          <TabsTrigger value="assets">Assets</TabsTrigger>
          <TabsTrigger value="config">Config</TabsTrigger>
          <TabsTrigger value="operations">Operations</TabsTrigger>
        </TabsList>

        <TabsContent value="allocators" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <GlassCard className="p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Plus className="h-5 w-5" />
                Add Allocator
              </h3>
              <div className="space-y-4">
                <GlassInput label="Allocator Address" placeholder="0x..." value={newAllocator} onChange={(e) => setNewAllocator(e.target.value)} />
                <GlassButton variant="primary" className="w-full" onClick={handleAddAllocator} disabled={!newAllocator || busy==='addAlloc'}>
                  {busy==='addAlloc' ? 'Adding...' : 'Add Allocator'}
                </GlassButton>
              </div>
            </GlassCard>

            <GlassCard className="p-6">
              <h3 className="text-lg font-semibold mb-4">Set Credit Line</h3>
              <div className="space-y-4">
                <GlassInput label="Address" placeholder="0x..." value={creditAddress} onChange={(e) => setCreditAddress(e.target.value)} />
                <div className="grid grid-cols-2 gap-4">
                  <GlassInput label="Ceiling (wei)" placeholder="1000000000000000000" value={creditCeiling} onChange={(e) => setCreditCeiling(e.target.value)} />
                  <GlassInput label="Daily Cap (wei)" placeholder="1000000000000000000" value={creditDaily} onChange={(e) => setCreditDaily(e.target.value)} />
                </div>
                <GlassButton variant="secondary" className="w-full" onClick={handleSetLine} disabled={!creditAddress || !creditCeiling || !creditDaily || busy==='setLine'}>
                  {busy==='setLine' ? 'Setting...' : 'Set Line'}
                </GlassButton>
              </div>
            </GlassCard>

            <GlassCard className="p-6">
              <h3 className="text-lg font-semibold mb-4">Mint Allocator Credit</h3>
              <div className="space-y-4">
                <GlassInput label="Allocator Address" placeholder="0x..." value={mintAllocAddress} onChange={(e) => setMintAllocAddress(e.target.value)} />
                <GlassInput label="Amount (wei)" placeholder="1000000000000000000" value={mintAllocAmount} onChange={(e) => setMintAllocAmount(e.target.value)} />
                <GlassButton variant="primary" className="w-full" onClick={handleMintAllocatorCredit} disabled={!mintAllocAddress || !mintAllocAmount || busy==='mintAllocCredit'}>
                  {busy==='mintAllocCredit' ? 'Minting...' : 'Mint Credit'}
                </GlassButton>
              </div>
            </GlassCard>
          </div>

          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Users className="h-5 w-5" />
              Current Allocators
            </h3>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Address</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Debt</TableHead>
                    <TableHead>Line (Ceiling/Daily)</TableHead>
                    <TableHead>Today</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">Connect reads or add indexing later</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </GlassCard>
        </TabsContent>

        <TabsContent value="assets" className="space-y-6">
          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold mb-4">0x Asset Config</h3>
            <div className="text-sm text-muted-foreground">Set Ox assets is handled at deployment for family. UI omitted to avoid misconfig.</div>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold mb-4">Asset Status</h3>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset</TableHead>
                    <TableHead>Pocket</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Vault Shares</TableHead>
                    <TableHead>Reserved</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">Wire reads via subgraph or multicall later</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </GlassCard>
        </TabsContent>

        <TabsContent value="config" className="space-y-6">
          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold mb-4">Risk Settings</h3>
            <div className="space-y-2 text-sm text-muted-foreground">Use contract owner functions directly if needed.</div>
          </GlassCard>
        </TabsContent>

        <TabsContent value="operations" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <GlassCard className="p-6">
              <h3 className="text-lg font-semibold mb-4 text-primary">Mint Inventory</h3>
              <div className="space-y-4">
                <GlassInput label="Amount (wei)" placeholder="1000000000000000000" value={mintAmount} onChange={(e) => setMintAmount(e.target.value)} />
                <GlassButton variant="primary" className="w-full" onClick={handleMintInventory} disabled={!mintAmount || busy==='mintInv'}>
                  {busy==='mintInv' ? 'Minting...' : 'Owner Mint'}
                </GlassButton>
              </div>
            </GlassCard>

            <GlassCard className="p-6">
              <h3 className="text-lg font-semibold mb-4">Deposit</h3>
              <div className="space-y-4">
                <GlassInput label="Asset Address" placeholder="0x..." value={depositAsset} onChange={(e) => setDepositAsset(e.target.value)} />
                <GlassInput label="Amount (wei)" placeholder="1000" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} />
                <GlassButton variant="secondary" className="w-full" onClick={handleDeposit} disabled={!depositAsset || !depositAmount || busy==='deposit'}>
                  {busy==='deposit' ? 'Depositing...' : 'Deposit'}
                </GlassButton>
              </div>
            </GlassCard>

            <GlassCard className="p-6">
              <h3 className="text-lg font-semibold mb-4 text-destructive">Emergency Withdraw</h3>
              <div className="space-y-4">
                <GlassInput label="Asset Address" placeholder="0x..." value={emAsset} onChange={(e) => setEmAsset(e.target.value)} />
                <GlassInput label="Amount (wei)" placeholder="1000" value={emAmount} onChange={(e) => setEmAmount(e.target.value)} />
                <GlassButton variant="danger" className="w-full" onClick={handleEmergencyWithdraw} disabled={!emAsset || !emAmount || busy==='emWithdraw'}>
                  {busy==='emWithdraw' ? 'Withdrawing...' : 'Emergency Withdraw'}
                </GlassButton>
              </div>
            </GlassCard>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}