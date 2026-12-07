// import and instantiate express
import express from 'express' // ES module import style
import path from 'path'
import cors from 'cors'
import { fileURLToPath } from 'url'
import fs from 'fs'
import FAQ from './models/FAQ.js'
import passport from 'passport' // middleware for authentication
import jwtStrategy from './config/jwt-config.js' // import setup options for using JWT in passport
import authenticationRouter from './routes/authentication-routes.js'
import Major from './models/Major.js'
import Course from './models/Course.js'
import TargetGPA from './models/TargetGPA.js'
import {
  calculateGPA,
  calculateAcademicSummary,
  calculateDegreeRequirements,
  getInProgressCourses,
  calculateGraduationCheck
} from './gpaCalculator.js'
import { loadRequirementsForUser } from './requirementsFromDB.js'
import Student from './models/Student.js'

const app = express() // instantiate an Express object
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// import some useful middleware
import multer from 'multer' // middleware to handle HTTP POST requests with file uploads
import axios from 'axios' // middleware for making requests to APIs
import dotenv from 'dotenv' // load environmental variables from a hidden file named .env
dotenv.config({ silent: true })
import morgan from 'morgan' // middleware for nice logging of incoming HTTP requests

// use the morgan middleware to log all incoming http requests
app.use(morgan('dev'))

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

passport.use(jwtStrategy)
app.use(passport.initialize())

const requireLogin = passport.authenticate('jwt', { session: false })

app.use('/', authenticationRouter())
// get the student's saved target GPA data
app.get('/target-gpa', requireLogin, async (req, res) => {
  try {
    const target = await TargetGPA.findOne({
      userId: req.user._id,
    }).exec()

    if (!target) {
      res.status(404).json({
        error: 'Target GPA data not found',
      })
      return
    }

    res.status(200).json({
      targetGPA: target.targetGPA,
      futureCredits: target.futureCredits,
    })
  }
  catch (err) {
    console.error(`Error looking up target GPA: ${err}`)
    res.status(500).json({
      error: 'Error looking up target GPA in database',
    })
  }
})

// save or update the student's target GPA data
app.put('/target-gpa', requireLogin, async (req, res) => {
  const targetGPA = req.body.targetGPA
  const futureCredits = req.body.futureCredits

  // check whether the input values are valid
  if (
    typeof targetGPA !== 'number' ||
    !Number.isFinite(targetGPA) ||
    targetGPA < 0 ||
    targetGPA > 4 ||
    typeof futureCredits !== 'number' ||
    !Number.isFinite(futureCredits) ||
    futureCredits <= 0
  ) {
    res.status(400).json({
      error: 'Invalid target GPA or future credits',
    })
    return
  }

  try {
    // check whether target GPA data already exists
    let target = await TargetGPA.findOne({
      userId: req.user._id,
    }).exec()

    if (target) {
      // update the existing target GPA data
      target.targetGPA = targetGPA
      target.futureCredits = futureCredits
      await target.save()
    }
    else {
      // create target GPA data for the student
      target = await new TargetGPA({
        userId: req.user._id,
        targetGPA: targetGPA,
        futureCredits: futureCredits,
      }).save()
    }

    res.status(200).json({
      targetGPA: target.targetGPA,
      futureCredits: target.futureCredits,
    })
  }
  catch (err) {
    console.error(`Failed to save target GPA: ${err}`)
    res.status(500).json({
      error: 'Error saving target GPA to database',
    })
  }
})

// Target GPA Validation + Calculation API
app.post('/calculate-target-gpa', requireLogin, (req, res) => {
  let currentGPA = req.body.currentGPA
  let targetGPA = req.body.targetGPA
  let completedCredits = req.body.completedCredits
  let futureCredits = req.body.futureCredits

  // Check for missing inputs
  if (
    currentGPA === undefined ||
    targetGPA === undefined ||
    completedCredits === undefined ||
    futureCredits === undefined
  ) {
    return res.status(400).json({
      error: 'Missing required GPA or credit information'
    })
  }

  // Check that all inputs are valid numbers
  if (
    typeof currentGPA !== 'number' ||
    typeof targetGPA !== 'number' ||
    typeof completedCredits !== 'number' ||
    typeof futureCredits !== 'number' ||
    !Number.isFinite(currentGPA) ||
    !Number.isFinite(targetGPA) ||
    !Number.isFinite(completedCredits) ||
    !Number.isFinite(futureCredits)
  ) {
    return res.status(400).json({
      error: 'All inputs must be valid numbers'
    })
  }

  // Validate GPA range
  if (
    currentGPA < 0 || currentGPA > 4 ||
    targetGPA < 0 || targetGPA > 4
  ) {
    return res.status(400).json({
      error: 'GPA must be between 0 and 4'
    })
  }

  // Validate credit values
  if (completedCredits < 0 || futureCredits <= 0) {
    return res.status(400).json({
      error: 'Completed credits must be non-negative and future credits must be greater than zero'
    })
  }

  // Calculate required GPA
  const totalCredits = completedCredits + futureCredits

  const requiredGPA = (targetGPA * totalCredits -
    currentGPA * completedCredits) / futureCredits

  if (!Number.isFinite(requiredGPA)) {
    return res.status(400).json({
      error: 'Invalid credit values'
    })
  }

  const achievable = requiredGPA <= 4 + 1e-9
  //Calculate how many A and A- grades are needed
  const numCourses = futureCredits / 4

  let numA = null
  let numAMinus = null 

  if (achievable && Number.isInteger(numCourses)) {
    numA = Math.ceil(
      ((requiredGPA - 3.667) * numCourses) / (4 -3.667) -1e-9
    )
   if (numA < 0) {
    numA = 0
   }
   if (numA > numCourses) {
    numA = numCourses
   }
   numAMinus = numCourses - numA
  }

  return res.status(200).json({
    requiredGPA: Number(Math.max(0, requiredGPA).toFixed(2)),
    achievable: achievable,
    numA: numA,
    numAMinus:numAMinus
  })
})

