import { expect } from 'chai'
import axios from 'axios'
import app from '../app.js'
import {
    createTestUser,
    saveTestStudent,
    addTestCourses,
    deleteTestUser,
} from './helpers/test-user.js'

let server
let baseURL
let testUser
let token

// start the app on a free port before the tests run
before(() => {
    server = app.listen(0)
    baseURL = `http://localhost:${server.address().port}`
})

// stop the server after the tests finish
after(() => {
    server.close()
})

describe('Degree Progress API', () => {
    // create a real test student with some courses before the tests run
    before(async function () {
    this.timeout(20000);
        const created = await createTestUser()
        testUser = created.user
        token = created.token

        await saveTestStudent(token)
        await addTestCourses(testUser, [
            { courseCode: 'CSCI-UA 2', status: 'completed', grade: 'A' },
            { courseCode: 'CSCI-UA 101', status: 'completed', grade: 'A-' },
            { courseCode: 'CSCI-UA 102', status: 'in-progress' },
            { courseCode: 'MATH-UA 102', status: 'completed', grade: 'B+' },
            { courseCode: 'MATH-UA 122', status: 'completed', grade: 'A-' },
            { courseCode: 'CORE-UA 500', status: 'in-progress' },
            { courseCode: 'PSYCH-UA 32', status: 'in-progress' },
        ])
    })

    // delete the test student's records after the tests finish
    after(async function () {
    this.timeout(20000);
        await deleteTestUser(testUser)
    })

    const options = () => ({
        headers: { Authorization: `jwt ${token}` },
        validateStatus: () => true,
    })

    describe('GET /degree/progress/courses', () => {
        it('returns in-progress courses', async () => {
            const res = await axios.get(`${baseURL}/degree/progress/courses`, options())

            expect(res.status).to.equal(200)
            expect(res.data.courses).to.be.an('array')

            for (const course of res.data.courses) {
                expect(course).to.have.property('code')
                expect(course).to.have.property('title')
                expect(course.credits).to.be.a('number')
                expect(course.status).to.equal('in-progress')
            }
        })

        it('should not return duplicate courses', async () => {
            const res = await axios.get(`${baseURL}/degree/progress/courses`, options())

            expect(res.status).to.equal(200)

            const codes = []

            for (const course of res.data.courses) {
                expect(codes).to.not.include(course.code)
                codes.push(course.code)
            }
        })
    })
})