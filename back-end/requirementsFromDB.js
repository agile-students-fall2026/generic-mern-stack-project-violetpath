// builds the requirements data the calculator expects, using MongoDB
import DegreeRequirement from './models/DegreeRequirement.js'
import StudentCourse from './models/StudentCourse.js'

// split a code like "CORE-UA 515" into its subject ("CORE-UA") and number (515)
const parseCode = code => {
  const [subject, number] = String(code).trim().split(/\s+/)
  return { subject, number: Number.parseInt(number, 10) }
}

// course subjects that count toward the College Core Curriculum
const CORE_SUBJECTS = ['CORE-UA', 'FYSEM-UA', 'EXPOS-UA']

// turn a student's course record into a course the calculator understands
const recordToCourse = record => ({
  code: record.courseCode,
  title: record.courseCode,
  credits: record.credits,
  status: record.status,
  grade: record.grade,
})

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

  // course codes already listed in this student's requirements
  const listedCodes = new Set(
    [major, core, general, ...minors].flatMap(program =>
      program.groups.flatMap(group => group.courses.map(course => course.code))
    )
  )

  // place each of the student's unlisted courses so it still counts:
  // a matching open elective group in the major, the core, or general electives
  const openGroupExtras = new Map()
  const coreExtras = []
  const generalExtras = []

  for (const record of studentCourses) {
    if (listedCodes.has(record.courseCode)) continue

    const { subject, number } = parseCode(record.courseCode)
    const openGroup = major.groups.find(group =>
      group.rule === 'openCredits' &&
      group.matchSubject === subject &&
      number >= (group.matchMinNumber ?? 0)
    )

    if (openGroup) {
      if (!openGroupExtras.has(openGroup.name)) {
        openGroupExtras.set(openGroup.name, [])
      }
      openGroupExtras.get(openGroup.name).push(recordToCourse(record))
    }
    else if (CORE_SUBJECTS.includes(subject)) {
      coreExtras.push(recordToCourse(record))
    }
    else {
      generalExtras.push(recordToCourse(record))
    }
  }

  return {
    major: {
      name: user.major,
      creditsTaken: 0,
      creditsLeft: major.creditsRequired,
      groups: toGroups(major, records).map(group => ({
        ...group,
        courses: [...group.courses, ...(openGroupExtras.get(group.name) ?? [])],
      })),
    },
    core: {
      name: core.name,
      creditsTaken: 0,
      creditsLeft: core.creditsRequired,
      groups: [
        ...toGroups(core, records),
        ...(coreExtras.length > 0 ? [{ name: 'Other core courses', courses: coreExtras }] : []),
      ],
    },
    generalElectives: {
      name: general.name,
      creditsTaken: 0,
      creditsLeft: general.creditsRequired,
      courses: [
        ...applyStudentCourses(general.groups.flatMap(g => g.courses), records),
        ...generalExtras,
      ],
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