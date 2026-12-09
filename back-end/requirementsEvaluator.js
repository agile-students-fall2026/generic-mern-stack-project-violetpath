// checks a student's courses against a program's requirement rules
// this does not change gpaCalculator.js; it is a separate check
import DegreeRequirement from './models/DegreeRequirement.js'
import StudentCourse from './models/StudentCourse.js'

// only grades of C or better count toward requirements
const PASSING_GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C']

// split a code like "MATH-UA 120" into its subject ("MATH-UA") and number (120)
const parseCode = code => {
  const [subject, number] = String(code).trim().split(/\s+/)
  return { subject, number: Number.parseInt(number, 10) }
}

const sumCredits = courses => courses.reduce((total, course) => total + course.credits, 0)

// take courses in order until their credits reach the amount needed
const takeCredits = (courses, needed) => {
  const taken = []
  let total = 0
  for (const course of courses) {
    if (total >= needed) break
    taken.push(course)
    total += course.credits
  }
  return taken
}

// check one group against the student's passed and in-progress courses
// double counting is allowed, so each group is checked on its own
const checkGroup = (group, passed, inProgress) => {
  const rule = group.rule || 'all'
  const listedCodes = (group.courses || []).map(course => course.code)

  // which of the student's courses can count toward this group
  const matches = course => {
    if (rule === 'openCredits') {
      const { subject, number } = parseCode(course.code)
      return subject === group.matchSubject && number >= (group.matchMinNumber ?? 0)
    }
    return listedCodes.includes(course.code)
  }

  const eligible = passed.filter(matches)
  const pending = inProgress.filter(matches).map(course => course.code)

  let taken
  let needed
  let completed
  let unit

  if (rule === 'chooseCourses') {
    needed = group.count ?? 1
    taken = eligible.slice(0, needed)
    completed = taken.length
    unit = 'courses'
  }
  else if (rule === 'chooseCredits' || rule === 'openCredits') {
    needed = group.creditsNeeded ?? 0
    taken = takeCredits(eligible, needed)
    completed = sumCredits(taken)
    unit = 'credits'
  }
  else {
    // "all": every listed course is required
    needed = listedCodes.length
    taken = eligible
    completed = taken.length
    unit = 'courses'
  }

  const takenCodes = taken.map(course => course.code)

  return {
    name: group.name,
    rule,
    met: completed >= needed,
    needed,
    completed,
    unit,
    coursesCounted: takenCodes,
    creditsCounted: sumCredits(taken),
    coursesInProgress: pending,
    missingCourses: rule === 'all'
      ? listedCodes.filter(code => !takenCodes.includes(code))
      : [],
  }
}

// check a whole program (a major or minor) for one student
// program is a DegreeRequirement record, studentCourses are StudentCourse records
export function evaluateProgram(program, studentCourses) {
  const passed = new Map()
  const inProgress = new Map()

  for (const record of studentCourses) {
    const course = { code: record.courseCode, credits: record.credits ?? 0 }
    if (record.status === 'completed' && PASSING_GRADES.includes(record.grade)) {
      passed.set(course.code, course)
    }
    else if (record.status === 'in-progress') {
      inProgress.set(course.code, course)
    }
  }

  const passedList = [...passed.values()]
  const inProgressList = [...inProgress.values()].filter(course => !passed.has(course.code))

  // check the listed groups first, then the open elective groups
  // open groups are "additional" courses, so they only use courses
  // that were not already counted in another group of this program
  const programGroups = program.groups || []
  const groups = new Array(programGroups.length)
  const usedCodes = new Set()

  programGroups.forEach((group, index) => {
    if ((group.rule || 'all') !== 'openCredits') {
      groups[index] = checkGroup(group, passedList, inProgressList)
      groups[index].coursesCounted.forEach(code => usedCodes.add(code))
    }
  })

  programGroups.forEach((group, index) => {
    if ((group.rule || 'all') === 'openCredits') {
      const unused = passedList.filter(course => !usedCodes.has(course.code))
      groups[index] = checkGroup(group, unused, inProgressList)
      groups[index].coursesCounted.forEach(code => usedCodes.add(code))
    }
  })

  // a course counted in two groups still adds its credits to the total only once
  const countedCodes = new Set(groups.flatMap(group => group.coursesCounted))
  const creditsEarned = sumCredits([...countedCodes].map(code => passed.get(code)))

  return {
    program: program.program,
    name: program.name,
    creditsRequired: program.creditsRequired,
    creditsEarned,
    creditsLeft: Math.max(0, program.creditsRequired - creditsEarned),
    groupsMet: groups.every(group => group.met),
    met: groups.every(group => group.met) && creditsEarned >= program.creditsRequired,
    groups,
  }
}

// look up the logged-in student's major and minor and check both
export async function checkProgramsForUser(user) {
  const studentCourses = await StudentCourse.find({ userId: user._id }).exec()

  const major = await DegreeRequirement.findOne({
    program: 'major',
    name: user.major,
  }).exec()

  let minor = null
  if (user.minor && user.minor !== 'None') {
    minor = await DegreeRequirement.findOne({
      program: 'minor',
      name: user.minor,
    }).exec()
  }

  return {
    major: major ? evaluateProgram(major, studentCourses) : null,
    minor: minor ? evaluateProgram(minor, studentCourses) : null,
  }
}