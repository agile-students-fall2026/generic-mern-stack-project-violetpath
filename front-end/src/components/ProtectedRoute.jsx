import { Navigate, Outlet } from 'react-router-dom'
import { isLoggedIn } from '../../auth'

// only show the page if the user is logged in... otherwise send them to the login page
const ProtectedRoute = () => {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}

export default ProtectedRoute