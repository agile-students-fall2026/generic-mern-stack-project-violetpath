import { Link, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import api from '../api'
import './SignUp.css'

const SignUp = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [major, setMajor] = useState('')
  const [error, setError] = useState('')
  const [majors, setMajors] = useState([])

  const navigate = useNavigate()

  // load the list of majors from the database
  useEffect(() => {
    axios
      .get('/majors')
      .then((response) => setMajors(response.data.majors))
      .catch(() => setError('Could not load majors'))
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault() // prevent the default browser form submission stuff
    setError('')

    // check that the two passwords are the same
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    try {
      // send the request to the server api to authenticate
      const response = await api.post('/signup', {
        email,
        password,
        major,
      })
      localStorage.setItem('token', response.data.token)
      localStorage.setItem('email', response.data.email)
      navigate('/student-information')
    } catch (err) {
      setError(err.response?.data?.error ?? 'Signup failed')
    }
  }

  return (
    <main className='SignUp'>
      <form onSubmit={handleSubmit}>
        <h2>Sign Up</h2>
        <div className='frame'>
          <div className='formField'>
            <input
              id='email_field'
              type='email'
              placeholder='Email'
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className='formField'>
            <br />
            <input
              id='password_field'
              type='password'
              placeholder='Password'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className='formField'>
            <br />
            <input
              id='confirm_password_field'
              type='password'
              placeholder='Confirm Password'
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <div className='formField'>
            <br />
            <select
              id='major_field'
              value={major}
              onChange={(e) => setMajor(e.target.value)}
            >
              <option value=''>Select your major</option>
              {majors.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div>
              <p className='signup-error'>{error}</p>
            </div>
          )}

          <div>
            <button type='submit' className='button button-primary'>
              Submit
            </button>
          </div>
        </div>
        <div className='auth-links'>
          <Link to='/login' className='text-link'>
            Already have an account? Log In
          </Link>
        </div>
      </form>
    </main>
  )
}

export default SignUp
