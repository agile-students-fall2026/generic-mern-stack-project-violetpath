import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import User from '../models/User.js'

chai.use(chaiHttp)
chai.should()

describe('POST /calculate-target-gpa', () => {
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

  it('should calculate the required GPA correctly', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 3.5,
        targetGPA: 3.7,
        completedCredits: 60,
        futureCredits: 30
      })
      .end((err, res) => {
        try {
          res.should.have.status(200)
          res.body.should.be.a('object')
          res.body.should.have.property('requiredGPA', 4.1)
          res.body.should.have.property('achievable', false)
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should return true for an achievable target GPA', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 3.0,
        targetGPA: 3.5,
        completedCredits: 60,
        futureCredits: 60
      })
      .end((err, res) => {
        try {
          res.should.have.status(200)
          res.body.should.have.property('requiredGPA', 4)
          res.body.should.have.property('achievable', true)
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should return 400 when a required field is missing', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 3.5,
        targetGPA: 3.7,
        completedCredits: 60
      })
      .end((err, res) => {
        try {
          res.should.have.status(400)
          res.body.should.have.property('error')
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should return 400 when GPA is greater than 4', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 4.5,
        targetGPA: 3.7,
        completedCredits: 60,
        futureCredits: 30
      })
      .end((err, res) => {
        try {
          res.should.have.status(400)
          res.body.should.have.property('error')
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should return 400 for a non-numeric GPA', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 'hello',
        targetGPA: 3.7,
        completedCredits: 60,
        futureCredits: 30
      })
      .end((err, res) => {
        try {
          res.should.have.status(400)
          res.body.should.have.property('error')
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should return 400 when future credits are zero', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 3.5,
        targetGPA: 3.7,
        completedCredits: 60,
        futureCredits: 0
      })
      .end((err, res) => {
        try {
          res.should.have.status(400)
          res.body.should.have.property('error')
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should return 400 for negative credits', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 3.5,
        targetGPA: 3.7,
        completedCredits: -10,
        futureCredits: 30
      })
      .end((err, res) => {
        try {
          res.should.have.status(400)
          res.body.should.have.property('error')
          done()
        } catch (error) {
          done(error)
        }
      })
  })

  it('should calculate the number of A and A- grades needed', done => {
    request.execute(app)
      .post('/calculate-target-gpa')
      .set('Authorization', `jwt ${token}`)
      .send({
        currentGPA: 3.5,
        targetGPA: 3.6,
        completedCredits: 32,
        futureCredits: 16
      })
      .end((err, res) => {
        try {
          res.should.have.status(200)
          res.body.should.have.property('requiredGPA', 3.8)
          res.body.should.have.property('numA', 2)
          res.body.should.have.property('numAMinus', 2)
          done()
        } catch (error) {
          done(error)
        }
      })
  })
})