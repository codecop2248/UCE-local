import React from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'flat';
  glow?: boolean;
  float?: boolean;
}

export function GlassCard({ 
  className, 
  variant = 'default', 
  glow = false, 
  float = false,
  children, 
  ...props 
}: GlassCardProps) {
  return (
    <div
      className={cn(
        // Base glass styles
        "glass rounded-lg transition-smooth",
        
        // Variant styles
        variant === 'elevated' && "shadow-glow hover-lift",
        variant === 'flat' && "shadow-none border-glass-border/20",
        
        // Effects
        glow && "glow-primary",
        float && "float",
        
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}