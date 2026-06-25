import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "./app/ThemeProvider";
import { AuthProvider } from "./app/AuthProvider";
import { RequireAuth } from "./app/RequireAuth";
import { AppShell } from "./app/AppShell";
import Dashboard from "./pages/Dashboard";
import Reconciliations from "./pages/Reconciliations";
import ReconciliationManager from "./pages/ReconciliationManager";
import ReconciliationEngine from "./pages/ReconciliationEngine";
import Exceptions from "./pages/Exceptions";
import UploadCenter from "./pages/UploadCenter";
import AuditTrail from "./pages/AuditTrail";
import SettingsPage from "./pages/Settings";
import ComingSoon from "./pages/ComingSoon";
import NotFound from "./pages/NotFound";
import AuthPage from "./pages/auth/AuthPage";
import AuthCallback from "./pages/auth/AuthCallback";
import VerifyEmail from "./pages/onboarding/VerifyEmail";
import KycForm from "./pages/onboarding/KycForm";
import TeamPage from "./pages/Team";
import Organizations from "./pages/Organizations";
import ThemePreview from "./pages/ThemePreview";
import AcceptInvite from "./pages/AcceptInvite";
import Landing from "./pages/Landing";
import Features from "./pages/Features";
import Sitemap from "./pages/Sitemap";
import Trust from "./pages/Trust";
import Security from "./pages/Security";
import Copilot from "./pages/Copilot";
import AiLearning from "./pages/AiLearning";
import WhatsChanged from "./pages/WhatsChanged";
import RiskHeatmap from "./pages/RiskHeatmap";
import Workspace from "./pages/Workspace";
import SuperAdmin from "./pages/SuperAdmin";
import SeoDashboard from "./pages/admin/SeoDashboard";
import RuleEngine from "./pages/RuleEngine";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/sitemap" element={<Sitemap />} />
              <Route path="/trust" element={<Trust />} />
              <Route path="/security" element={<Security />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/invite/:token" element={<AcceptInvite />} />
              <Route path="/onboarding/verify-email" element={<RequireAuth><VerifyEmail /></RequireAuth>} />
              <Route path="/onboarding/kyc" element={<RequireAuth><KycForm /></RequireAuth>} />
              <Route element={<RequireAuth><AppShell /></RequireAuth>}>
                <Route path="/app" element={<Navigate to="/workspace" replace />} />
                <Route path="/workspace" element={<Workspace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/features" element={<Features />} />
                <Route path="/copilot" element={<Copilot />} />
                <Route path="/ai-learning" element={<AiLearning />} />
                <Route path="/whats-changed" element={<WhatsChanged />} />
                <Route path="/risk-heatmap" element={<RiskHeatmap />} />
                <Route path="/reconciliations" element={<Reconciliations />} />
                <Route path="/reconciliations/manage" element={<ReconciliationManager />} />
                <Route path="/engine" element={<ReconciliationEngine />} />
                <Route path="/engine/:id" element={<ReconciliationEngine />} />
                <Route path="/exceptions" element={<Exceptions />} />
                <Route path="/upload" element={<UploadCenter />} />
                <Route path="/rules" element={<RuleEngine />} />
                <Route path="/audit" element={<AuditTrail />} />
                <Route path="/team" element={<TeamPage />} />
                <Route path="/organizations" element={<Organizations />} />
                <Route path="/theme" element={<ThemePreview />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/coming-soon" element={<ComingSoon />} />
                <Route path="/admin" element={<SuperAdmin />} />
                <Route path="/admin/seo" element={<SeoDashboard />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
