# Orbit UCE DApp

A modern, ultra-light 3-page dApp for Orbit UCE with glassmorphism design. Built with React, TypeScript, Vite, and ethers v6.

## Features

### 🌊 **Glassmorphism Design**
- Modern floating card interfaces with backdrop blur
- Smooth 60fps animations and transitions
- Ocean-themed color palette with gradient accents
- Fully responsive mobile-first design

### 💱 **Investor Page (Swap)**
- Swap between underlying assets and 0x assets within families
- Support for BTC, ETH, and USD families
- Exact In / Exact Out swap modes
- Real-time quotes (1:1 model, no slippage)
- Referral code support

### ⚙️ **Admin Dashboard (Owner-only)**
- Allocator management (add/remove, set credit lines)
- Asset management (add assets, configure pockets)
- 0x asset configuration per family  
- Risk settings (price feeds)
- Owner operations (mint, deposit, withdraw)

### 🏦 **Allocator Interface (USD-only)**
- USD family allocator access with permission gating
- Credit summary (balance, debt, limits, daily caps)
- Reserve tracking per asset with pocket addresses
- Restricted swap functionality (underlying → 0xUSD only)

### 🔌 **Wallet Integration**
- MetaMask + WalletConnect support
- Network detection and switching
- Clean connection states and error handling
- Address shortening and copy functionality

## Technology Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS + Custom design system
- **Blockchain**: ethers v6 (lightweight, no wagmi)
- **State**: React Context (no global state library)
- **UI Components**: shadcn/ui + custom glassmorphism components
- **Routing**: React Router v6

## Setup

### 1. Environment Configuration

Copy `.env.example` to `.env` and configure your settings:

```bash
cp .env.example .env
```

Update the following in your `.env`:

```env
# Network (1 = Ethereum, 11155111 = Sepolia, etc.)
VITE_CHAIN_ID=1
VITE_RPC_URL=https://eth.llamarpc.com

# Contract addresses (replace with actual addresses)
VITE_BTC_UCE_ADDRESS=0x...
VITE_ETH_UCE_ADDRESS=0x...
VITE_USD_UCE_ADDRESS=0x...
# ... (see .env.example for full list)
```

### 2. Contract Configuration

Update `src/config/config.ts` with:

1. **Contract ABIs**: Replace placeholder ABIs with actual OrbitUCE contract ABIs
2. **Asset metadata**: Update token addresses, decimals, and display names
3. **Network settings**: Verify chain ID and RPC endpoints

### 3. Install and Run

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
src/
├── components/
│   ├── common/           # Reusable glassmorphism components
│   ├── layout/           # Header, navigation, family switcher
│   ├── wallet/           # Wallet connection components
│   └── ui/               # shadcn/ui base components
├── config/
│   └── config.ts         # Contract addresses, ABIs, asset metadata
├── lib/
│   └── ethers.ts         # Blockchain utilities and helpers
├── pages/
│   ├── Investor.tsx      # Swap interface
│   ├── Admin.tsx         # Owner dashboard
│   └── Allocator.tsx     # USD allocator interface
├── state/
│   └── WalletContext.tsx # Wallet connection state
└── types/
    └── window.d.ts       # TypeScript definitions
```

## Key Features

### Family-Based Asset Management
- **BTC Family**: WBTC ↔ 0xBTC
- **ETH Family**: WETH ↔ 0xETH  
- **USD Family**: USDC/USDT/DAI ↔ 0xUSD

### Swap Validation
- Only allows underlying ↔ 0x swaps within same family
- Prevents underlying ↔ underlying and 0x ↔ 0x swaps
- Real-time validation with user-friendly error messages

### Permission Gating
- **Admin**: Owner-only access with on-chain verification
- **Allocator**: USD family allocators with balance/credit tracking
- **Investor**: Public swap interface for all users

### Error Handling
- Comprehensive error parsing and user-friendly messages
- Network mismatch detection and switching
- Transaction state management with loading indicators

## Configuration Notes

### ABIs
The current ABIs in `config.ts` are placeholders. Replace them with your actual contract ABIs:

```typescript
// Replace these with actual contract ABIs
const ORBIT_UCE_ABI = [...]; // Your OrbitUCE ABI
const ERC20_ABI = [...];     // Standard ERC20 ABI
```

### Asset Addresses
Update all placeholder addresses (0x000...001, etc.) with real contract addresses in your `.env` file.

### Network Configuration
The app supports any EVM-compatible chain. Update `VITE_CHAIN_ID` and `VITE_RPC_URL` for your target network.

## Development

### Design System
- Colors and gradients are defined in `src/index.css`
- All components use semantic design tokens
- Glassmorphism utilities available via CSS classes

### Adding New Features
1. Create components in appropriate directories
2. Use existing glassmorphism components for consistency
3. Follow the established TypeScript patterns
4. Update routing in `App.tsx` if needed

### Testing
- Connect to testnets for safe testing
- Use MetaMask developer mode
- Test all permission levels (owner, allocator, public)

## Deployment

The app is ready for deployment to any static hosting service:

```bash
npm run build
# Deploy the 'dist' folder
```

Built with ❤️ using modern web technologies and glassmorphism design principles.
