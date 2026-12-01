import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './StudentInformation.css'
import api from '../api'

const fields = [
    { label: 'First Name', key: 'firstName' },
    { label: 'Middle Name', key: 'middleName', placeholder: 'None if you have none' },
    { label: 'Last Name', key: 'lastName' },
    { label: 'Student ID', key: 'studentId', placeholder: 'e.g. ab1234' },
    { label: 'University ID', key: 'universityId', placeholder: 'e.g. N12345678' },
    { label: 'Major', key: 'major' },
    { label: 'Minor', key: 'minor', placeholder: 'None if you have none' },
    { label: 'Expected Graduation', key: 'expectedGraduation', placeholder: 'e.g. Spring 2028' }
  ]

function StudentInformation() {
  const [student, setStudent] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [majors, setMajors] = useState([])

  useEffect(() => {
      api.get('/student-information')
          .then((response) => setStudent(response.data))
          .catch(() => setError('Could not load student information.'))
  }, [])

  useEffect(() => {
    api.get('/majors')
      .then((response) => setMajors(response.data.majors))
      .catch(() => setError('Could not load majors.'))
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setStudent((prev) => ({ ...prev, [name]: value }))
    setMessage('')
  }

  const handleSave = () => {
    setError('')
    setMessage('')

    api.put('/student-information', student)
      .then((response) => {
        setStudent(response.data.student)
        setMessage('Saved!')
      })
      .catch((err) => setError(err.response?.data?.error ?? 'Could not save student information.'))
  }

  return (
    <main className="student-info">
      <h1>Student Information</h1>

      <div className="student-info-form">
        {error && !student && <p className="student-info-error">{error}</p>}
      {!student && !error && <p>Loading...</p>}

        {student && fields.map(item => (
          <div className="student-info-field" key={item.key}>
            <label className="student-info-label" htmlFor={item.key}>{item.label}</label>
            {item.key === 'major' ? (
              <select id={item.key} name={item.key}
                value={student[item.key] ?? ''} onChange={handleChange}>
                <option value="">Select your major</option>
                {majors.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <input id={item.key} name={item.key} placeholder={item.placeholder ?? item.label}
                value={student[item.key] ?? ''} onChange={handleChange} />
            )}
          </div>
        ))}

        {student && (
          <button type="button" onClick={handleSave} className="student-info-save">
            Save
          </button>
        )}
        
        {error && student && <p className="student-info-error">{error}</p>}
        {message && <p className="student-info-message">{message}</p>}
      </div>

      <Link to="/" className="student-info-home">
        Home
      </Link>
    </main>
  )
}

export default StudentInformation
