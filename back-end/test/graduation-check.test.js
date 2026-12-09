import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import fs from 'fs'
import app from '../app.js'
import {
  calculateGraduationCheck
} from '../gpaCalculator.js'
import { fakeStudent, tokenFor, useFakeDatabase, restoreModels } from './helpers/fake-data.js'

chai.use(chaiHttp)
chai.should()

// ranks course statuses so a completed course wins over an in-progress or not-started copy
function statusRank(status) {
  return { completed: 3, 'in-progress': 2, 'not-started': 1 }[status] ?? 0
}

// removes the id fields, which the database route does not return
function withoutIds(value) {
  return JSON.parse(JSON.stringify(value, (key, val) => (key === 'id' ? undefined : val)))
}

// turns the mock requirements into student course records, keeping one record per course
function allCourses(requirements) {
  return [
    ...requirements.major.groups.flatMap(group => group.courses),
    ...requirements.core.groups.flatMap(group => group.courses),
    ...requirements.generalElectives.courses,
    ...requirements.minorDetails.flatMap(minor => minor.courses),
  ]
    .map(course => ({ courseCode: course.code, status: course.status, grade: course.grade, credits: course.credits }))
    .sort((a, b) => statusRank(b.status) - statusRank(a.status))
    .filter((course, index, all) => all.findIndex(c => c.courseCode === course.courseCode) === index)
}

describe('GET /degree/graduation', () => {
  let response
  let expected
  let student

  before(async () => {
    const requirements = JSON.parse(
      fs.readFileSync(
        new URL('../mock-data/requirements.json', import.meta.url),
        'utf8'
      )
    )

    student = fakeStudent()
    useFakeDatabase(student, allCourses(requirements))

    expected = withoutIds(calculateGraduationCheck(requirements))

    response = await request.execute(app)
      .get('/degree/graduation')
      .set('Authorization', `jwt ${tokenFor(student)}`)
  })

  after(() => {
    restoreModels()
  })

  it('should respond with HTTP 200 and an object', () => {
    response.should.have.status(200)
    response.body.should.be.a('object')
  })

  it('should return the graduation term', () => {
    response.body.term.should.equal(
      student.expectedGraduation
    )
  })

  it('should return major and minor information', () => {
    response.body.major.should.equal(expected.major)
    response.body.minor.should.equal(expected.minor)
  })

  it('should return calculated total credits', () => {
    response.body.totalCredits.should.deep.equal(
      expected.totalCredits
    )
  })

  it('should return calculated credit groups', () => {
    response.body.groups.should.deep.equal(
      expected.groups
    )
  })

  it('should return calculated remaining credits', () => {
    response.body.totalCreditsLeft.should.equal(
      expected.totalCreditsLeft
    )
  })

  it('should return graduation credit eligibility', () => {
    response.body.eligibleByCredits.should.equal(
      expected.eligibleByCredits
    )
  })

  it('should use the same credits as the GPA API', async () => {
    const gpaResponse = await request.execute(app)
      .get('/degree-progress/gpa')
      .set('Authorization', `jwt ${tokenFor(student)}`)

    gpaResponse.should.have.status(200)

    response.body.totalCredits.taken.should.equal(
      gpaResponse.body.creditsTaken
    )

    response.body.totalCredits.required.should.equal(
      gpaResponse.body.creditsRequired
    )

    response.body.totalCreditsLeft.should.equal(
      gpaResponse.body.creditsLeft
    )

    response.body.major.should.equal(
      gpaResponse.body.major
    )

    response.body.minor.should.equal(
      gpaResponse.body.minors.join(', ') || 'None'
    )
  })
})