import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./context/useAuth";
import { FEATURES } from "./config/features";
import ProtectedRoute from "./components/ProtectedRoute";

import Navbar from "./components/NavBar";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Home from "./pages/Home";
import Portfolio from "./pages/Portfolio";
import Charts from "./pages/Chart";
import Watchlist from "./pages/Watchlist";
import Industry from "./pages/Industry";
import AgentPanel from "./components/AgentPanel";

const AUTH_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"];

function AppContent() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [benjiOpen, setBenjiOpen] = useState(false);
  const showChrome = user && !AUTH_PATHS.includes(pathname);

  return (
    <>
      {showChrome && <Navbar onAskBenji={() => setBenjiOpen((open) => !open)} />}
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="/watchlist" element={<ProtectedRoute><Watchlist /></ProtectedRoute>} />
        {FEATURES.home && <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />}
        {FEATURES.portfolios && <Route path="/portfolio" element={<ProtectedRoute><Portfolio /></ProtectedRoute>} />}
        {FEATURES.industry && <Route path="/industry" element={<ProtectedRoute><Industry /></ProtectedRoute>} />}
        {FEATURES.charts && <Route path="/charts" element={<ProtectedRoute><Charts /></ProtectedRoute>} />}
        {FEATURES.charts && <Route path="/charts/:ticker" element={<ProtectedRoute><Charts /></ProtectedRoute>} />}

        {/* Hidden and unknown pages lead to the watchlist. */}
        <Route path="*" element={<Navigate to="/watchlist" replace />} />
      </Routes>
      {showChrome && <AgentPanel open={benjiOpen} onClose={() => setBenjiOpen(false)} />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
