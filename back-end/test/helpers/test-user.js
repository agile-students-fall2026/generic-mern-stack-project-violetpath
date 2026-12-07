import { request } from 'chai-http'
import app from '../../app.js'
import User from '../../models/User.js'
import Student from '../../models/Student.js'
import StudentCourse from '../../models/StudentCourse.js'

// create a test user directly in the database, and return it with a login token
export async function createTestUser() {
  const email = `test${Date.now()}${Math.floor(Math.random() * 1000)}@nyu.edu`
  const user = await User.create({
    email,
    password: 'Test1234!',
    major: 'Computer Science',
  })

  return { user, token: user.generateJWT() }
}

// save the test user's student profile through the real PUT route
export async function saveTestStudent(token) {
  const res = await request.execute(app)
    .put('/student-information')
    .set('Authorization', `jwt ${token}`)
    .send({
      firstName: 'Test',
      middleName: 'None',
      lastName: 'Student',
      studentId: 'test0001',
      universityId: 'N12345678',
      major: 'Computer Science',
      minor: 'Math',
      expectedGraduation: 'Spring 2027',
    })

  if (res.status !== 200) {
    throw new Error(`Saving test student failed: ${res.status} ${JSON.stringify(res.body)}`)
  }
}

// save course records for the test user, such as [{ courseCode, status, grade }]
export async function addTestCourses(user, courses) {
  await StudentCourse.insertMany(
    courses.map(course => ({
      userId: user._id,
      courseCode: course.courseCode,
      status: course.status,
      grade: course.grade ?? null,
    }))
  )
}

// delete everything saved for a test user, so the database does not fill up
export async function deleteTestUser(user) {
  await StudentCourse.deleteMany({ userId: user._id }).exec()
  await Student.deleteMany({ userId: user._id }).exec()
  await User.deleteOne({ _id: user._id }).exec()
}