// fake data for tests: replaces the database lookups with made-up results
// the fakes are put back to the real functions with restoreModels()
import fs from 'fs'
import jwt from 'jsonwebtoken'
import User from '../../models/User.js'
import StudentCourse from '../../models/StudentCourse.js'
import DegreeRequirement from '../../models/DegreeRequirement.js'

const requirementsData = JSON.parse(
  fs.readFileSync(
    new URL('../../mock-data/requirements.json', import.meta.url),
    'utf8'
  )
)

const saved = []

// replace one method of a model with a fake that returns the given result
export function fakeQuery(model, method, result) {
  saved.push({ model, method, original: model[method] })
  model[method] = () => ({ exec: async () => result })
}

// put back every model method that was replaced
export function restoreModels() {
  while (saved.length > 0) {
    const { model, method, original } = saved.pop()
    model[method] = original
  }
}

// a fake logged-in student, shaped like a User record
export function fakeStudent(overrides = {}) {
  return {
    _id: '64b000000000000000000001',
    email: 'test@nyu.edu',
    major: 'Computer Science',
    minor: 'Math',
    expectedGraduation: 'Spring 2027',
    ...overrides,
  }
}

// a login token for the fake student, signed with the test secret
export function tokenFor(student) {
  return jwt.sign(
    {
      id: student._id,
      email: student.email,
      exp: Math.floor(Date.now() / 1000) + 3600,
    },
    process.env.JWT_SECRET
  )
}

// fake course records for the student, such as [{ courseCode, status, grade }]
export function fakeCourses(courses) {
  return courses.map(course => ({
    courseCode: course.courseCode,
    status: course.status,
    credits: course.credits,
    grade: course.grade ?? null,
  }))
}

// the requirement records, built from mock-data/requirements.json the same way populate does
export function fakeRequirementRecords() {
  const data = requirementsData

  const toCourses = courses => courses.map(course => ({
    code: course.code,
    title: course.title,
    credits: course.credits,
  }))

  const toGroups = groups => groups.map(group => ({
    name: group.name,
    courses: toCourses(group.courses),
  }))

  return [
    {
      program: 'major',
      name: data.major.name,
      creditsRequired: data.major.creditsTaken + data.major.creditsLeft,
      groups: toGroups(data.major.groups),
    },
    {
      program: 'core',
      name: data.core.name,
      creditsRequired: data.core.creditsTaken + data.core.creditsLeft,
      groups: toGroups(data.core.groups),
    },
    {
      program: 'generalElectives',
      name: data.generalElectives.name,
      creditsRequired: data.generalElectives.creditsTaken + data.generalElectives.creditsLeft,
      groups: [{
        name: data.generalElectives.name,
        courses: toCourses(data.generalElectives.courses),
      }],
    },
    ...data.minorDetails.map(minor => ({
      program: 'minor',
      name: minor.name,
      creditsRequired: minor.creditsTaken + minor.creditsLeft,
      groups: [{
        name: minor.name,
        courses: toCourses(minor.courses),
      }],
    })),
  ]
}

// fake the three database lookups a logged-in student needs
export function useFakeDatabase(student, courses) {
  fakeQuery(User, 'findOne', student)
  fakeQuery(StudentCourse, 'find', fakeCourses(courses))
  const requirements = fakeRequirementRecords()
  fakeQuery(DegreeRequirement, 'find', requirements)

  // findOne returns the one record that matches the program and name, like the real query
  saved.push({ model: DegreeRequirement, method: 'findOne', original: DegreeRequirement.findOne })
  DegreeRequirement.findOne = query => ({
    exec: async () => requirements.find(
      record => record.program === query.program && record.name === query.name
    ) ?? null,
  })
}