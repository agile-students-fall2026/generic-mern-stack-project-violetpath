// builds the requirements data the calculator expects, using MongoDB
import DegreeRequirement from './models/DegreeRequirement.js'
import StudentCourse from './models/StudentCourse.js'
import Student from './models/Student.js'

// copy each course and add this student's status and grade for it
const applyStudentCourses = (courses, records) => {
  return courses.map(course => {
    const record = records.get(course.code)
    return {
      code: course.code,
      title: course.title,
      credits: course.credits,
      status: record ? record.status : 'not-started',
      grade: record ? record.grade : null,
    }
  })
}

// copy a program's groups, with this student's course data added
const toGroups = (program, records) => {
  return program.groups.map(group => ({
    name: group.name,
    courses: applyStudentCourses(group.courses, records),
  }))
}

// build the requirements object for one student from the database
export async function loadRequirementsForUser(userId) {
  const student = await Student.findOne({ userId }).exec()
  if (!student) {
    return null
  }

  // index this student's course records by course code
  const records = new Map()
  const studentCourses = await StudentCourse.find({ userId }).exec()
  for (const record of studentCourses) {
    records.set(record.courseCode, record)
  }

  const programs = await DegreeRequirement.find().exec()
  const major = programs.find(p => p.program === 'major' && p.name === student.major)
  const core = programs.find(p => p.program === 'core')
  const general = programs.find(p => p.program === 'generalElectives')
  const minors = programs.filter(p => p.program === 'minor' && p.name === student.minor)

  if (!major || !core || !general) {
    return null
  }

  return {
    major: {
      name: student.major,
      creditsTaken: 0,
      creditsLeft: major.creditsRequired,
      groups: toGroups(major, records),
    },
    core: {
      creditsTaken: 0,
      creditsLeft: core.creditsRequired,
      groups: toGroups(core, records),
    },
    generalElectives: {
      creditsTaken: 0,
      creditsLeft: general.creditsRequired,
      courses: applyStudentCourses(general.groups.flatMap(g => g.courses), records),
    },
    minors: minors.map(minor => minor.name),
    minorDetails: minors.map(minor => ({
      name: minor.name,
      coursesRequired: minor.coursesRequired,
      creditsTaken: 0,
      creditsLeft: minor.creditsRequired,
      courses: applyStudentCourses(minor.groups.flatMap(g => g.courses), records),
    })),
  }
}