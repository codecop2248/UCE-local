import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Home, ArrowLeft } from "lucide-react";
import { GlassCard } from "@/components/common/GlassCard";
import { GlassButton } from "@/components/common/GlassButton";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <GlassCard className="p-8 text-center max-w-md w-full" variant="elevated">
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-primary/20 flex items-center justify-center">
          <Home className="h-10 w-10 text-primary" />
        </div>
        
        <h1 className="text-4xl font-bold mb-4 bg-gradient-primary bg-clip-text text-transparent">
          404
        </h1>
        
        <p className="text-xl text-muted-foreground mb-2">
          Page Not Found
        </p>
        
        <p className="text-sm text-muted-foreground mb-8">
          The page you're looking for doesn't exist or has been moved.
        </p>
        
        <GlassButton
          variant="primary"
          onClick={() => window.history.back()}
          className="gap-2 mb-4 w-full"
        >
          <ArrowLeft className="h-4 w-4" />
          Go Back
        </GlassButton>
        
        <GlassButton
          variant="secondary"
          onClick={() => window.location.href = '/'}
          className="gap-2 w-full"
        >
          <Home className="h-4 w-4" />
          Home
        </GlassButton>
        
        <div className="mt-6 text-xs text-muted-foreground font-mono">
          Path: {location.pathname}
        </div>
      </GlassCard>
    </div>
  );
};

export default NotFound;
