import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "./app/ThemeProvider";
import { AppShell } from "./app/AppShell";
import Dashboard from "./pages/Dashboard";
import Reconciliations from "./pages/Reconciliations";
import ReconciliationEngine from "./pages/ReconciliationEngine";
import Exceptions from "./pages/Exceptions";
import UploadCenter from "./pages/UploadCenter";
import AuditTrail from "./pages/AuditTrail";
import SettingsPage from "./pages/Settings";
import ComingSoon from "./pages/ComingSoon";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/reconciliations" element={<Reconciliations />} />
              <Route path="/engine" element={<ReconciliationEngine />} />
              <Route path="/engine/:id" element={<ReconciliationEngine />} />
              <Route path="/exceptions" element={<Exceptions />} />
              <Route path="/upload" element={<UploadCenter />} />
              <Route path="/audit" element={<AuditTrail />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/coming-soon" element={<ComingSoon />} />
              <Route path="/admin" element={<Navigate to="/" replace />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
