import React from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

interface GlassInputProps extends Omit<React.ComponentProps<"input">, 'prefix'> {
  label?: string;
  error?: string;
  suffix?: React.ReactNode;
  prefix?: React.ReactNode;
}

export function GlassInput({ 
  className,
  label,
  error,
  suffix,
  prefix,
  ...props 
}: GlassInputProps) {
  return (
    <div className="space-y-2">
      {label && (
        <label className="text-sm font-medium text-muted-foreground">
          {label}
        </label>
      )}
      
      <div className="relative">
        {prefix && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {prefix}
          </div>
        )}
        
        <Input
          className={cn(
            // Glass styling
            "glass border-glass-border/30 bg-glass-bg/50",
            "focus:border-primary/50 focus:bg-glass-bg/70",
            "hover:border-glass-border/50 hover:bg-glass-bg/60",
            "focus-glass transition-smooth",
            "placeholder:text-muted-foreground/60",
            
            // Padding adjustments for prefix/suffix
            prefix && "pl-10",
            suffix && "pr-10",
            
            // Error state
            error && "border-destructive/50 focus:border-destructive/70",
            
            className
          )}
          {...props}
        />
        
        {suffix && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {suffix}
          </div>
        )}
      </div>
      
      {error && (
        <p className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}