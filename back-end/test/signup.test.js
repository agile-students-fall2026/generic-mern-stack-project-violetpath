import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import jwt from 'jsonwebtoken'
import app from '../app.js'
import User from '../models/User.js'
import Major from '../models/Major.js'

chai.use(chaiHttp)
chai.should()

describe('POST /signup', () => {
  // the real database functions, saved so we can put them back after each test
  const realFindOne = User.findOne
  const realSave = User.prototype.save
  const realMajorExists = Major.exists

  // the users that the fake save() "stored" during a test
  let savedUsers

  beforeEach(() => {
    savedUsers = []

    // fake major lookup: only these majors exist
    const majors = ['Computer Science', 'Physics']
    Major.exists = async query => (majors.includes(query.name) ? { _id: 'fake-id' } : null)

    // fake user lookup: only ab1234@nyu.edu already has an account
    User.findOne = query => ({
      exec: async () => (query.email === 'ab1234@nyu.edu' ? new User({ email: 'ab1234@nyu.edu', password: 'x', major: 'Physics' }) : null),
    })

    // fake save: remember the user instead of writing to the database
    User.prototype.save = async function () {
      savedUsers.push(this)
      return this
    }
  })

  afterEach(() => {
    // put the real database functions back after each test
    User.findOne = realFindOne
    User.prototype.save = realSave
    Major.exists = realMajorExists
  })

  // valid input
  it('should respond with 200 and a token when all fields are valid', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcde1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(200) // use should to make BDD-style assertions
        res.body.should.be.a('object') // our route sends back an object
        res.body.should.have.property('message', 'Signup Successful') // a way to check the exact value of a property of the response object
        res.body.should.have.property('email', 'newstudent@nyu.edu')
        res.body.should.have.property('token').that.is.a('string')
        // the token should be signed with our secret and belong to the new user
        const payload = jwt.verify(res.body.token, process.env.JWT_SECRET)
        payload.should.have.property('email', 'newstudent@nyu.edu')
        // the user should have been saved once, with the right major
        savedUsers.should.have.lengthOf(1)
        savedUsers[0].major.should.equal('Computer Science')
        done() // resolve the Promise that these tests create so mocha can move on
      })
  })

  // invalid input
  it('should respond with 400 when a field is missing', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcde1!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'All fields are required')
        savedUsers.should.have.lengthOf(0)
        done()
      })
  })

  it('should respond with 409 when the email already exists', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'ab1234@nyu.edu', password: 'Abcde1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(409)
        res.body.should.have.property('error', 'An account already exists with this email address')
        savedUsers.should.have.lengthOf(0)
        done()
      })
  })

  it('should respond with 409 when two signups with the same email happen at the same time', done => {
    // the email check passes, but the database's unique index rejects the save
    User.prototype.save = async () => {
      const err = new Error('E11000 duplicate key error')
      err.code = 11000
      throw err
    }

    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcde1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(409)
        res.body.should.have.property('error', 'An account already exists with this email address')
        done()
      })
  })

  it('should respond with 400 when the email is not an NYU email', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'student@gmail.com', password: 'Abcde1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Your email should be a NYU email address')
        done()
      })
  })

  it('should respond with 400 when the password is too short', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Ab1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must be at least 6 characters long.')
        done()
      })
  })

  it('should respond with 400 when the password has no number', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcdef!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one number')
        done()
      })
  })

  it('should respond with 400 when the password has no upper case letter', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'abcde1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one upper case letter')
        done()
      })
  })

  it('should respond with 400 when the password has no lower case letter', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'ABCDE1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one lower case letter')
        done()
      })
  })

  it('should respond with 400 when the password has no special character', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcde12', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one special character')
        done()
      })
  })

  it('should respond with 400 when the major is not in the database', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcde1!', major: 'Wizardry' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Unknown major')
        savedUsers.should.have.lengthOf(0)
        done()
      })
  })

  it('should respond with 400 when the major is an object (NoSQL injection)', done => {
    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcde1!', major: { $ne: null } })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Unknown major')
        savedUsers.should.have.lengthOf(0)
        done()
      })
  })

  it('should respond with 500 when the database fails', done => {
    // this time the fake save fails like a broken database
    User.prototype.save = async () => {
      throw new Error('database is down')
    }

    request.execute(app)
      .post('/signup')
      .send({ email: 'newstudent@nyu.edu', password: 'Abcde1!', major: 'Computer Science' })
      .end((err, res) => {
        res.should.have.status(500)
        res.body.should.have.property('error', 'Error saving user to database.')
        done()
      })
  })
})
