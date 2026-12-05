import * as chai from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import FAQ from '../models/FAQ.js'

chai.use(chaiHttp)
chai.should()

describe('GET /api/faqs', () => {
    let fakeFaqs
    const realFind = FAQ.find

    beforeEach(() => {
        fakeFaqs = [
            {
                question: 'How do I check my graduation progress?',
                answer: 'Go to Graduation Check to see your completed and remaining credits.'

            },
            {
                question: 'How do I calculate my GPA?',
                answer:'Use the GPA Calculator to calculate your current or target GPA.'
            }
        ]

        FAQ.find = () => ({
            sort: () => ({
                exec: async () => fakeFaqs
            })
        })
    })
    afterEach (() => {
        FAQ.find = realFind
    })
    it('should respond with 200 when FAQs are retrieved successfully', done => {
        request.execute(app)
            .get('/api/faqs')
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
  it('should return FAQs with question and answer', done => {
    request.execute(app)
      .get('/api/faqs')
      .end((err, res) => {
        try {
            res.should.have.status(200)
            res.body[0].should.have.property('question')
            res.body[0].should.have.property('answer')
            done()
        }   catch (error) {
            done(error)
        }
    }) 
  })
  it('should return at least one FAQ', done => {
    request.execute(app)
      .get('/api/faqs')
      .end((err, res) => {
        try {
            res.should.have.status(200)
            res.body.should.have.length.greaterThan(0)
            done()
        } catch(error) {
          done(error)
        }
      })
  })
  it('should respond with 404 when the endpoint does not exist', done => {
    request.execute(app)
      .get('/api/invalid-faqs')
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