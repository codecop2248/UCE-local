import React, { createContext, useContext, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type Family } from '@/config/config';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { GlassButton } from '@/components/common/GlassButton';

interface FamilyContextType {
  selectedFamily: Family;
  setSelectedFamily: (family: Family) => void;
}

const FamilyContext = createContext<FamilyContextType | null>(null);

export function useFamilyContext() {
  const context = useContext(FamilyContext);
  if (!context) {
    throw new Error('useFamilyContext must be used within FamilyProvider');
  }
  return context;
}

interface FamilyProviderProps {
  children: React.ReactNode;
}

export function FamilyProvider({ children }: FamilyProviderProps) {
  const [selectedFamily, setSelectedFamily] = useState<Family>('USD');

  return (
    <FamilyContext.Provider value={{ selectedFamily, setSelectedFamily }}>
      {children}
    </FamilyContext.Provider>
  );
}

const families: { value: Family; label: string; symbol: string; color: string }[] = [
  { value: 'BTC', label: 'Bitcoin', symbol: '₿', color: 'text-orange-400' },
  { value: 'ETH', label: 'Ethereum', symbol: 'Ξ', color: 'text-blue-400' },
  { value: 'USD', label: 'US Dollar', symbol: '$', color: 'text-green-400' },
];

export function FamilySwitcher() {
  const { selectedFamily, setSelectedFamily } = useFamilyContext();
  const currentFamily = families.find(f => f.value === selectedFamily);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <GlassButton variant="secondary" className="gap-2">
          <span className={cn("font-bold", currentFamily?.color)}>
            {currentFamily?.symbol}
          </span>
          <span className="hidden sm:inline">{currentFamily?.label}</span>
          <ChevronDown className="h-4 w-4" />
        </GlassButton>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent 
        className="glass border-glass-border/30 bg-popover/90 backdrop-blur-glass min-w-[160px]"
        align="end"
      >
        {families.map((family) => (
          <DropdownMenuItem
            key={family.value}
            onClick={() => setSelectedFamily(family.value)}
            className={cn(
              "flex items-center gap-3 cursor-pointer transition-smooth",
              "hover:bg-glass-bg/50 focus:bg-glass-bg/50",
              selectedFamily === family.value && "bg-primary/10 text-primary"
            )}
          >
            <span className={cn("font-bold", family.color)}>
              {family.symbol}
            </span>
            <div className="flex flex-col">
              <span className="font-medium">{family.value}</span>
              <span className="text-xs text-muted-foreground">
                {family.label}
              </span>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}