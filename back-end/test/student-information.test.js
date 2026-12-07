import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import {
  createTestUser,
  saveTestStudent,
  deleteTestUser,
} from './helpers/test-user.js'

chai.use(chaiHttp)
chai.should()

describe('Student Information API', () => {
  let testUser
  let token

  before(async function () {
    this.timeout(20000)
    const created = await createTestUser()
    testUser = created.user
    token = created.token
    await saveTestStudent(token)
  })

  after(async function () {
    this.timeout(20000)
    await deleteTestUser(testUser)
  })

  it('should return student information', async () => {
    const res = await request.execute(app)
      .get('/student-information')
      .set('Authorization', `jwt ${token}`)

    res.should.have.status(200)
    res.body.should.have.property('firstName')
    res.body.should.have.property('lastName')
    res.body.should.have.property('major')
    res.body.should.have.property('expectedGraduation')
  })

  it('should save valid student information', async () => {
    const getRes = await request.execute(app)
      .get('/student-information')
      .set('Authorization', `jwt ${token}`)

    const result = await request.execute(app)
      .put('/student-information')
      .set('Authorization', `jwt ${token}`)
      .send(getRes.body)

    result.should.have.status(200)
    result.body.should.have.property('student')
  })

  it('should reject incomplete student information', async () => {
    const res = await request.execute(app)
      .put('/student-information')
      .set('Authorization', `jwt ${token}`)
      .send({ firstName: 'Demo' })

    res.should.have.status(400)
  })
})