import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import './ChangePassword.css'
import api from '../api'
import { logout } from '../auth'
 
const ChangePassword = () => {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [error, setError] = useState('')
 
  const navigate = useNavigate()
 
  const handleSubmit = async e => {
    e.preventDefault() // prevent the default browser form submission stuff
    setError('')

    if (currentPassword == "") {
      setError('Please enter the current password')
      return
    }

    // check that the two new passwords are the same
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match')
      return
    }

    try {
      // send the request to the server api to authenticate
    await api.post('/change-password', {
        currentPassword,
        newPassword,
      })
      logout() // the old token should not keep working after a password change
      navigate("/login")
    } catch (err) {
      setError(err.response?.data?.error ?? 'Reset Password failed')
    }
  }

  return (
    <main className="ChangePassword">
      <form onSubmit={handleSubmit}>
        <h2>Reset Password</h2>
        <div className="frame">
          <div className="formField">
            <input
              id="current_password_field"
              type="password"
              placeholder="Current Password"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
            />
          </div>
 
          <div className="formField">
            <br />
            <input
              id="new_password_field"
              type="password"
              placeholder="New Password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
            />
          </div>
 
          <div className="formField">
            <br />
            <input
              id="confirm_new_password_field"
              type="password"
              placeholder="Confirm New Password"
              value={confirmNewPassword}
              onChange={e => setConfirmNewPassword(e.target.value)}
            />
          </div>
 
          {error && (
            <div>
              <p className="PW-error">{error}</p>
            </div>
          )}
 
          <div>
            <button type="submit" className="button button-primary">Confirm</button>
          </div>

        </div>

        <div className="auth-links">
          <button type="button" onClick={() => navigate("/")} className="button button-secondary">Home</button>
        </div>
      </form>
    </main>
  )
}
 
export default ChangePassword