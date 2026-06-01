import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/ui/toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';

const Landing = React.lazy(() => import('./pages/Landing'));
const Search = React.lazy(() => import('./pages/Search'));
const LotDetail = React.lazy(() => import('./pages/LotDetail'));
const MyBookings = React.lazy(() => import('./pages/MyBookings'));
const OwnerDashboard = React.lazy(() => import('./pages/OwnerDashboard'));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'));
const Profile = React.lazy(() => import('./pages/Profile'));

const AppLoading = () => (
  <div className="min-h-screen bg-[#0A0807] text-stone-50 flex items-center justify-center px-4">
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="relative w-12 h-12">
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 shadow-[0_0_30px_-5px_rgba(249,115,22,0.5)]" />
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-amber-300/40 to-orange-500/40 blur-xl" />
      </div>
      <div>
        <div className="text-base font-semibold tracking-tight text-stone-50">ParkIt</div>
        <div className="text-xs text-stone-500 mt-0.5">Preparing your workspace…</div>
      </div>
    </div>
  </div>
);

const App: React.FC = () => {
  const [isOffline, setIsOffline] = React.useState(!navigator.onLine);

  React.useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return (
    <AuthProvider>
      <ToastProvider>
        <ErrorBoundary>
          <BrowserRouter>
            {isOffline && (
              <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-center text-xs py-1.5 font-medium">
                You are offline. Some actions may be limited. Cached data is shown where available.
              </div>
            )}
            <React.Suspense fallback={<AppLoading />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route path="/search" element={<ProtectedRoute allowedRoles={['driver']}><Search /></ProtectedRoute>} />
              <Route path="/lot/:id" element={<ProtectedRoute allowedRoles={['driver', 'owner']}><LotDetail /></ProtectedRoute>} />
              <Route path="/bookings" element={<ProtectedRoute allowedRoles={['driver']}><MyBookings /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute allowedRoles={['driver']}><Profile /></ProtectedRoute>} />

              <Route path="/owner" element={<ProtectedRoute allowedRoles={['owner']}><OwnerDashboard /></ProtectedRoute>} />

              <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />

              <Route path="/" element={<Landing />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </React.Suspense>
        </BrowserRouter>
        </ErrorBoundary>
      </ToastProvider>
    </AuthProvider>
  );
};

export default App;
