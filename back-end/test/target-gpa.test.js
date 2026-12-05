import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import User from '../models/User.js'
import StudentCourse from '../models/StudentCourse.js'

chai.use(chaiHttp)
const expect = chai.expect

describe('POST /calculate-target-gpa', () => {
  let user
  let token
  let courses

  const realFindOne = User.findOne
  const realFind = StudentCourse.find

  beforeEach(() => {
    user = new User({
      email: 'student@nyu.edu',
      password: 'testpassword',
      major: 'Computer Science',
    })

    token = user.generateJWT()
    courses = [
      { courseCode: 'CSCI-UA 101', credits: 4, status: 'completed', grade: 'A' },
      { courseCode: 'CSCI-UA 102', credits: 4, status: 'completed', grade: 'B' },
      { courseCode: 'MATH-UA 102', credits: 4, status: 'completed', grade: 'A-' },
      { courseCode: 'CSCI-UA 310', credits: 4, status: 'in-progress', grade: null },
    ]

    User.findOne = query => ({
      exec: async () => String(query._id) === String(user._id) ? user : null
    })

    StudentCourse.find = query => ({
      exec: async () => {
        expect(String(query.userId)).to.equal(String(user._id))
        return courses
      }
    })
  })

  afterEach(() => {
    User.findOne = realFindOne
    StudentCourse.find = realFind
  })

  function calculate(data) {
    return request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send(data)
  }

  it('should calculate target GPA using student course records', async () => {
    const res = await calculate({ targetGPA: 3.64, futureCredits: 40 })

    expect(res).to.have.status(200)
    expect(res.body.requiredGPA).to.equal(3.67)
    expect(res.body.achievable).to.equal(true)
    expect(res.body.numA).to.equal(0)
    expect(res.body.numAMinus).to.equal(10)
  })

  it('should ignore GPA and credits sent by the client', async () => {
    const res = await calculate({
      currentGPA: 4,
      completedCredits: 100,
      targetGPA: 3.64,
      futureCredits: 40
    })

    expect(res).to.have.status(200)
    expect(res.body.requiredGPA).to.equal(3.67)
  })

  it('should identify an unachievable target GPA', async () => {
    const res = await calculate({ targetGPA: 4, futureCredits: 12 })

    expect(res).to.have.status(200)
    expect(res.body.achievable).to.equal(false)
  })

  it('should reject invalid inputs', async () => {
    for (const data of [
      { targetGPA: 3.7 },
      { targetGPA: 4.5, futureCredits: 12 },
      { targetGPA: 'hello', futureCredits: 12 },
      { targetGPA: 3.7, futureCredits: 0 },
      { targetGPA: 3.7, futureCredits: -4 },
    ]) {
      const res = await calculate(data)
      expect(res).to.have.status(400)
    }
  })

  it('should handle students with no courses', async () => {
    courses = []

    const res = await calculate({ targetGPA: 3.7, futureCredits: 16 })

    expect(res).to.have.status(200)
    expect(res.body.requiredGPA).to.equal(3.7)
  })

  it('should reject unauthenticated requests', async () => {
    const res = await request.execute(app)
      .post('/calculate-target-gpa')
      .send({ targetGPA: 3.7, futureCredits: 16 })

    expect(res).to.have.status(401)
  })

  it('should handle database errors', async () => {
    StudentCourse.find = () => ({
      exec: async () => {
        throw new Error('Database error')
      }
    })
    const res = await calculate({ targetGPA: 3.7, futureCredits: 16 })
    expect(res).to.have.status(500)
  })
})