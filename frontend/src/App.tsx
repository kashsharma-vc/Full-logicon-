import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { MasterDataProvider } from "./contexts/MasterDataContext";

import Index from "./pages/Index";
import Login from "./pages/Login";
import SalesPortal from "./pages/SalesPortal";
import MasterSetup from "./pages/MasterSetup";
import TrackingSites from "./pages/TrackingSites";
import TrackingHistory from "./pages/TrackingHistory";
import AuditLogs from "./pages/AuditLogs";
import EmployeeProfile from "./pages/EmployeeProfile";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const isLoggedIn = sessionStorage.getItem("isAdminLoggedIn") === "true";
  return isLoggedIn ? <>{children}</> : <Navigate to="/login" replace />;
};

const AdminProtectedRoute = ({ children, allowedRoles = ["ADMIN", "admin"] }: { children: React.ReactNode, allowedRoles?: string[] }) => {
  const isLoggedIn = sessionStorage.getItem("isAdminLoggedIn") === "true";
  const rawRole = sessionStorage.getItem("userRole") || "";
  
  // Normalize roles
  const normalizedRole = rawRole.toUpperCase();
  const normalizedAllowedRoles = allowedRoles.map(r => r.toUpperCase());
  
  const hasAccess = normalizedAllowedRoles.includes(normalizedRole);
  
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (!hasAccess) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const SalesProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const userRole = sessionStorage.getItem("userRole");
  const isLoggedIn = userRole === "sales";
  return isLoggedIn ? <>{children}</> : <Navigate to="/login" replace />;
};

import { ThemeProvider } from "./contexts/ThemeProvider";

const App = () => (
  <ThemeProvider defaultTheme="system" storageKey="field-senses-theme">
    <QueryClientProvider client={queryClient}>
      <MasterDataProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Index />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/master-setup"
                element={
                  <AdminProtectedRoute>
                    <MasterSetup />
                  </AdminProtectedRoute>
                }
              />

              <Route
                path="/tracking-sites"
                element={
                  <AdminProtectedRoute allowedRoles={["ADMIN", "MANAGER"]}>
                    <TrackingSites />
                  </AdminProtectedRoute>
                }
              />

              <Route
                path="/tracking-history"
                element={
                  <AdminProtectedRoute allowedRoles={["ADMIN", "MANAGER"]}>
                    <TrackingHistory />
                  </AdminProtectedRoute>
                }
              />

              <Route
                path="/audit-logs"
                element={
                  <AdminProtectedRoute allowedRoles={["ADMIN", "MANAGER"]}>
                    <AuditLogs />
                  </AdminProtectedRoute>
                }
              />

              <Route
                path="/employee/:id"
                element={
                  <AdminProtectedRoute allowedRoles={["ADMIN", "MANAGER"]}>
                    <EmployeeProfile />
                  </AdminProtectedRoute>
                }
              />

              <Route
                path="/sales-portal"
                element={
                  <SalesProtectedRoute>
                    <SalesPortal />
                  </SalesProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </MasterDataProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;