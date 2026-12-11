import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Auth from './pages/Auth';
import Workspace from './pages/Workspace';
import MailCenter from './pages/MailCenter';
import SmsCenter from './pages/SmsCenter';
import AiStudio from './pages/AiStudio';
import Settings from './pages/Settings';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Home />,
  },
  { path: '/login', element: <Auth key="login" /> },
  { path: '/register', element: <Auth key="register" register /> },
  { path: '/app', element: <Navigate to="/app/contacts" replace /> },
  { path: '/app/mail', element: <MailCenter /> },
  { path: '/app/sms', element: <SmsCenter /> },
  { path: '/app/ai', element: <AiStudio /> },
  { path: '/app/settings', element: <Settings /> },
  { path: '/app/:section', element: <Workspace /> },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export default function AppRouter() {
  return (
    <RouterProvider router={router} />
  );
}
