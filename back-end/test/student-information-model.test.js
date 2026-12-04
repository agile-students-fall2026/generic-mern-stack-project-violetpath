import { expect } from 'chai'
import User from '../models/User.js'

describe('Student Information Model', () => {
  it('should have all student information fields', () => {
    const fields = [
      'firstName',
      'middleName',
      'lastName',
      'studentId',
      'universityId',
      'major',
      'minor',
      'expectedGraduation'
    ]

    for (const field of fields) {
      expect(User.schema.path(field)).to.exist
      expect(User.schema.path(field).instance).to.equal('String')
    }
  })

  it('should store student information correctly', () => {
    const student = new User({
      email: 'test@example.com',
      password: 'testpassword',
      firstName: 'Demo',
      lastName: 'Student',
      studentId: 'demo0001',
      universityId: 'N00000000',
      major: 'Computer Science',
      minor: 'None',
      expectedGraduation: 'Spring 2027'
    })

    expect(student.firstName).to.equal('Demo')
    expect(student.lastName).to.equal('Student')
    expect(student.major).to.equal('Computer Science')
    expect(student.expectedGraduation).to.equal('Spring 2027')
    expect(student.validateSync()).to.equal(undefined)
  })

  it('should use default values for optional fields', () => {
    const student = new User({
      email: 'test@example.com',
      password: 'testpassword',
      major: 'Computer Science'
    })

    expect(student.firstName).to.equal('')
    expect(student.middleName).to.equal('None')
    expect(student.minor).to.equal('None')
    expect(student.studentId).to.equal('')
  })

  it('should keep required user fields', () => {
    const student = new User({
      firstName: 'Demo'
    })

    const error = student.validateSync()

    expect(error).to.exist
    expect(error.errors).to.have.property('email')
    expect(error.errors).to.have.property('password')
    expect(error.errors).to.have.property('major')
  })
})
