import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LiveTrackingProvider } from './context/LiveTrackingContext';
import { NotificationProvider } from './context/NotificationContext';
import { AppRoutes } from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <LiveTrackingProvider>
            <AppRoutes />
          </LiveTrackingProvider>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
