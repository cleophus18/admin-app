import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import InitialAdminSetupPage from './pages/InitialAdminSetupPage.jsx';
import PlatformDashboard from './pages/PlatformDashboard.jsx';
import BusinessesPage from './pages/BusinessesPage.jsx';
import CreateBusinessPage from './pages/CreateBusinessPage.jsx';
import BusinessDashboard from './pages/BusinessDashboard.jsx';

function HomeRoute() {
  const { profile } = useAuth();
  return profile?.role === 'business_admin' ? <Navigate to={`/business/${profile.businessId}`} replace /> : <PlatformDashboard />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/sign-in" element={<LoginPage />} />
      <Route path="/signin" element={<LoginPage />} />
      <Route path="/setup" element={<InitialAdminSetupPage />} />
      <Route path="/" element={<ProtectedRoute><HomeRoute /></ProtectedRoute>} />
      <Route path="/businesses" element={<ProtectedRoute role="super_admin"><BusinessesPage /></ProtectedRoute>} />
      <Route path="/businesses/new" element={<ProtectedRoute role="super_admin"><CreateBusinessPage /></ProtectedRoute>} />
      <Route path="/business/:businessId" element={<ProtectedRoute><BusinessDashboard /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
