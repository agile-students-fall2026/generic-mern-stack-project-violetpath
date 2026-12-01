import { Link, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { isLoggedIn, logout } from '../auth'
import axios from 'axios'
import './LogIn.css'

const LogIn = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const navigate = useNavigate()

  // if the user is already logged in, skip the login page
  useEffect(() => {
    if (isLoggedIn()) {
      navigate('/')
    } else {
      logout() // clear an expired or broken token, if there is one
    }
  }, [navigate])

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')

    try {
      // send the request to the server api to authenticate
      const response = await axios.post(
        'http://localhost:3000/login', {
        email,
        password,
    })
      localStorage.setItem('token', response.data.token)
      localStorage.setItem('email', response.data.email)
      navigate("/")   
    } catch (err) {
      setError(err.response?.data?.error ?? 'Login failed')
    }
  }

  return (
    <main className="LogIn">
      <form onSubmit={handleSubmit}>
        <h2>Log In</h2>
        <div className="frame">
          
          <div className="formField">
            <br />
            <input
              id="email_field"
              type="email"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>

          <div className="formField">
            <br />
            <input
              id="password_field"
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div>
              <p className="login-error">{error}</p>
            </div>
          )}

          <div>
            <button type="submit" className="button button-primary">Log In</button>
          </div>
        </div>

        <div className="auth-links">
          <Link to="/forgot-password" className="text-link">Forgot Password?</Link>
          <button type="button" onClick={() => navigate("/signup")} className="button button-secondary">Sign Up</button>
        </div>
      </form>
    </main>
  )
}

export default LogIn