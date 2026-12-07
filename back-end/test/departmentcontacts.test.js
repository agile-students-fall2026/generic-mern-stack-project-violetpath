import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import DepartmentContact from '../models/DepartmentContact.js'

chai.use(chaiHttp)
chai.should()

describe('GET /api/departments', () => {
    let fakeDepartments
    const realFind = DepartmentContact.find

    beforeEach(() => {
        fakeDepartments = [
            {
                department: 'Computer Science',
                website: 'http://cs.nyu.edu/',
                phone: ''
            },
            {
                department: 'Data Science',
                website: 'http://cds.nyu.edu/',
                phone: ''
            }
        ]

        DepartmentContact.find = () => ({
            sort: () => ({
                exec:async () => fakeDepartments
            })
        })
    })
    afterEach(() => {
        DepartmentContact.find = realFind
    })
    it('should respond with 200 when departments are retrieved successfully', done => {
    request.execute(app)
      .get('/api/departments')
      .end((err, res) => {
        try {
        res.should.have.status(200)
        res.body.should.be.a('array')
        done()
        } catch (error) {
            done(error)
        }
      })

 })
  it('should return departments with department,website and phone', done => {
    request.execute(app)
      .get('/api/departments')
      .end((err, res) => {
        try {
        res.should.have.status(200)
        res.body[0].should.have.property('department')
        res.body[0].should.have.property('website')
        res.body[0].should.have.property('phone')
        done()
        } catch (error) {
            done(error)
        }
      })
  })
  it('should return at least one department', done => {
    request.execute(app)
      .get('/api/departments')
      .end((err, res) => {
        try {
        res.should.have.status(200)
        res.body.should.have.length.greaterThan(0)
        done()
        } catch (error) {
            done(error)
        }
      })
  })
   it('should respond with 404 when the endpoint does not exist', done => {
    request.execute(app)
      .get('/api/invalid-departments')
      .end((err, res) => {
        try {
        res.should.have.status(404)
        done()
        } catch (error) {
            done(error)
        }
      })
  })
 })
