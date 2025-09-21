export type Family = 'BTC' | 'ETH' | 'USD';

export interface AssetConfig {
  symbol: string;
  address: string;
  decimals: number;
  name: string;
}

export interface FamilyConfig {
  uce: string;
  oxAsset: string; // can be dynamically discovered if empty
  sOxAsset?: string; // ERC4626 staking vault for 0x assets
  underlying: AssetConfig[];
}

export interface Config {
  chainId: number;
  rpcUrl: string;
  families: Record<Family, FamilyConfig>;
  abis: {
    OrbitUCE: any[];
    ERC20: any[];
    ERC4626: any[];
    BeefyVault: any[];
  };
  beefy?: {
    vaultAddress: string; // Beefy vault (moo token) address
    vaults?: string[]; // Optional list of beefy vaults to display
  };
}

// Minimal OrbitUCE ABI aligned with IOrbitUCE
const ORBIT_UCE_ABI = [
  // Views
  "function oxAsset() view returns (address)",
  "function pockets(address asset) view returns (address)",
  "function assetPaused(address asset) view returns (bool)",
  "function owner() view returns (address)",
  "function isAllocator(address) view returns (bool)",
  "function allocatorDebt(address) view returns (uint256)",
  "function allocatorLines(address) view returns (uint128 ceiling, uint128 dailyCap, uint128 mintedToday, uint32 lastMintDay)",
  "function previewSwapExactIn(address,address,uint256) view returns (uint256)",
  "function previewSwapExactOut(address,address,uint256) view returns (uint256)",

  // Swaps
  "function swapExactIn(address,address,uint256,address,uint256) returns (uint256)",
  "function swapExactOut(address,address,uint256,uint256,address,uint256) returns (uint256)",

  // Owner/admin (subset used in UI)
  "function setAllocator(address,bool)",
  "function setAllocatorLine(address,uint128,uint128)",
  "function allocatorCreditMint(address,uint256)",
  "function ownerMintInventory(uint256)",
  "function deposit(address,address,uint256) returns (uint256)",
  "function withdraw(address,address,uint256) returns (uint256)",
  "function emergencyWithdraw(address,uint256)"
];

const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function transferFrom(address from, address to, uint256 amount) returns (bool)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)"
];

const ERC4626_ABI = [
  // minimal ERC4626
  "function asset() view returns (address)",
  "function totalAssets() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function convertToAssets(uint256 shares) view returns (uint256)",
  "function convertToShares(uint256 assets) view returns (uint256)",
  "function deposit(uint256 assets, address receiver) returns (uint256)",
  "function redeem(uint256 shares, address receiver, address owner) returns (uint256)",
  // extras from BeefyWrapper
  "function name() view returns (string)",
  "function symbol() view returns (string)"
];

const BEEFY_VAULT_MINI_ABI = [
  // Minimal Beefy vault interface we need for views
  "function want() view returns (address)",
  "function totalSupply() view returns (uint256)",
  "function balance() view returns (uint256)",
  "function name() view returns (string)",
  "function symbol() view returns (string)"
];

// Defaults point to Base Sepolia unless overridden by env
export const config: Config = {
  chainId: parseInt(import.meta.env.VITE_CHAIN_ID || '84532'),
  rpcUrl: import.meta.env.VITE_RPC_URL || 'https://base-sepolia.g.alchemy.com/v2/nv_kLr7QUy8SYFmC9dnun',
  
  families: {
    BTC: {
      uce: import.meta.env.VITE_BTC_UCE_ADDRESS || '0x0000000000000000000000000000000000000011',
      oxAsset: import.meta.env.VITE_BTC_OX_ADDRESS || '',
      sOxAsset: import.meta.env.VITE_BTC_SOX_ADDRESS || '',
      underlying: [
        {
          symbol: 'WBTC',
          address: import.meta.env.VITE_WBTC_ADDRESS || '0x0000000000000000000000000000000000000012',
          decimals: 8,
          name: 'Wrapped Bitcoin'
        }
      ]
    },
    
    ETH: {
      uce: import.meta.env.VITE_ETH_UCE_ADDRESS || '0x0000000000000000000000000000000000000013',
      oxAsset: import.meta.env.VITE_ETH_OX_ADDRESS || '',
      sOxAsset: import.meta.env.VITE_ETH_SOX_ADDRESS || '',
      underlying: [
        {
          symbol: 'WETH',
          address: import.meta.env.VITE_WETH_ADDRESS || '0x0000000000000000000000000000000000000014',
          decimals: 18,
          name: 'Wrapped Ether'
        }
      ]
    },
    
    USD: {
      // From logs
      uce: import.meta.env.VITE_USD_UCE_ADDRESS || '0xaDB3A8d055F1031Ebe24f355cc3aF3912d52503f',
      oxAsset: import.meta.env.VITE_USD_OX_ADDRESS || '0x02cD791d677Cf422Dd16E19309Fa5CE5C5253843', // fetched at runtime via oxUSD()
      sOxAsset: import.meta.env.VITE_USD_SOX_ADDRESS || '0x5Fc2783B7aCf2d90500C7e3F1e6130CaA5a86FA7',
      underlying: [
        {
          symbol: 'USDC',
          address: import.meta.env.VITE_USDC_ADDRESS || '0xC30752a94e043DDcb9DCf313e8CAEADF5Ad5Aa36',
          decimals: 6,
          name: 'USD Coin'
        }
      ]
    }
  },
  
  abis: {
    OrbitUCE: ORBIT_UCE_ABI,
    ERC20: ERC20_ABI,
    ERC4626: ERC4626_ABI,
    BeefyVault: BEEFY_VAULT_MINI_ABI
  },
  beefy: {
    vaultAddress: import.meta.env.VITE_BEEFY_VAULT || "0x60d41DdFEeAABB5e2E1C5b54206d55db2528f1aC",
    vaults: (import.meta.env.VITE_BEEFY_VAULTS || "").split(',').map(v => v.trim()).filter(Boolean)
  }
};