const loadFaqs = () => {
  const data = fs.readFileSync (
    path.join(__dirname,'mock-data', 'faqs.json'),'utf8'
  );
  return JSON.parse(data);
}

//implement search API
app.get('/api/faqs', (req,res)=> {
  const faqs = loadFaqs();
  res.status(200).json(faqs);
});
const loadDepartments = () => {
  const data = fs.readFileSync(
    path.join(__dirname,'mock-data','departmentcontacts.json'), 'utf8'
  )
  return JSON.parse(data)
}
app.get('/api/departments', (req,res) => {
  const departments = loadDepartments()
  res.status(200).json(departments)
})

app.get('/majors', async (req, res) => {
  try {
    const majors = await Major.find().sort({ _id: 1 }).exec() // in the order they were added
    res.status(200).json({
      majors: majors.map(major => major.name)
    })
  }
  catch {
    res.status(500).json({
      error: 'Could not load majors'
    })
  }
})


// returns true if a value is missing or only spaces
const isBlank = (value) => !value || String(value).trim() === ''
// send the logged-in user's current major and the list of majors to the front end
app.get('/declaration', requireLogin, async (req, res) => {
  try {
    const majors = await Major.find().sort({ _id: 1 }).exec()
    res.status(200).json({
      currentMajor: req.user.major,
      majors: majors.map(major => major.name)
    })
  } catch {
    res.status(500).json({
      error: 'Could not load majors'
    })
  }
})

// receive a declaration form and check it
app.post('/declaration', requireLogin, async (req, res) => {
  const body = req.body ?? {}
  const { major } = body
  const missing = ['major', 'date', 'reason', 'signature'].filter(
    (field) => isBlank(body[field])
  )
  if (missing.length > 0) {
    res.status(400).json({
      error: 'Missing required fields',
      fields: missing,
    })
    return
  }

  // make sure the major is one of the majors in the database
  try {
    if (typeof major !== 'string' || !(await Major.exists({ name: major }))) {
      res.status(400).json({ error: 'Unknown major' })
      return
    }
  } catch {
    res.status(500).json({ error: 'Could not check major' })
    return
  }

  // nothing is saved yet, so just confirm what was received
  res.status(201).json({
    message: 'Declaration received',
    declaration: body,
  })
})

// Degree Progress GPA Backend
const loadRequirements = () => {
  const data = fs.readFileSync(path.join(__dirname, 'mock-data', 'requirements.json'), 'utf8')
  return JSON.parse(data)
}

app.get('/degree-progress/gpa', requireLogin, async (req, res) => {
  try {
    const requirements = await loadRequirementsForUser(req.user._id)
    if (!requirements) {
      return res.status(404).json({ error: 'Degree progress not found' })
    }
    res.status(200).json(calculateAcademicSummary(requirements))
  } catch {
    res.status(500).json({ error: 'Could not load GPA summary' })
  }
})

app.get('/degree/graduation', requireLogin, async (req, res) => {
  try {
    const requirements = await loadRequirementsForUser(req.user._id)
    const student = await Student.findOne({ userId: req.user._id }).exec()
    if (!requirements || !student) {
      return res.status(404).json({ error: 'Graduation data not found' })
    }
    const graduation = calculateGraduationCheck(requirements)
    res.status(200).json({
      ...graduation,
      term: student.expectedGraduation
    })
  } catch {
    res.status(500).json({ error: 'Could not load graduation check' })
  }
})


