import Major from '../models/Major.js'
import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import jwt from 'jsonwebtoken'
import app from '../app.js'
import User from '../models/User.js'

chai.use(chaiHttp)
const { expect } = chai

describe('Student Information API', () => {
  const realFindOne = User.findOne
  const realSave = User.prototype.save
  const realMajorExists = Major.exists

  let users
  let saveCount
  let firstUser
  let secondUser

  const createToken = user => {
    return jwt.sign({
      id: user._id.toString(),
      exp: Math.floor(Date.now() / 1000) + 3600
    }, process.env.JWT_SECRET)
  }

  const sendRequest = (method, token, data) => {
    return new Promise((resolve, reject) => {
      const req = request.execute(app)[method]('/student-information')

      if (token) {
        req.set('Authorization', `JWT ${token}`)
      }

      if (data !== undefined) {
        req.send(data)
      }

      req.end((err, res) => {
        if (res) {
          resolve(res)
        } else {
          reject(err)
        }
      })
    })
  }

  const validStudent = {
    firstName: 'Demo',
    middleName: 'None',
    lastName: 'Student',
    studentId: 'demo0001',
    universityId: 'N00000001',
    major: 'Computer Science',
    minor: 'None',
    expectedGraduation: 'Spring 2027'
  }

  beforeEach(() => {
    saveCount = 0
    Major.exists = async query => query.name === 'Computer Science'

    firstUser = new User({
      email: 'first@example.com',
      password: 'testpassword',
      ...validStudent
    })

    secondUser = new User({
      email: 'second@example.com',
      password: 'testpassword',
      ...validStudent,
      firstName: 'Second',
      universityId: 'N00000002'
    })

    users = new Map([
      [firstUser._id.toString(), firstUser.toObject()],
      [secondUser._id.toString(), secondUser.toObject()]
    ])

    User.findOne = query => ({
      exec: async () => {
        const data = users.get(String(query._id))
        return data ? new User(data) : null
      }
    })

    User.prototype.save = async function () {
      saveCount++
      users.set(this._id.toString(), this.toObject())
      return this
    }
  })

  afterEach(() => {
    User.findOne = realFindOne
    User.prototype.save = realSave
  })

  it('should reject GET requests without a token', async () => {
    const res = await sendRequest('get')
    expect(res.status).to.equal(401)
  })

  it('should reject PUT requests without a token', async () => {
    const res = await sendRequest('put', undefined, validStudent)
    expect(res.status).to.equal(401)
    expect(saveCount).to.equal(0)
  })

  it('should return the current student information', async () => {
    const res = await sendRequest('get', createToken(firstUser))

    expect(res.status).to.equal(200)
    expect(res.body.firstName).to.equal('Demo')
    expect(res.body.lastName).to.equal('Student')
    expect(res.body.major).to.equal('Computer Science')
    expect(res.body.expectedGraduation).to.equal('Spring 2027')
    expect(res.body).not.to.have.property('password')
    expect(res.body).not.to.have.property('token')
  })

  it('should save valid student information', async () => {
    const updatedStudent = {
      ...validStudent,
      firstName: 'Updated'
    }

    const res = await sendRequest(
      'put',
      createToken(firstUser),
      updatedStudent
    )

    expect(res.status).to.equal(200)
    expect(res.body.message).to.equal('Student information saved')
    expect(res.body.student.firstName).to.equal('Updated')
    expect(saveCount).to.equal(1)
  })

  it('should return updated information after saving', async () => {
    const token = createToken(firstUser)

    const updatedStudent = {
      ...validStudent,
      firstName: 'Updated'
    }

    await sendRequest('put', token, updatedStudent)
    const res = await sendRequest('get', token)

    expect(res.status).to.equal(200)
    expect(res.body.firstName).to.equal('Updated')
  })

  it('should reject incomplete student information', async () => {
    const res = await sendRequest(
      'put',
      createToken(firstUser),
      { firstName: 'Demo' }
    )

    expect(res.status).to.equal(400)
    expect(saveCount).to.equal(0)
  })

  it('should reject invalid student IDs', async () => {
    const res = await sendRequest(
      'put',
      createToken(firstUser),
      {
        ...validStudent,
        studentId: '123'
      }
    )

    expect(res.status).to.equal(400)
    expect(saveCount).to.equal(0)
  })

  it('should keep different users information separate', async () => {
    const firstToken = createToken(firstUser)
    const secondToken = createToken(secondUser)

    await sendRequest('put', firstToken, {
      ...validStudent,
      firstName: 'Updated'
    })

    const firstRes = await sendRequest('get', firstToken)
    const secondRes = await sendRequest('get', secondToken)

    expect(firstRes.status).to.equal(200)
    expect(secondRes.status).to.equal(200)
    expect(firstRes.body.firstName).to.equal('Updated')
    expect(secondRes.body.firstName).to.equal('Second')
  })
})
