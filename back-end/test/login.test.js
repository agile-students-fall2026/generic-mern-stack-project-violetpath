import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import app from '../app.js'
import User from '../models/User.js'

chai.use(chaiHttp)
chai.should()

describe('POST /login', () => {
  // a fake user, as if it came from the database... the password is stored as a hash, like the real thing
  let fakeUser
  // the real User.findOne, saved so we can put it back after each test
  const realFindOne = User.findOne
  // set to true whenever the fake User.findOne is called
  let findOneCalled

  beforeEach(() => {
    findOneCalled = false
    fakeUser = new User({
      email: 'ab1234@nyu.edu',
      password: bcrypt.hashSync('Vp1234!', 10),
      major: 'Computer Science',
    })

    // replace the database lookup with a fake one: only ab1234@nyu.edu exists
    User.findOne = query => {
      findOneCalled = true
      return {
        exec: async () => (query.email === fakeUser.email ? fakeUser : null),
      }
    }
  })

  afterEach(() => {
    // put the real User.findOne back after each test
    User.findOne = realFindOne
  })

  // valid input
  it('should respond with 200 and a token when the email and password are correct', done => {
    request.execute(app)
      .post('/login')
      .send({ email: 'ab1234@nyu.edu', password: 'Vp1234!' })
      .end((err, res) => {
        res.should.have.status(200)
        res.body.should.be.a('object')
        res.body.should.have.property('message', 'Login Successful')
        res.body.should.have.property('email', 'ab1234@nyu.edu')
        res.body.should.have.property('token').that.is.a('string')
        // the token should be signed with our secret and contain the user's id
        const payload = jwt.verify(res.body.token, process.env.JWT_SECRET)
        payload.should.have.property('id', fakeUser._id.toString())
        done()
      })
  })

  // invalid input
  it('should respond with 400 when the email is missing', done => {
    request.execute(app)
      .post('/login')
      .send({ password: 'Abcde1!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Missing email or password')
        done()
      })
  })

  it('should respond with 400 when the password is missing', done => {
    request.execute(app)
      .post('/login')
      .send({ email: 'aq1234@nyu.edu' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Missing email or password')
        done()
      })
  })

  it('should respond with 401 when the email does not exist', done => {
    request.execute(app)
      .post('/login')
      .send({ email: 'nobody@nyu.edu', password: 'Abcde1!' })
      .end((err, res) => {
        res.should.have.status(401)
        res.body.should.have.property('error', 'Invalid email or password')
        res.body.should.not.have.property('token')
        done()
      })
  })

  it('should respond with 401 when the password is wrong', done => {
    request.execute(app)
      .post('/login')
      .send({ email: 'ab1234@nyu.edu', password: 'Wrongpass1!' })
      .end((err, res) => {
        res.should.have.status(401)
        res.body.should.have.property('error', 'Invalid email or password')
        res.body.should.not.have.property('token')
        done()
      })
  })

  it('should respond with 401 and not query the database when the email is an object (NoSQL injection)', done => {
    request.execute(app)
      .post('/login')
      .send({ email: { $gt: '' }, password: 'Vp1234!' })
      .end((err, res) => {
        res.should.have.status(401)
        findOneCalled.should.equal(false)
        done()
      })
  })

  it('should respond with 500 when the database fails', done => {
    // this time the fake lookup fails like a broken database
    User.findOne = () => ({
      exec: async () => {
        throw new Error('database is down')
      },
    })

    request.execute(app)
      .post('/login')
      .send({ email: 'ab1234@nyu.edu', password: 'Vp1234!' })
      .end((err, res) => {
        res.should.have.status(500)
        res.body.should.have.property('error', 'Error looking up user in database.')
        done()
      })
  })
})
