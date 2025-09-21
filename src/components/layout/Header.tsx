import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/common/GlassCard';
import { WalletConnect } from '@/components/wallet/WalletConnect';
import { FamilySwitcher } from '@/components/layout/FamilySwitcher';
import { NetworkIndicator } from '@/components/wallet/NetworkIndicator';

export function Header() {
  const location = useLocation();

  const navItems = [
    { label: 'Investor', path: '/' },
    { label: 'Admin', path: '/admin' },
    { label: 'Allocator', path: '/allocator' },
    { label: 'Pocketeer', path: '/pocketeer' },
    { label: 'Staking', path: '/staking' },
  ];

  const isActive = (path: string) => {
    return path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
  };

  return (
    <header className="sticky top-4 z-50 px-4">
      <GlassCard className="p-4 backdrop-blur-xl bg-glass-bg/60">
        <div className="flex items-center justify-between">
          {/* Logo & Navigation */}
          <div className="flex items-center gap-8">
            <Link
              to="/"
              className="flex items-center gap-3 group"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/10 group-hover:ring-white/20 transition-smooth">
                <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary">
                  <path d="M10 24c0-7.732 6.268-14 14-14 2.761 0 5.322.8 7.47 2.17C38 15 38 33 24 38c-7.732 0-14-6.268-14-14z" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </span>
              <span className="text-xl tracking-wide font-semibold text-foreground/90 group-hover:text-foreground transition-smooth">
                ORBT
              </span>
            </Link>
            
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-smooth",
                    "hover:bg-white/5 hover:backdrop-blur-glass",
                    isActive(item.path) 
                      ? "bg-primary/15 text-primary border border-primary/25" 
                      : "text-foreground/70 hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3">
            <NetworkIndicator />
            <FamilySwitcher />
            <WalletConnect />
          </div>
        </div>
      </GlassCard>
    </header>
  );
}