app.get('/student-information', requireLogin, async (req, res) => {
  try {
    const student = await Student.findOne({ userId: req.user._id }).exec()

    if (!student) {
      return res.status(404).json({
        error: 'Student information not found'
      })
    }

    res.status(200).json({
      firstName: student.firstName,
      middleName: student.middleName,
      lastName: student.lastName,
      studentId: student.studentId,
      universityId: student.universityId,
      major: student.major,
      minor: student.minor,
      expectedGraduation: student.expectedGraduation
    })
  } catch {
    res.status(500).json({
      error: 'Could not load student information'
    })
  }
})

app.put('/student-information', requireLogin, async (req, res) => {
  const data = req.body || {}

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
    if (typeof data[field] !== 'string' || !data[field].trim()) {
      return res.status(400).json({
        error: 'Invalid student information'
      })
    }
  }
  // make sure the major exists in the Major collection in the database
  try {
    if (!(await Major.exists({ name: data.major.trim() }))) {
      return res.status(400).json({
        error: 'Unknown major'
      })
    }
  } catch {
    return res.status(500).json({
      error: 'Could not check major'
    })
  }
    // check the student ID: letters followed by exactly 4 numbers
  if (!/^[A-Za-z]+\d{4}$/.test(data.studentId.trim())) {
    return res.status(400).json({
      error: 'Invalid student ID'
    })
  }

  // check the university ID: the letter N followed by exactly 8 numbers
  if (!/^N\d{8}$/.test(data.universityId.trim())) {
    return res.status(400).json({
      error: 'Invalid university ID'
    })
  }

  // check expected graduation: Spring or Fall, a space, then a 4-digit year
  if (!/^(Spring|Fall) \d{4}$/.test(data.expectedGraduation.trim())) {
    return res.status(400).json({
      error: 'Invalid expected graduation'
    })
  }
  
  const student = {}
  for (const field of fields) {
    student[field] = data[field].trim()
  }

    try {
    // save the student's information to the database, one record per user
    await Student.findOneAndUpdate(
      { userId: req.user._id },
      { ...student, userId: req.user._id },
      { upsert: true, runValidators: true }
    ).exec()

    res.status(200).json({
      message: 'Student information saved',
      student: student
    })
  } catch {
    res.status(500).json({
      error: 'Could not save student information'
    })
  }
})

app.get('/degree/requirements', requireLogin, async (req, res) => {
  try {
    const requirements = await loadRequirementsForUser(req.user._id)
    if (!requirements) {
      return res.status(404).json({ error: 'Degree requirements not found' })
    }
    res.status(200).json(calculateDegreeRequirements(requirements))
  } catch {
    res.status(500).json({ error: 'Could not load degree requirements' })
  }
})

app.get('/degree/progress/courses', requireLogin, async (req, res) => {
  try {
    const requirements = await loadRequirementsForUser(req.user._id)
    if (!requirements) {
      return res.status(404).json({ error: 'Degree progress not found' })
    }
    res.status(200).json({
      courses: getInProgressCourses(requirements)
    })
  } catch {
    res.status(500).json({ error: 'Could not load degree progress courses' })
  }
})

app.get('/api/courses', async (req, res) => {
  try {
    const courses = await Course.find().sort({ _id: 1 }).exec()

    res.status(200).json(courses.map(course => ({
      code: course.code,
      name: course.name,
      career: course.career,
      school: course.school,
      format: course.format,
      description: course.description,
      prerequisite: course.prerequisite,
    })))
  }
  catch {
    res.status(500).json({
      error: 'Could not load course information'
    })
  }
})

// calculate cumulative, major and minor GPAs from course grades and credits
app.post('/gpa-overview/calculate', requireLogin, (req, res) => {
  const courses = req.body?.courses

  if (!Array.isArray(courses) || courses.length === 0) {
    return res.status(400).json({
      error: 'Please provide course data'
    })
  }

  for (const course of courses) {
    if (
      !course ||
      typeof course.credits !== 'number' ||
      typeof course.gradePoint !== 'number' ||
      !Number.isFinite(course.credits) ||
      !Number.isFinite(course.gradePoint) ||
      course.credits <= 0 ||
      course.gradePoint < 0 ||
      course.gradePoint > 4 ||
      !['major', 'minor', 'other'].includes(course.type)
    ) {
      return res.status(400).json({
        error: 'Invalid course information'
      })
    }
  }

  const majorCourses = courses.filter(course => course.type === 'major')
  const minorCourses = courses.filter(course => course.type === 'minor')

  res.status(200).json({
    cumulativeGPA: calculateGPA(courses),
    majorGPA: calculateGPA(majorCourses),
    minorGPA: calculateGPA(minorCourses),
    creditsTaken: creditsTaken
  })
})

export default app // ES module export style!
