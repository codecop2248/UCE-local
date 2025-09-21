import React, { createContext, useContext, useReducer, useCallback, useEffect } from 'react';
import { ethers } from 'ethers';
import { config } from '@/config/config';
import { createProvider, switchToChain, type ProviderState } from '@/lib/ethers';

interface WalletState extends ProviderState {
  isConnecting: boolean;
  error: string | null;
}

type WalletAction =
  | { type: 'CONNECT_START' }
  | { type: 'CONNECT_SUCCESS'; payload: { account: string; chainId: number; signer: ethers.Signer } }
  | { type: 'CONNECT_ERROR'; payload: string }
  | { type: 'DISCONNECT' }
  | { type: 'CHAIN_CHANGED'; payload: number }
  | { type: 'ACCOUNT_CHANGED'; payload: string }
  | { type: 'SIGNER_UPDATED'; payload: { account: string; signer: ethers.Signer } };

const initialState: WalletState = {
  provider: null,
  signer: null,
  account: null,
  chainId: null,
  isConnected: false,
  isConnecting: false,
  error: null,
};

function walletReducer(state: WalletState, action: WalletAction): WalletState {
  switch (action.type) {
    case 'CONNECT_START':
      return { ...state, isConnecting: true, error: null };
      
    case 'CONNECT_SUCCESS':
      return {
        ...state,
        isConnecting: false,
        isConnected: true,
        account: action.payload.account,
        chainId: action.payload.chainId,
        signer: action.payload.signer,
        error: null,
      };
      
    case 'CONNECT_ERROR':
      return {
        ...state,
        isConnecting: false,
        isConnected: false,
        error: action.payload,
      };
      
    case 'DISCONNECT':
      return {
        ...initialState,
        provider: state.provider, // Keep provider for read-only access
      };
      
    case 'CHAIN_CHANGED':
      return { ...state, chainId: action.payload };
      
    case 'ACCOUNT_CHANGED':
      return { ...state, account: action.payload };
    
    case 'SIGNER_UPDATED':
      return { ...state, account: action.payload.account, signer: action.payload.signer };
      
    default:
      return state;
  }
}

interface WalletContextType extends WalletState {
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
  isWrongNetwork: boolean;
}

const WalletContext = createContext<WalletContextType | null>(null);

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within WalletProvider');
  }
  return context;
}

interface WalletProviderProps {
  children: React.ReactNode;
}

export function WalletProvider({ children }: WalletProviderProps) {
  const [state, dispatch] = useReducer(walletReducer, {
    ...initialState,
    provider: createProvider(),
  });

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      dispatch({ type: 'CONNECT_ERROR', payload: 'MetaMask not found' });
      return;
    }

    dispatch({ type: 'CONNECT_START' });

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      
      // Request account access
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      
      const signer = await provider.getSigner();
      const account = await signer.getAddress();
      const network = await provider.getNetwork();
      
      dispatch({
        type: 'CONNECT_SUCCESS',
        payload: {
          account,
          chainId: Number(network.chainId),
          signer,
        },
      });
    } catch (error: any) {
      dispatch({
        type: 'CONNECT_ERROR',
        payload: error.message || 'Failed to connect wallet',
      });
    }
  }, []);

  const disconnect = useCallback(() => {
    dispatch({ type: 'DISCONNECT' });
  }, []);

  const switchNetwork = useCallback(async () => {
    const success = await switchToChain(config.chainId);
    if (success) {
      dispatch({ type: 'CHAIN_CHANGED', payload: config.chainId });
    }
  }, []);

  // Listen for account and network changes
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = async (accounts: string[]) => {
      if (accounts.length === 0) {
        dispatch({ type: 'DISCONNECT' });
      } else {
        try {
          const provider = new ethers.BrowserProvider(window.ethereum);
          const signer = await provider.getSigner();
          dispatch({ type: 'SIGNER_UPDATED', payload: { account: accounts[0], signer } });
        } catch {
          dispatch({ type: 'ACCOUNT_CHANGED', payload: accounts[0] });
        }
      }
    };

    const handleChainChanged = (chainId: string) => {
      dispatch({ type: 'CHAIN_CHANGED', payload: parseInt(chainId, 16) });
    };

    const handleDisconnect = () => {
      dispatch({ type: 'DISCONNECT' });
    };

    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);
    window.ethereum.on('disconnect', handleDisconnect);

    return () => {
      window.ethereum?.removeListener('accountsChanged', handleAccountsChanged);
      window.ethereum?.removeListener('chainChanged', handleChainChanged);
      window.ethereum?.removeListener('disconnect', handleDisconnect);
    };
  }, []);

  // Auto-connect if already authorized
  useEffect(() => {
    const autoConnect = async () => {
      if (!window.ethereum) return;
      
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          await connect();
        }
      } catch (error) {
        console.error('Auto-connect failed:', error);
      }
    };

    autoConnect();
  }, [connect]);

  const isWrongNetwork = state.chainId !== null && state.chainId !== config.chainId;

  const contextValue: WalletContextType = {
    ...state,
    connect,
    disconnect,
    switchNetwork,
    isWrongNetwork,
  };

  return (
    <WalletContext.Provider value={contextValue}>
      {children}
    </WalletContext.Provider>
  );
}