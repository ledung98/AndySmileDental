import { Navigate, useLocation } from 'react-router-dom'
import useAuthStore from '../../store/authStore'
import { withRedirect } from '../../utils/authRedirect'

interface Props {
  children: React.ReactNode
  // Role được phép truy cập route này
  allowedRole: 'ADMIN' | 'DOCTOR' | 'PATIENT' | 'RECEPTIONIST'
}

// Kiểm tra role, redirect nếu chưa đăng nhập hoặc sai role
function ProtectedRoute({ children, allowedRole }: Props) {
  const { isAuthenticated, role } = useAuthStore()
  const location = useLocation()

  // Chưa đăng nhập: gửi sang /login kèm trang đang xem để đăng nhập xong quay lại đúng chỗ
  if (!isAuthenticated) {
    return <Navigate to={withRedirect('/login', `${location.pathname}${location.search}`)} replace />
  }

  // Sai role: không truyền redirect, trang /login sẽ đưa người đã đăng nhập về khu vực của họ
  if (role !== allowedRole) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export default ProtectedRoute

