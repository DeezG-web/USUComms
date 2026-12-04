import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { DirectMessagesProvider } from './contexts/DirectMessagesContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { PeerProvider } from './contexts/PeerContext';
import { SocketProvider } from './contexts/SocketContext';
import DashboardPage from './pages/DashboardPage';
import FriendsPage from './pages/FriendsPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import MatchingPage from './pages/MatchingPage';
import MessagesPage from './pages/MessagesPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <BrowserRouter>
      <NotificationProvider>
        <AuthProvider>
          <SocketProvider>
            <PeerProvider>
              <DirectMessagesProvider>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />

                  <Route
                    element={
                      <ProtectedRoute>
                        <AppShell />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/matching" element={<MatchingPage />} />
                    <Route path="/friends" element={<FriendsPage />} />
                    <Route path="/messages" element={<MessagesPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </DirectMessagesProvider>
            </PeerProvider>
          </SocketProvider>
        </AuthProvider>
      </NotificationProvider>
    </BrowserRouter>
  );
}
