import { Navigate } from 'react-router-dom'
import useAuthStore from '../../store/authStore'

interface Props {
  children: React.ReactNode
  // Role được phép truy cập route này
  allowedRole: 'ADMIN' | 'DOCTOR' | 'PATIENT' | 'RECEPTIONIST'
}

// Kiểm tra role, redirect nếu chưa đăng nhập hoặc sai role
function ProtectedRoute({ children, allowedRole }: Props) {
  const { isAuthenticated, role } = useAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (role !== allowedRole) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export default ProtectedRoute

