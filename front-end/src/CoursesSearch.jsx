
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './CoursesSearch.css'
import api from '../api'

function CoursesSearch() {
  const [courses, setCourses] = useState([])
  const [search, setSearch] = useState('')
  const [keyword, setKeyword] = useState('')
  const [school, setSchool] = useState('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [studentCourses, setStudentCourses] = useState([])
  const [studentCoursesError, setStudentCoursesError] = useState('')
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [courseForm, setCourseForm] = useState({
    credits: 4,
    term: 'Fall 2026',
    status: 'in-progress',
    grade: ''
  })
  const [savingCourse, setSavingCourse] = useState(false)
  const [courseFormError, setCourseFormError] = useState('')

  useEffect(() => {
    api.get('/api/courses')
      .then(response => setCourses(response.data))
      .catch(() => setError('Could not load courses'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    api.get('/student-courses')
      .then(response => setStudentCourses(response.data))
      .catch(() => setStudentCoursesError('Could not load your courses'))
  }, [])

  const results = courses.filter((course) => {
    const text = `${course.code} ${course.name} ${course.description}`.toLowerCase()
    const matchesSearch = text.includes(keyword.toLowerCase())
    const matchesSchool = school === 'All' || course.school === school

    return matchesSearch && matchesSchool
  })

  function handleSearch(e) {
    e.preventDefault()
    setKeyword(search.trim())
  }

  function openCourseForm(course) {
    const existing = studentCourses.find(
      item => item.courseCode === course.code
    )

    setSelectedCourse(course)
    setCourseForm({
      credits: existing?.credits ?? 4,
      term: existing?.term ?? 'Fall 2026',
      status: existing?.status ?? 'in-progress',
      grade: existing?.grade ?? ''
    })
    setCourseFormError('')
  }

  async function saveCourse(event) {
    event.preventDefault()

    if (!selectedCourse || savingCourse) return

    const existing = studentCourses.find(
      item => item.courseCode === selectedCourse.code
    )

    const data = {
      term: courseForm.term.trim(),
      status: courseForm.status,
      grade: courseForm.status === 'completed' ? courseForm.grade : null
    }

    setSavingCourse(true)
    setCourseFormError('')

    try {
      if (existing) {
        await api.patch(`/student-courses/${existing.id}`, data)
      } else {
        await api.post('/student-courses', {
          courseCode: selectedCourse.code,
          credits: Number(courseForm.credits),
          ...data
        })
      }

      const response = await api.get('/student-courses')
      setStudentCourses(response.data)
      setStudentCoursesError('')
      setSelectedCourse(null)
    } catch (err) {
      setCourseFormError(
        err.response?.data?.error || 'Could not save course'
      )
    } finally {
      setSavingCourse(false)
    }
  }

  return (
    <main className="courses-page">
      <div className="courses-logo">VioletPath</div>

      <h1>Courses</h1>

      <form className="courses-search" onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Search for Courses"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="submit">Search</button>
      </form>

      <select
        className="courses-filter"
        value={school}
        onChange={(e) => setSchool(e.target.value)}
      >
        <option value="All">All Schools</option>
        <option value="College of Arts and Science">
          College of Arts and Science
        </option>
        <option value="Tandon School of Engineering">
          Tandon School of Engineering
        </option>
      </select>

      {studentCoursesError && <p>{studentCoursesError}</p>}

      <div className="courses-results">
        {loading ? (
          <p>Loading courses...</p>
        ) : error ? (
          <p>{error}</p>
        ) : results.length === 0 ? (
          <p>No courses found.</p>
        ) : (
          results.map((course) => (
            <div className="course-card" key={course.code}>
              <h3>{course.code} - {course.name}</h3>
              <p><strong>Academic Career:</strong> {course.career}</p>
              <p><strong>School:</strong> {course.school}</p>
              <p><strong>Instruction List (In-person/online):</strong> {course.format}</p>
              <p><strong>Course Description:</strong> {course.description}</p>
              <p><strong>Course Prerequisite:</strong> {course.prerequisite}</p>

              <button
                type="button"
                onClick={() => openCourseForm(course)}
                disabled={savingCourse || Boolean(studentCoursesError)}
              >
                {studentCourses.some(
                  item => item.courseCode === course.code
                ) ? 'Edit' : 'Add'}
              </button>

              {selectedCourse?.code === course.code && (
                <form
                  className="course-edit-form"
                  onSubmit={saveCourse}
                >
                  <h4>Manage {course.code}</h4>

                  {!studentCourses.some(
                    item => item.courseCode === course.code
                  ) && (
                    <label>
                      Credits
                      <input
                        type="number"
                        min="0.5"
                        step="any"
                        value={courseForm.credits}
                        onChange={(e) => setCourseForm({
                          ...courseForm,
                          credits: e.target.value
                        })}
                        required
                      />
                    </label>
                  )}

                  <label>
                    Term
                    <input
                      type="text"
                      placeholder="Fall 2026"
                      pattern="(Spring|Summer|Fall) [0-9]{4}"
                      title="Example: Fall 2026"
                      value={courseForm.term}
                      onChange={(e) => setCourseForm({
                        ...courseForm,
                        term: e.target.value
                      })}
                      required
                    />
                  </label>

                  <label>
                    Status
                    <select
                      value={courseForm.status}
                      onChange={(e) => setCourseForm({
                        ...courseForm,
                        status: e.target.value
                      })}
                    >
                      <option value="not-started">Not Started</option>
                      <option value="in-progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </label>

                  {courseForm.status === 'completed' && (
                    <label>
                      Grade
                      <select
                        value={courseForm.grade}
                        onChange={(e) => setCourseForm({
                          ...courseForm,
                          grade: e.target.value
                        })}
                        required
                      >
                        <option value="">Select Grade</option>
                        {[
                          'A', 'A-', 'B+', 'B', 'B-',
                          'C+', 'C', 'C-', 'D', 'F'
                        ].map(grade => (
                          <option key={grade} value={grade}>
                            {grade}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {courseFormError && (
                    <p>{courseFormError}</p>
                  )}
                  <div className="course-edit-actions">
                    <button type="submit" disabled={savingCourse}>
                      {savingCourse ? 'Saving...' : 'Save Course'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCourse(null)
                        setCourseFormError('')
                      }}
                      disabled={savingCourse}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))
        )}
      </div>

      <Link to="/" className="courses-home">Home</Link>
    </main>
  )
}

export default CoursesSearch
