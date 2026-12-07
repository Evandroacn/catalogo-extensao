import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ToastProvider } from '@/components/ui/Toast'
import DevSessionSwitcher from '@/components/dev/DevSessionSwitcher'
import AppRoutes from '@/routes/AppRoutes'

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
          <DevSessionSwitcher />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
