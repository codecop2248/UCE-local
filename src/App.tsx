import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";
import { WalletProvider } from "@/state/WalletContext";
import { FamilyProvider } from "@/components/layout/FamilySwitcher";
import { Header } from "@/components/layout/Header";
import Investor from "./pages/Investor";
import Admin from "./pages/Admin";
import Allocator from "./pages/Allocator";
import Pocketeer from "./pages/Pocketeer";
import Staking from "./pages/Staking";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000, // 30 seconds
      retry: 2,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <WalletProvider>
        <FamilyProvider>
          <HashRouter>
            <div className="min-h-screen w-full bg-gradient-ocean">
              <Header />
              <main className="container mx-auto px-4 py-8">
                <Routes>
                  <Route path="/" element={<Investor />} />
                  <Route path="/admin" element={<Admin />} />
                  <Route path="/allocator" element={<Allocator />} />
                  <Route path="/pocketeer" element={<Pocketeer />} />
                  <Route path="/staking" element={<Staking />} />
                  {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </main>
            </div>
          </HashRouter>
        </FamilyProvider>
      </WalletProvider>
      <Toaster />
      <Sonner />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
