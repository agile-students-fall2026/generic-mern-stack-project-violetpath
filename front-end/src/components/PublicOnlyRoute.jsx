import { Navigate, Outlet } from 'react-router-dom'
import { isLoggedIn } from '../../auth'

// only show the page if the user is NOT logged in... otherwise send them to the home page
const PublicOnlyRoute = () => {
  if (isLoggedIn()) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

export default PublicOnlyRoute