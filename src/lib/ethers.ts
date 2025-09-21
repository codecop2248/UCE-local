import { ethers, type Provider, type Signer } from 'ethers';
import { config, type Family } from '@/config/config';

export interface ProviderState {
  provider: Provider | null;
  signer: Signer | null;
  account: string | null;
  chainId: number | null;
  isConnected: boolean;
}

// Create provider
export function createProvider(): Provider {
  if (typeof window !== 'undefined' && window.ethereum) {
    return new ethers.BrowserProvider(window.ethereum);
  }
  return new ethers.JsonRpcProvider(config.rpcUrl);
}

// Format utilities
export function formatAmount(amount: bigint, decimals: number): string {
  return ethers.formatUnits(amount, decimals);
}

export function parseAmount(amount: string, decimals: number): bigint {
  try {
    return ethers.parseUnits(amount || '0', decimals);
  } catch {
    return 0n;
  }
}

export function shortenAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Contract helpers
export function getUCEContract(family: Family, signerOrProvider: Signer | Provider) {
  const address = config.families[family].uce;
  return new ethers.Contract(address, config.abis.OrbitUCE, signerOrProvider);
}

export function getERC20Contract(address: string, signerOrProvider: Signer | Provider) {
  return new ethers.Contract(address, config.abis.ERC20, signerOrProvider);
}

const IERC4626_MINI_ABI = [
  "function previewDeposit(uint256 assets) view returns (uint256 shares)",
  "function asset() view returns (address)"
];

export function getERC4626Contract(address: string, signerOrProvider: Signer | Provider) {
  return new ethers.Contract(address, config.abis.ERC4626, signerOrProvider);
}

export function getBeefyVaultContract(address: string, signerOrProvider: Signer | Provider) {
  return new ethers.Contract(address, config.abis.BeefyVault, signerOrProvider);
}

export async function isPocketHealthy(provider: Provider, pocket: string, testAmount: bigint = 1n): Promise<boolean> {
  if (!pocket || pocket === ethers.ZeroAddress) return false;
  const code = await provider.getCode(pocket);
  if (!code || code === '0x') return false;
  try {
    const vault = new ethers.Contract(pocket, IERC4626_MINI_ABI, provider);
    await vault.previewDeposit(testAmount);
    return true;
  } catch {
    return false;
  }
}

export async function getTokenDecimals(address: string, provider: Provider): Promise<number> {
  const erc20 = getERC20Contract(address, provider);
  try {
    const d: number = await erc20.decimals();
    return Number(d);
  } catch {
    return 18; // fallback
  }
}

export async function getOxAssetAddress(family: Family, provider: Provider): Promise<string> {
  const preset = config.families[family].oxAsset;
  if (preset && preset.length > 0) return preset;
  const tryFetch = async (prov: Provider) => {
    const uce = getUCEContract(family, prov);
    return await uce.oxAsset();
  };
  try {
    return await tryFetch(provider);
  } catch {
    try {
      const fallback = new ethers.JsonRpcProvider(config.rpcUrl);
      return await tryFetch(fallback);
    } catch {
      return '0x0000000000000000000000000000000000000000';
    }
  }
}

// Transaction helpers
export async function waitForTransaction(
  provider: Provider,
  txHash: string,
  confirmations = 1
) {
  return provider.waitForTransaction(txHash, confirmations);
}

export function parseError(error: any): string {
  if (error?.reason) return error.reason;
  if (error?.message) {
    const revertMatch = error.message.match(/revert (.+)/);
    if (revertMatch) return revertMatch[1];
    if (error.message.includes('insufficient funds')) return 'Insufficient funds for transaction';
    if (error.message.includes('user rejected')) return 'Transaction rejected by user';
    if (error.message.includes('gas required exceeds allowance')) return 'Transaction would fail - check parameters';
    return error.message;
  }
  return 'Unknown error occurred';
}

export function getExplorerBaseUrl(): string {
  switch (config.chainId) {
    case 8453: // Base mainnet
      return 'https://basescan.org';
    case 84532: // Base Sepolia
      return 'https://sepolia.basescan.org';
    case 1:
      return 'https://etherscan.io';
    case 11155111: // Sepolia
      return 'https://sepolia.etherscan.io';
    default:
      return '';
  }
}

export function getExplorerTxUrl(txHash: string): string | null {
  const base = getExplorerBaseUrl();
  return base ? `${base}/tx/${txHash}` : null;
}

async function safeReadAllowance(token: string, owner: string, spender: string, signer: Signer): Promise<bigint | null> {
  // Try via signer's provider first
  try {
    const erc20Signed = getERC20Contract(token, signer);
    const a: bigint = await erc20Signed.allowance(owner, spender);
    return a;
  } catch (e) {
    console.warn('[ALLOWANCE] signer provider failed, falling back to RPC', e);
  }
  // Fallback to public RPC
  try {
    const readProv = new ethers.JsonRpcProvider(config.rpcUrl);
    const erc20Read = getERC20Contract(token, readProv);
    const a: bigint = await erc20Read.allowance(owner, spender);
    return a;
  } catch (e) {
    console.error('[ALLOWANCE] read provider failed', e);
    return null;
  }
}

export async function getAllowance(
  token: string,
  owner: string,
  spender: string,
  signer: Signer
): Promise<bigint | null> {
  return safeReadAllowance(token, owner, spender, signer);
}

export async function approveIfNeeded(
  token: string,
  owner: string,
  spender: string,
  required: bigint,
  signer: Signer
): Promise<void> {
  const allowance = await safeReadAllowance(token, owner, spender, signer);
  if (allowance !== null) {
    if (allowance >= required) return;
  } else {
    console.warn('[ALLOWANCE] proceeding to approve without prior allowance read');
  }
  const erc20 = getERC20Contract(token, signer);
  const tx = await erc20.approve(spender, required);
  await tx.wait();
}

// Network utilities
export async function switchToChain(chainId: number): Promise<boolean> {
  if (!window.ethereum) return false;
  
  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: `0x${chainId.toString(16)}` }],
    });
    return true;
  } catch (error: any) {
    if (error.code === 4902) {
      console.error('Chain not found in wallet');
    }
    return false;
  }
}

// Batch read helper
export async function batchRead<T>(
  calls: Array<() => Promise<T>>,
  batchSize = 10
): Promise<T[]> {
  const results: T[] = [];
  
  for (let i = 0; i < calls.length; i += batchSize) {
    const batch = calls.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(batch.map(call => call()));
    
    batchResults.forEach(result => {
      if (result.status === 'fulfilled') {
        results.push(result.value);
      } else {
        console.error('Batch call failed:', result.reason);
        results.push(null as T);
      }
    });
  }
  
  return results;
}