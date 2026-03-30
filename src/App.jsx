import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth'
import { ToastProvider } from './hooks/useToast'
import ProtectedLayout from './components/ProtectedLayout'

import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import DashboardPage from './pages/DashboardPage'
import AvailabilityPage from './pages/AvailabilityPage'
import BookingsPage from './pages/BookingsPage'
import ApiKeysPage from './pages/ApiKeysPage'
import SettingsPage from './pages/SettingsPage'
import BookingPage from './pages/BookingPage'
import WidgetEmbedPage from './pages/WidgetEmbedPage'

import './styles/global.css'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/book/:slug" element={<BookingPage />} />
            <Route path="/widget-embed" element={<WidgetEmbedPage />} />

            {/* Protected routes */}
            <Route path="/dashboard" element={
              <ProtectedLayout><DashboardPage /></ProtectedLayout>
            } />
            <Route path="/availability" element={
              <ProtectedLayout><AvailabilityPage /></ProtectedLayout>
            } />
            <Route path="/bookings" element={
              <ProtectedLayout><BookingsPage /></ProtectedLayout>
            } />
            <Route path="/api-keys" element={
              <ProtectedLayout><ApiKeysPage /></ProtectedLayout>
            } />
            <Route path="/settings" element={
              <ProtectedLayout><SettingsPage /></ProtectedLayout>
            } />

            {/* Default redirect */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
