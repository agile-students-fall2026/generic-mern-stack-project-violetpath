import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import { calculateDegreeRequirements } from '../gpaCalculator.js'
import { loadRequirementsForUser } from '../requirementsFromDB.js'
import {
  createTestUser,
  saveTestStudent,
  addTestCourses,
  deleteTestUser,
} from './helpers/test-user.js'

chai.use(chaiHttp)
chai.should()

describe('GET /degree/requirements', () => {
  let testUser
  let token
  let response
  let expected

  before(async function () {
    this.timeout(20000)
    const created = await createTestUser()
    testUser = created.user
    token = created.token

    await saveTestStudent(token)
    await addTestCourses(testUser, [
      { courseCode: 'CSCI-UA 2', status: 'completed', grade: 'A' },
      { courseCode: 'CSCI-UA 101', status: 'completed', grade: 'A-' },
      { courseCode: 'CSCI-UA 102', status: 'in-progress' },
      { courseCode: 'MATH-UA 102', status: 'completed', grade: 'B+' },
      { courseCode: 'MATH-UA 122', status: 'completed', grade: 'A-' },
      { courseCode: 'CORE-UA 500', status: 'in-progress' },
      { courseCode: 'PSYCH-UA 32', status: 'in-progress' },
    ])

    const requirements = await loadRequirementsForUser(testUser._id)
    expected = calculateDegreeRequirements(requirements)

    response = await request.execute(app)
      .get('/degree/requirements')
      .set('Authorization', `jwt ${token}`)
  })

  after(async function () {
    this.timeout(20000)
    await deleteTestUser(testUser)
  })

  it('should respond with HTTP 200 and an object', () => {
    response.should.have.status(200)
    response.body.should.be.a('object')
  })

  it('should return major information', () => {
    response.body.major.name.should.equal(expected.major.name)
  })

  it('should return calculated major credits', () => {
    response.body.major.creditsTaken.should.equal(expected.major.creditsTaken)
    response.body.major.creditsLeft.should.equal(expected.major.creditsLeft)
  })

  it('should return major course groups', () => {
    response.body.major.groups.should.deep.equal(expected.major.groups)
  })

  it('should return valid course status', () => {
    const statuses = ['completed', 'in-progress', 'not-started']

    for (const group of response.body.major.groups) {
      for (const course of group.courses) {
        statuses.should.include(course.status)
        course.code.should.be.a('string')
        course.title.should.be.a('string')
        course.credits.should.be.a('number')
      }
    }
  })

  it('should return the list of minors', () => {
    response.body.minors.should.deep.equal(expected.minors)
  })

  it('should return calculated minor details', () => {
    response.body.minorDetails.should.deep.equal(expected.minorDetails)
  })

  it('should return calculated major GPA', () => {
    chai.expect(response.body.major.gpa).to.equal(expected.major.gpa)
  })

  it('should return core curriculum information', () => {
    response.body.core.should.deep.equal(expected.core)
  })

  it('should return general elective information', () => {
    response.body.generalElectives.should.deep.equal(expected.generalElectives)
  })
})