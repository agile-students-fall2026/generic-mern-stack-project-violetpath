import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import Course from '../models/Course.js'

chai.use(chaiHttp)
chai.should()

describe('Course Search API', () => {
  let fakeCourses
  const realFind = Course.find

  beforeEach(() => {
    fakeCourses = [
      {
        code: 'CSCI-UA 101',
        name: 'Introduction to Computer Science',
        career: 'Undergraduate',
        school: 'College of Arts and Science',
        format: 'In-person',
        description: 'Introduction to programming and computer science.',
        prerequisite: 'None',
      },
      {
        code: 'CSCI-UA 102',
        name: 'Data Structures',
        career: 'Undergraduate',
        school: 'College of Arts and Science',
        format: 'In-person',
        description: 'Introduction to data structures and algorithms.',
        prerequisite: 'CSCI-UA 101',
      },
    ]

    // replace the database lookup with sample courses
    Course.find = () => ({
      sort: () => ({
        exec: async () => fakeCourses
      })
    })
  })

  afterEach(() => {
    Course.find = realFind
  })
  it('should return HTTP 200', done => {
    request.execute(app)
      .get('/api/courses')
      .end((err, res) => {
        if (err) return done(err)
        res.should.have.status(200)
        done()
      })
  })

  it('should return a list of courses', done => {
    request.execute(app)
      .get('/api/courses')
      .end((err, res) => {
        if (err) return done(err)
        res.body.should.be.an('array')
        chai.expect(res.body.length).to.be.greaterThan(0)
        done()
      })
  })

  it('should return course information', done => {
    request.execute(app)
      .get('/api/courses')
      .end((err, res) => {
        if (err) return done(err)

        const course = res.body[0]
        course.should.have.property('code')
        course.should.have.property('name')
        course.should.have.property('school')
        course.should.have.property('career')
        done()
      })
  })

  it('should include Data Structures', done => {
    request.execute(app)
      .get('/api/courses')
      .end((err, res) => {
        if (err) return done(err)

        const course = res.body.find(c => c.code === 'CSCI-UA 102')
        chai.expect(course).to.exist
        chai.expect(course.name).to.equal('Data Structures')
        done()
      })
  })
})
