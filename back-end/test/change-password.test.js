import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import bcrypt from 'bcryptjs'
import app from '../app.js'
import User from '../models/User.js'

chai.use(chaiHttp)
chai.should()

describe('POST /change-password', () => {
  // a fake user, as if it came from the database... the password is stored as a hash, like the real thing
  let fakeUser
  let token
  // the real lookups, saved so we can put them back after each test
  const realFindOne = User.findOne
  const realFindById = User.findById
  // set to true whenever the fake user is saved
  let saveCalled

  beforeEach(() => {
    saveCalled = false
    fakeUser = new User({
      email: 'ab1234@nyu.edu',
      password: bcrypt.hashSync('Vp1234!', 10),
      major: 'Computer Science',
    })
    token = fakeUser.generateJWT()

    // Passport looks up the user from the token
    User.findOne = query => ({
      exec: async () => (String(query._id) === fakeUser._id.toString() ? fakeUser : null),
    })

    // the change password route looks up the signed-in user
    User.findById = id => ({
      exec: async () => (String(id) === fakeUser._id.toString() ? fakeUser : null),
    })

    fakeUser.save = async () => {
      saveCalled = true
      return fakeUser
    }
  })

  afterEach(() => {
    // put the real lookups back after each test
    User.findOne = realFindOne
    User.findById = realFindById
  })

  // valid input
  it('should respond with 200 when the current password is correct and the new password is valid', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Vp1234!', newPassword: 'Newpass1!' })
      .end((err, res) => {
        res.should.have.status(200)
        res.body.should.be.a('object')
        res.body.should.have.property('message', 'Password changed successfully')
        saveCalled.should.equal(true)
        fakeUser.password.should.equal('Newpass1!')
        done()
      })
  })

  // invalid input
  it('should respond with 401 when the user is not signed in', done => {
    request.execute(app)
      .post('/change-password')
      .send({ currentPassword: 'Vp1234!', newPassword: 'Newpass1!' })
      .end((err, res) => {
        res.should.have.status(401)
        saveCalled.should.equal(false)
        done()
      })
  })

  it('should respond with 400 when the current password is missing', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ newPassword: 'Newpass1!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Enter your current password and your new password')
        done()
      })
  })

  it('should respond with 400 when the new password is missing', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Vp1234!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Enter your current password and your new password')
        done()
      })
  })

  it('should respond with 400 when the current password is wrong', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Wrongpass1!', newPassword: 'Newpass1!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Current password is incorrect')
        saveCalled.should.equal(false)
        done()
      })
  })

  it('should respond with 400 when the new password is too short', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Vp1234!', newPassword: 'Ab1!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must be at least 6 characters long.')
        done()
      })
  })

  it('should respond with 400 when the new password has no number', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Vp1234!', newPassword: 'Abcdef!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one number')
        done()
      })
  })

  it('should respond with 400 when the new password has no upper case letter', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Vp1234!', newPassword: 'abcde1!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one upper case letter')
        done()
      })
  })

  it('should respond with 400 when the new password has no lower case letter', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Vp1234!', newPassword: 'ABCDE1!' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one lower case letter')
        done()
      })
  })

  it('should respond with 400 when the new password has no special character', done => {
    request.execute(app)
      .post('/change-password')
      .set('Authorization', `JWT ${token}`)
      .send({ currentPassword: 'Vp1234!', newPassword: 'Abcde12' })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property('error', 'Password must contain at least one special character')
        done()
      })
  })
})