export function getFamilyAssets(family: Family, dynamicOx?: string) {
  const familyConfig = config.families[family];
  const assets: AssetConfig[] = [...familyConfig.underlying];
  const oxAddress = (dynamicOx && dynamicOx.length > 0) ? dynamicOx : familyConfig.oxAsset;
  const sOxAddress = familyConfig.sOxAsset || '';
  if (oxAddress && oxAddress.length > 0) {
    assets.push({
      symbol: `0x${family}`,
      address: oxAddress,
      decimals: 18,
      name: `0x${family} Asset`
    });
  }
  if (sOxAddress && sOxAddress.length > 0) {
    assets.push({
      symbol: `s0x${family}`,
      address: sOxAddress,
      decimals: 18,
      name: `s0x${family} Vault Share`
    });
  }
  return assets;
}

export function getAssetByAddress(address: string): AssetConfig | undefined {
  for (const family of Object.values(config.families)) {
    const underlying = family.underlying.find(asset => 
      asset.address.toLowerCase() === address.toLowerCase()
    );
    if (underlying) return underlying;
    if (family.oxAsset && family.oxAsset.toLowerCase() === address.toLowerCase()) {
      const familyName = Object.keys(config.families).find(key => 
        (config.families[key as Family].oxAsset || '').toLowerCase() === address.toLowerCase()
      ) as Family;
      return {
        symbol: `0x${familyName}`,
        address: family.oxAsset,
        decimals: 18,
        name: `0x${familyName} Asset`
      };
    }
  }
  return undefined;
}

export function isValidSwapPair(family: Family, tokenInAddress: string, tokenOutAddress: string, dynamicOx?: string): boolean {
  const familyConfig = config.families[family];
  const underlyingAddresses = familyConfig.underlying.map(a => a.address.toLowerCase());
  const oxAddress = (dynamicOx && dynamicOx.length > 0 ? dynamicOx : familyConfig.oxAsset || '').toLowerCase();
  const sOxAddress = (familyConfig.sOxAsset || '').toLowerCase();
  
  if (!oxAddress) return false; // cannot validate until ox is known

  const tokenIn = tokenInAddress.toLowerCase();
  const tokenOut = tokenOutAddress.toLowerCase();
  
  const isTokenInUnderlying = underlyingAddresses.includes(tokenIn);
  const isTokenInOx = oxAddress && tokenIn === oxAddress;
  const isTokenInSOx = sOxAddress && tokenIn === sOxAddress;
  const isTokenOutUnderlying = underlyingAddresses.includes(tokenOut);
  const isTokenOutOx = oxAddress && tokenOut === oxAddress;
  const isTokenOutSOx = sOxAddress && tokenOut === sOxAddress;
  
  // Allow: underlying <-> 0x, and s0x -> 0x (but not 0x -> s0x in current contract)
  if (isTokenInUnderlying && isTokenOutOx) return true;
  if (isTokenInOx && isTokenOutUnderlying) return true;
  if (isTokenInSOx && isTokenOutOx) return true;
  // Disallow s0x as output for now; also disallow underlying<->s0x
  if (isTokenOutSOx) return false;
  return false;
}

// Returns configured decimals for a known underlying address if present; otherwise null
export function getConfiguredUnderlyingDecimals(address: string): number | null {
  if (!address) return null;
  for (const fam of Object.values(config.families)) {
    const a = fam.underlying.find(u => u.address.toLowerCase() === address.toLowerCase());
    if (a) return a.decimals;
  }
  return null;
}