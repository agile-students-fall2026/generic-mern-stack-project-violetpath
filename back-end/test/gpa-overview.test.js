import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import User from '../models/User.js'

chai.use(chaiHttp)
chai.should()

describe('GPA Overview Calculation API', () => {
  let fakeUser
  let token
  const realFindOne = User.findOne

  beforeEach(() => {
    fakeUser = new User({
      email: 'student@nyu.edu',
      password: 'testpassword',
      major: 'Computer Science',
    })

    token = fakeUser.generateJWT()

    // replace the database lookup with a fake user
    User.findOne = query => ({
      exec: async () => (
        String(query._id) === String(fakeUser._id)
          ? fakeUser
          : null
      ),
    })
  })

  afterEach(() => {
    User.findOne = realFindOne
  })

  it('should calculate GPA correctly', done => {
    request.execute(app)
      .post('/gpa-overview/calculate')
      .set('Authorization', `jwt ${token}`)
      .send({
        courses: [
          { credits: 4, gradePoint: 4.0, type: 'major' },
          { credits: 4, gradePoint: 3.0, type: 'minor' },
          { credits: 2, gradePoint: 3.7, type: 'other' }
        ]
      })
      .end((err, res) => {
        try {
          res.should.have.status(200)
          res.body.should.have.property('cumulativeGPA', 3.54)
          res.body.should.have.property('majorGPA', 4)
          res.body.should.have.property('minorGPA', 3)
          res.body.should.have.property('creditsTaken', 10)
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should reject invalid credits', done => {
    request.execute(app)
      .post('/gpa-overview/calculate')
      .set('Authorization', `jwt ${token}`)
      .send({
        courses: [
          { credits: 0, gradePoint: 4.0, type: 'major' }
        ]
      })
      .end((err, res) => {
        try {
          res.should.have.status(400)
          res.body.should.have.property('error', 'Invalid course information')
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should reject missing course data', done => {
    request.execute(app)
      .post('/gpa-overview/calculate')
      .set('Authorization', `jwt ${token}`)
      .send({})
      .end((err, res) => {
        try {
          res.should.have.status(400)
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should reject invalid grade points', done => {
    request.execute(app)
      .post('/gpa-overview/calculate')
      .set('Authorization', `jwt ${token}`)
      .send({
        courses: [
          { credits: 4, gradePoint: 5.0, type: 'major' }
        ]
      })
      .end((err, res) => {
        try {
          res.should.have.status(400)
          done()
        } catch (error) {
          done(error)
        }
      })
  })
})
