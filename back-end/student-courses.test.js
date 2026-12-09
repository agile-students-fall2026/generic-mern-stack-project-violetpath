
import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import jwt from 'jsonwebtoken'
import app from '../app.js'
import User from '../models/User.js'
import Course from '../models/Course.js'
import StudentCourse from '../models/StudentCourse.js'

chai.use(chaiHttp)
const { expect } = chai

describe('Student Courses API', () => {
  const realUserFindOne = User.findOne
  const realCourseFindOne = Course.findOne
  const realStudentCourseFind = StudentCourse.find
  const realStudentCourseFindOne = StudentCourse.findOne
  const realStudentCourseCreate = StudentCourse.create

  let firstUser
  let secondUser
  let firstToken
  let secondToken
  let courses
  let createdCourse
  let saveCalled

  const sendRequest = (method, url, token, body) => {
    return new Promise((resolve, reject) => {
      const req = request.execute(app)[method](url)

      if (token) {
        req.set('Authorization', `JWT ${token}`)
      }

      if (body !== undefined) {
        req.send(body)
      }

      req.end((err, res) => {
        if (res) resolve(res)
        else reject(err)
      })
    })
  }

  const validCourse = {
    courseCode: 'CSCI-UA 102',
    credits: 4,
    term: 'Fall 2026',
    status: 'completed',
    grade: 'A'
  }

  beforeEach(() => {
    saveCalled = 0
    createdCourse = null

    firstUser = new User({
      email: 'first@example.com',
      password: 'testpassword',
      major: 'Computer Science'
    })

    secondUser = new User({
      email: 'second@example.com',
      password: 'testpassword',
      major: 'Computer Science'
    })

    const makeToken = user => jwt.sign({
      id: user._id.toString(),
      exp: Math.floor(Date.now() / 1000) + 3600
    }, process.env.JWT_SECRET)

    firstToken = makeToken(firstUser)
    secondToken = makeToken(secondUser)

    const existingCourse = new StudentCourse({
      userId: firstUser._id,
      courseCode: 'CSCI-UA 101',
      credits: 4,
      term: 'Fall 2026',
      status: 'completed',
      grade: 'A'
    })

    existingCourse.save = async () => {
      saveCalled++
      return existingCourse
    }

    courses = [existingCourse]

    User.findOne = query => ({
      exec: async () => {
        const id = String(query._id)

        if (id === firstUser._id.toString()) return firstUser
        if (id === secondUser._id.toString()) return secondUser

        return null
      }
    })

    Course.findOne = query => ({
      exec: async () => {
        const codes = ['CSCI-UA 101', 'CSCI-UA 102']
        return codes.includes(query.code)
          ? { code: query.code }
          : null
      }
    })

    StudentCourse.find = query => ({
      exec: async () => courses.filter(
        course => String(course.userId) === String(query.userId)
      )
    })

    StudentCourse.findOne = query => ({
      exec: async () => courses.find(course => {
        if (String(course.userId) !== String(query.userId)) {
          return false
        }

        if (query._id !== undefined) {
          return String(course._id) === String(query._id)
        }

        return course.courseCode === query.courseCode
      }) || null
    })

    StudentCourse.create = async data => {
      createdCourse = data
      const course = new StudentCourse(data)
      courses.push(course)
      return course
    }
  })

  afterEach(() => {
    User.findOne = realUserFindOne
    Course.findOne = realCourseFindOne
    StudentCourse.find = realStudentCourseFind
    StudentCourse.findOne = realStudentCourseFindOne
    StudentCourse.create = realStudentCourseCreate
  })

  describe('GET /student-courses', () => {
    it('should reject requests without login', async () => {
      const res = await sendRequest('get', '/student-courses')
      expect(res.status).to.equal(401)
    })

    it('should return the logged-in user courses', async () => {
      const res = await sendRequest('get', '/student-courses', firstToken)

      expect(res.status).to.equal(200)
      expect(res.body).to.be.an('array')
      expect(res.body).to.have.lengthOf(1)
      expect(res.body[0].courseCode).to.equal('CSCI-UA 101')
      expect(res.body[0].grade).to.equal('A')
    })

    it('should keep different users courses separate', async () => {
      const res = await sendRequest('get', '/student-courses', secondToken)

      expect(res.status).to.equal(200)
      expect(res.body).to.have.lengthOf(0)
    })
  })

  describe('POST /student-courses', () => {
    it('should reject requests without login', async () => {
      const res = await sendRequest(
        'post', '/student-courses', null, validCourse
      )

      expect(res.status).to.equal(401)
    })

    it('should add a course for the logged-in user', async () => {
      const res = await sendRequest(
        'post', '/student-courses', firstToken, validCourse
      )

      expect(res.status).to.equal(201)
      expect(res.body.message).to.equal('Course added successfully')
      expect(res.body.course.courseCode).to.equal('CSCI-UA 102')
      expect(res.body.course.grade).to.equal('A')
      expect(String(createdCourse.userId)).to.equal(firstUser._id.toString())
    })

    it('should reject duplicate courses', async () => {
      const res = await sendRequest(
        'post', '/student-courses', firstToken,
        { ...validCourse, courseCode: 'CSCI-UA 101' }
      )

      expect(res.status).to.equal(409)
      expect(res.body.error).to.equal('Course already added')
      expect(createdCourse).to.equal(null)
    })

    it('should reject an unknown course', async () => {
      const res = await sendRequest(
        'post', '/student-courses', firstToken,
        { ...validCourse, courseCode: 'INVALID 999' }
      )

      expect(res.status).to.equal(404)
      expect(createdCourse).to.equal(null)
    })

    it('should reject invalid credits', async () => {
      const res = await sendRequest(
        'post', '/student-courses', firstToken,
        { ...validCourse, credits: 0 }
      )

      expect(res.status).to.equal(400)
      expect(createdCourse).to.equal(null)
    })

    it('should reject an invalid term', async () => {
      const res = await sendRequest(
        'post', '/student-courses', firstToken,
        { ...validCourse, term: '2026' }
      )

      expect(res.status).to.equal(400)
    })

    it('should reject an invalid grade', async () => {
      const res = await sendRequest(
        'post', '/student-courses', firstToken,
        { ...validCourse, grade: 'Z' }
      )

      expect(res.status).to.equal(400)
    })

    it('should save no grade for in-progress courses', async () => {
      const res = await sendRequest(
        'post', '/student-courses', firstToken,
        { ...validCourse, status: 'in-progress', grade: null }
      )

      expect(res.status).to.equal(201)
      expect(res.body.course.grade).to.equal(null)
    })
  })

  describe('PATCH /student-courses/:id', () => {
    it('should update term, status and grade', async () => {
      const id = courses[0]._id.toString()

      const res = await sendRequest(
        'patch', `/student-courses/${id}`, firstToken,
        {
          term: 'Spring 2027',
          status: 'completed',
          grade: 'B+'
        }
      )

      expect(res.status).to.equal(200)
      expect(res.body.course.term).to.equal('Spring 2027')
      expect(res.body.course.grade).to.equal('B+')
      expect(saveCalled).to.equal(1)
    })

    it('should clear grade when course is in progress', async () => {
      const id = courses[0]._id.toString()

      const res = await sendRequest(
        'patch', `/student-courses/${id}`, firstToken,
        { status: 'in-progress' }
      )

      expect(res.status).to.equal(200)
      expect(res.body.course.status).to.equal('in-progress')
      expect(res.body.course.grade).to.equal(null)
    })

    it('should reject an invalid grade', async () => {
      const id = courses[0]._id.toString()

      const res = await sendRequest(
        'patch', `/student-courses/${id}`, firstToken,
        { grade: 'Z' }
      )

      expect(res.status).to.equal(400)
      expect(saveCalled).to.equal(0)
    })

    it('should reject empty updates', async () => {
      const id = courses[0]._id.toString()

      const res = await sendRequest(
        'patch', `/student-courses/${id}`, firstToken, {}
      )

      expect(res.status).to.equal(400)
    })

    it('should prevent editing another users course', async () => {
      const id = courses[0]._id.toString()

      const res = await sendRequest(
        'patch', `/student-courses/${id}`, secondToken,
        { status: 'in-progress' }
      )

      expect(res.status).to.equal(404)
      expect(courses[0].status).to.equal('completed')
      expect(saveCalled).to.equal(0)
    })

    it('should reject requests without login', async () => {
      const id = courses[0]._id.toString()

      const res = await sendRequest(
        'patch', `/student-courses/${id}`, null,
        { status: 'in-progress' }
      )

      expect(res.status).to.equal(401)
    })
  })
})
