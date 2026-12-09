// builds the requirements data the calculator expects, using MongoDB
import DegreeRequirement from './models/DegreeRequirement.js'
import StudentCourse from './models/StudentCourse.js'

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
// user is the logged-in user, with major and minor saved on the User record
export async function loadRequirementsForUser(user) {
  // index this student's course records by course code
  const records = new Map()
  const studentCourses = await StudentCourse.find({ userId: user._id }).exec()
  for (const record of studentCourses) {
    records.set(record.courseCode, record)
  }

  const programs = await DegreeRequirement.find().exec()
  const major = programs.find(p => p.program === 'major' && p.name === user.major)
  const core = programs.find(p => p.program === 'core')
  const general = programs.find(p => p.program === 'generalElectives')
  const minors = programs.filter(p => p.program === 'minor' && p.name === user.minor)

  if (!major || !core || !general) {
    return null
  }

  return {
    major: {
      name: user.major,
      creditsTaken: 0,
      creditsLeft: major.creditsRequired,
      groups: toGroups(major, records),
    },
    core: {
      name: core.name,
      creditsTaken: 0,
      creditsLeft: core.creditsRequired,
      groups: toGroups(core, records),
    },
    generalElectives: {
      name: general.name,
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