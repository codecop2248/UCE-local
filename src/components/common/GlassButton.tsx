import React from 'react';
import { cn } from '@/lib/utils';
import { Button, type ButtonProps } from '@/components/ui/button';

interface GlassButtonProps extends Omit<ButtonProps, 'variant'> {
  variant?: 'default' | 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger' | 'outline' | 'destructive' | 'link';
  glow?: boolean;
}

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(function GlassButton(
  { className, variant = 'default', glow = false, children, ...props },
  ref
) {
  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return cn(
          "bg-gradient-primary text-primary-foreground border-0",
          "hover:shadow-glow hover:scale-105",
          "active:scale-95",
          glow && "shadow-glow"
        );
      case 'secondary':
        return cn(
          "glass text-card-foreground border-glass-border/30",
          "hover:bg-secondary/10 hover:border-secondary/50",
          "hover:-translate-y-0.5"
        );
      case 'accent':
        return cn(
          "bg-accent text-accent-foreground border-0",
          "hover:bg-accent/90 hover:shadow-glow-accent hover:scale-105",
          "active:scale-95",
          glow && "shadow-glow-accent"
        );
      case 'danger':
        return cn(
          "bg-destructive text-destructive-foreground border-0",
          "hover:bg-destructive/90 hover:scale-105",
          "active:scale-95"
        );
      case 'ghost':
        return cn(
          "bg-transparent border-0 text-muted-foreground",
          "hover:bg-glass-bg hover:text-foreground",
          "hover:backdrop-blur-glass"
        );
      default:
        return cn(
          "glass text-card-foreground border-glass-border/30",
          "hover:bg-primary/10 hover:border-primary/50",
          "hover:-translate-y-0.5"
        );
    }
  };

  return (
    <Button
      ref={ref}
      className={cn(
        "transition-spring focus-glass relative overflow-hidden",
        getVariantStyles(),
        className
      )}
      {...props}
    >
      {children}
    </Button>
  );
});