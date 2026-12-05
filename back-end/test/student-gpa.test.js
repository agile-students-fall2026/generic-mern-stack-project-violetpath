import * as chai from 'chai'
import { expect } from 'chai'
import chaiHttp, { request } from 'chai-http'
import mongoose from 'mongoose'
import app from '../app.js'
import User from '../models/User.js'
import StudentCourse from '../models/StudentCourse.js'
import DegreeRequirement from '../models/DegreeRequirement.js'

chai.use(chaiHttp)

describe('Student GPA MongoDB API', function () {
  let originalUserFindOne
  let originalCourseFind
  let originalRequirementFindOne
  let studentA
  let studentB
  let studentC

  beforeEach(function () {
    originalUserFindOne = User.findOne
    originalCourseFind = StudentCourse.find
    originalRequirementFindOne = DegreeRequirement.findOne

    studentA = new User({
      _id: new mongoose.Types.ObjectId(),
      email: 'student-a@example.com',
      major: 'Computer Science',
      minor: 'Math',
    })

    studentB = new User({
      _id: new mongoose.Types.ObjectId(),
      email: 'student-b@example.com',
      major: 'Computer Science',
      minor: 'None',
    })

    studentC = new User({
      _id: new mongoose.Types.ObjectId(),
      email: 'student-c@example.com',
      major: 'Computer Science',
      minor: 'None',
    })

    const users = [studentA, studentB, studentC]

    User.findOne = query => ({
      exec: async () => users.find(
        user => String(user._id) === String(query._id)
      ) || null,
    })

    const courses = [
      {
        userId: studentA._id,
        courseCode: 'CSCI-UA 101',
        credits: 4,
        status: 'completed',
        grade: 'A',
      },
      {
        userId: studentA._id,
        courseCode: 'CSCI-UA 102',
        credits: 4,
        status: 'completed',
        grade: 'B',
      },
      {
        userId: studentA._id,
        courseCode: 'MATH-UA 121',
        credits: 4,
        status: 'completed',
        grade: 'A',
      },
      {
        userId: studentB._id,
        courseCode: 'CSCI-UA 101',
        credits: 4,
        status: 'completed',
        grade: 'B',
      },
      {
        userId: studentB._id,
        courseCode: 'CSCI-UA 102',
        credits: 4,
        status: 'completed',
        grade: 'C',
      },
    ]

    StudentCourse.find = query => ({
      exec: async () => courses.filter(
        course => String(course.userId) === String(query.userId)
      ),
    })

    const requirements = [
      {
        program: 'major',
        name: 'Computer Science',
        groups: [
          {
            name: 'Computer Science Courses',
            courses: [
              { code: 'CSCI-UA 101' },
              { code: 'CSCI-UA 102' },
            ],
          },
        ],
      },
      {
        program: 'minor',
        name: 'Math',
        groups: [
          {
            name: 'Mathematics Courses',
            courses: [
              { code: 'MATH-UA 121' },
            ],
          },
        ],
      },
    ]

    DegreeRequirement.findOne = query => ({
      exec: async () => requirements.find(
        requirement =>
          requirement.program === query.program &&
          requirement.name === query.name
      ) || null,
    })
  })

  afterEach(function () {
    User.findOne = originalUserFindOne
    StudentCourse.find = originalCourseFind
    DegreeRequirement.findOne = originalRequirementFindOne
  })

  it('should calculate cumulative, major and minor GPA', async function () {
    const res = await request.execute(app)
      .get('/degree-progress/gpa')
      .set('Authorization', `jwt ${studentA.generateJWT()}`)

    expect(res).to.have.status(200)
    expect(res.body.cumulativeGPA).to.equal(3.667)
    expect(res.body.majorGPA).to.equal(3.5)
    expect(res.body.minorGPA).to.equal(4)
    expect(res.body.creditsTaken).to.equal(12)
    expect(res.body.gpaCredits).to.equal(12)
    expect(res.body.major).to.equal('Computer Science')
    expect(res.body.minors).to.deep.equal(['Math'])
  })

  it('should return GPA only for the logged-in student', async function () {
    const res = await request.execute(app)
      .get('/degree-progress/gpa')
      .set('Authorization', `jwt ${studentB.generateJWT()}`)

    expect(res).to.have.status(200)
    expect(res.body.cumulativeGPA).to.equal(2.5)
    expect(res.body.majorGPA).to.equal(2.5)
    expect(res.body.minorGPA).to.equal(null)
    expect(res.body.creditsTaken).to.equal(8)
    expect(res.body.minors).to.deep.equal([])
  })

  it('should handle students with no course records', async function () {
    const res = await request.execute(app)
      .get('/degree-progress/gpa')
      .set('Authorization', `jwt ${studentC.generateJWT()}`)

    expect(res).to.have.status(200)
    expect(res.body.cumulativeGPA).to.equal(null)
    expect(res.body.majorGPA).to.equal(null)
    expect(res.body.creditsTaken).to.equal(0)
    expect(res.body.creditsLeft).to.equal(128)
    expect(res.body.gpaCredits).to.equal(0)
  })

  it('should reject unauthenticated requests', async function () {
    const res = await request.execute(app)
      .get('/degree-progress/gpa')

    expect(res).to.have.status(401)
  })

  it('should handle database errors', async function () {
    StudentCourse.find = () => ({
      exec: async () => {
        throw new Error('Database error')
      },
    })

    const res = await request.execute(app)
      .get('/degree-progress/gpa')
      .set('Authorization', `jwt ${studentA.generateJWT()}`)

    expect(res).to.have.status(500)
    expect(res.body.error).to.equal(
      'Error looking up student GPA in database'
    )
  })
})