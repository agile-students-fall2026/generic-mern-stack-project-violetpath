import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import { calculateGraduationCheck } from '../gpaCalculator.js'
import { loadRequirementsForUser } from '../requirementsFromDB.js'
import {
  createTestUser,
  saveTestStudent,
  addTestCourses,
  deleteTestUser,
} from './helpers/test-user.js'

chai.use(chaiHttp)
chai.should()

describe('GET /degree/graduation', () => {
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
    expected = calculateGraduationCheck(requirements)

    response = await request.execute(app)
      .get('/degree/graduation')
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

  it('should return the graduation term', () => {
    response.body.term.should.equal('Spring 2027')
  })

  it('should return major and minor information', () => {
    response.body.major.should.equal(expected.major)
    response.body.minor.should.equal(expected.minor)
  })

  it('should return calculated total credits', () => {
    response.body.totalCredits.should.deep.equal(expected.totalCredits)
  })

  it('should return calculated credit groups', () => {
    response.body.groups.should.deep.equal(expected.groups)
  })

  it('should return calculated remaining credits', () => {
    response.body.totalCreditsLeft.should.equal(expected.totalCreditsLeft)
  })

  it('should return graduation credit eligibility', () => {
    response.body.eligibleByCredits.should.equal(expected.eligibleByCredits)
  })

  it('should use the same credits as the GPA API', async () => {
    const gpaResponse = await request.execute(app)
      .get('/degree-progress/gpa')
      .set('Authorization', `jwt ${token}`)

    gpaResponse.should.have.status(200)

    response.body.totalCredits.taken.should.equal(gpaResponse.body.creditsTaken)
    response.body.totalCredits.required.should.equal(gpaResponse.body.creditsRequired)
    response.body.totalCreditsLeft.should.equal(gpaResponse.body.creditsLeft)
    response.body.major.should.equal(gpaResponse.body.major)
    response.body.minor.should.equal(gpaResponse.body.minors.join(', ') || 'None')
  })
})