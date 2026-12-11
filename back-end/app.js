// import and instantiate express
import express from "express" // ES module import style
import path from "path"
import cors from "cors"
import { fileURLToPath } from "url"
import fs from "fs"
import FAQ from "./models/FAQ.js"
import DepartmentContact from "./models/DepartmentContact.js"
import passport from "passport" // middleware for authentication
import jwtStrategy from "./config/jwt-config.js" // import setup options for using JWT in passport
import authenticationRouter from "./routes/authentication-routes.js"
import Major from "./models/Major.js"
import Course from "./models/Course.js"
import TargetGPA from "./models/TargetGPA.js"
import { loadRequirementsForUser } from "./requirementsFromDB.js"
import { checkProgramsForUser } from "./requirementsEvaluator.js"
import StudentCourse from "./models/StudentCourse.js"
import DegreeRequirement from "./models/DegreeRequirement.js"
import {
  calculateGPA,
  calculateAcademicSummary,
  calculateStudentGPASummary,
  calculateDegreeRequirements,
  getInProgressCourses,
  calculateGraduationCheck,
} from "./gpaCalculator.js"

const app = express() // instantiate an Express object
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// import some useful middleware
import multer from "multer" // middleware to handle HTTP POST requests with file uploads
import axios from "axios" // middleware for making requests to APIs
import dotenv from "dotenv" // load environmental variables from a hidden file named .env
dotenv.config({ silent: true })
import morgan from "morgan" // middleware for nice logging of incoming HTTP requests

// use the morgan middleware to log all incoming http requests
app.use(morgan("dev"))

app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

passport.use(jwtStrategy)
app.use(passport.initialize())

const requireLogin = passport.authenticate("jwt", { session: false })

app.use("/", authenticationRouter(requireLogin))
// get the student's saved target GPA data
app.get("/target-gpa", requireLogin, async (req, res) => {
  try {
    const target = await TargetGPA.findOne({
      userId: req.user._id,
    }).exec()

    if (!target) {
      res.status(404).json({
        error: "Target GPA data not found",
      })
      return
    }

    res.status(200).json({
      targetGPA: target.targetGPA,
      futureCredits: target.futureCredits,
    })
  } catch (err) {
    console.error(`Error looking up target GPA: ${err}`)
    res.status(500).json({
      error: "Error looking up target GPA in database",
    })
  }
})

// save or update the student's target GPA data
app.put("/target-gpa", requireLogin, async (req, res) => {
  const targetGPA = req.body.targetGPA
  const futureCredits = req.body.futureCredits

  // check whether the input values are valid
  if (
    typeof targetGPA !== "number" ||
    !Number.isFinite(targetGPA) ||
    targetGPA < 0 ||
    targetGPA > 4 ||
    typeof futureCredits !== "number" ||
    !Number.isFinite(futureCredits) ||
    futureCredits <= 0
  ) {
    res.status(400).json({
      error: "Invalid target GPA or future credits",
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
    } else {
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
  } catch (err) {
    console.error(`Failed to save target GPA: ${err}`)
    res.status(500).json({
      error: "Error saving target GPA to database",
    })
  }
})

// Target GPA Validation + Calculation API
app.post("/calculate-target-gpa", requireLogin, async (req, res) => {
  const targetGPA = req.body.targetGPA
  const futureCredits = req.body.futureCredits

  // Check for missing inputs
  if (targetGPA === undefined || futureCredits === undefined) {
    return res.status(400).json({
      error: "Missing required GPA or credit information",
    })
  }

  // Check that all inputs are valid numbers
  if (
    typeof targetGPA !== "number" ||
    typeof futureCredits !== "number" ||
    !Number.isFinite(targetGPA) ||
    !Number.isFinite(futureCredits)
  ) {
    return res.status(400).json({
      error: "All inputs must be valid numbers",
    })
  }

  // Validate GPA range
  if (targetGPA < 0 || targetGPA > 4) {
    return res.status(400).json({
      error: "GPA must be between 0 and 4",
    })
  }

  // Validate future credits
  if (futureCredits < 1) {
    return res.status(400).json({
      error: "Future credits must be at least one",
    })
  }

  try {
    // Get course records for the logged-in student
    const studentCourses = await StudentCourse.find({
      userId: req.user._id,
    }).exec()

    const courses = studentCourses.map((course) => ({
      code: course.courseCode,
      credits: course.credits,
      status: course.status,
      grade: course.grade,
    }))

    // Calculate current GPA and GPA credits from MongoDB
    const summary = calculateStudentGPASummary(courses)

    const currentGPA = summary.cumulativeGPA ?? 0
    const completedCredits = summary.gpaCredits

    // Calculate required GPA
    const totalCredits = completedCredits + futureCredits

    const requiredGPA =
      (targetGPA * totalCredits - currentGPA * completedCredits) / futureCredits

    if (!Number.isFinite(requiredGPA)) {
      return res.status(400).json({
        error: "Invalid credit values",
      })
    }

    const achievable = requiredGPA <= 4 + 1e-9

    // Calculate how many A and A- grades are needed
    const numCourses = futureCredits / 4

    let numA = null
    let numAMinus = null

    if (achievable && Number.isInteger(numCourses)) {
      numA = Math.ceil(
        ((requiredGPA - 3.667) * numCourses) / (4 - 3.667) - 1e-9,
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
      numAMinus: numAMinus,
    })
  } catch (err) {
    console.error(`Error calculating target GPA: ${err}`)

    return res.status(500).json({
      error: "Error calculating target GPA from database",
    })
  }
})

//implement search API
app.get("/api/faqs", async (req, res) => {
  try {
    const faqs = await FAQ.find().sort({ _id: 1 }).exec()
    res.status(200).json(
      faqs.map((faq) => ({
        question: faq.question,
        answer: faq.answer,
      })),
    )
  } catch {
    res.status(500).json({
      error: "Could not load FAQ information",
    })
  }
})
app.get("/api/advisor", requireLogin, async (req, res) => {
  try {
    res.status(200).json({
      advisorName: req.user.advisorName || "",
      advisorEmail: req.user.advisorEmail || "",
    })
  } catch (err) {
    res.status(500).json({
      error: "Could not load advisor information",
    })
  }
})
app.put("/api/advisor", requireLogin, async (req, res) => {
  const { advisorName, advisorEmail } = req.body
  if (
    typeof advisorName !== "string" ||
    typeof advisorEmail !== "string" ||
    !advisorName.trim() ||
    !advisorEmail.trim() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(advisorEmail.trim())
  ) {
    return res.status(400).json({
      error: "Invalid advisor information",
    })
  }
  try {
    req.user.advisorName = advisorName.trim()
    req.user.advisorEmail = advisorEmail.trim()
    await req.user.save()
    res.status(200).json({
      message: "Advisor information added successfully",
      advisorName: req.user.advisorName,
      advisorEmail: req.user.advisorEmail,
    })
  } catch (err) {
    res.status(500).json({
      error: "Could not save advisor information",
    })
  }
})
app.delete("/api/advisor", requireLogin, async (req, res) => {
  try {
    req.user.advisorName = ""
    req.user.advisorEmail = ""
    await req.user.save()
    res.status(200).json({
      message: "Advisor information deleted",
    })
  } catch (err) {
    res.status(500).json({
      error: "Could not delete advisor information",
    })
  }
})
app.get("/api/departments", async (req, res) => {
  try {
    const departments = await DepartmentContact.find().sort({ _id: 1 }).exec()

    res.status(200).json(
      departments.map((department) => ({
        department: department.department,
        website: department.website,
        phone: department.phone,
      })),
    )
  } catch {
    res.status(500).json({
      error: "Could not load department contact information",
    })
  }
})
app.get("/majors", async (req, res) => {
  try {
    const majors = await Major.find().sort({ _id: 1 }).exec() // in the order they were added
    res.status(200).json({
      majors: majors.map((major) => major.name),
    })
  } catch {
    res.status(500).json({
      error: "Could not load majors",
    })
  }
})

// returns true if a value is missing or only spaces
const isBlank = (value) => !value || String(value).trim() === ""
// send the logged-in user's current major and the list of majors to the front end
app.get("/declaration", requireLogin, async (req, res) => {
  try {
    const majors = await Major.find().sort({ _id: 1 }).exec()
    res.status(200).json({
      currentMajor: req.user.major,
      majors: majors.map((major) => major.name),
    })
  } catch {
    res.status(500).json({
      error: "Could not load majors",
    })
  }
})

// receive a declaration form and check it
app.post("/declaration", requireLogin, async (req, res) => {
  const body = req.body ?? {}
  const { major } = body
  const missing = ["major", "date", "reason", "signature"].filter((field) =>
    isBlank(body[field]),
  )
  if (missing.length > 0) {
    res.status(400).json({
      error: "Missing required fields",
      fields: missing,
    })
    return
  }

  // make sure the major is one of the majors in the database
  try {
    if (typeof major !== "string" || !(await Major.exists({ name: major }))) {
      res.status(400).json({ error: "Unknown major" })
      return
    }
  } catch {
    res.status(500).json({ error: "Could not check major" })
    return
  }

  // nothing is saved yet, so just confirm what was received
  res.status(201).json({
    message: "Declaration received",
    declaration: body,
  })
})

// check the logged-in student's major and minor against their requirement rules
app.get("/degree/check", requireLogin, async (req, res) => {
  try {
    const result = await checkProgramsForUser(req.user)
    if (!result.major) {
      res.status(404).json({ error: "Degree requirements not found" })
      return
    }
    res.status(200).json(result)
  } catch (err) {
    console.error(`Error checking degree requirements: ${err}`)
    res.status(500).json({ error: "Error checking degree requirements" })
  }
})

// Degree Progress GPA Backend
const loadRequirements = () => {
  const data = fs.readFileSync(
    path.join(__dirname, "mock-data", "requirements.json"),
    "utf8",
  )
  return JSON.parse(data)
}

app.get("/degree-progress/gpa", requireLogin, async (req, res) => {
  try {
    const studentCourses = await StudentCourse.find({
      userId: req.user._id,
    }).exec()

    const courses = studentCourses.map((course) => ({
      code: course.courseCode,
      credits: course.credits,
      status: course.status,
      grade: course.grade,
    }))

    const major = req.user.major
    const minor = req.user.minor

    const majorRequirement = await DegreeRequirement.findOne({
      program: "major",
      name: major,
    }).exec()

    let minorRequirement = null

    if (minor && minor !== "None") {
      minorRequirement = await DegreeRequirement.findOne({
        program: "minor",
        name: minor,
      }).exec()
    }

    const majorCodes = []
    const minorCodes = []

    if (majorRequirement) {
      for (const group of majorRequirement.groups) {
        for (const course of group.courses) {
          majorCodes.push(course.code)
        }
      }
    }

    if (minorRequirement) {
      for (const group of minorRequirement.groups) {
        for (const course of group.courses) {
          minorCodes.push(course.code)
        }
      }
    }

    const summary = calculateStudentGPASummary(courses, majorCodes, minorCodes)

    res.status(200).json({
      ...summary,
      major: major,
      minors: minor && minor !== "None" ? [minor] : [],
    })
  } catch (err) {
    console.error(`Error looking up student GPA: ${err}`)
    res.status(500).json({
      error: "Error looking up student GPA in database",
    })
  }
})

// Calculate graduation credit requirements
app.get("/degree/graduation", requireLogin, async (req, res) => {
  const requirements = await loadRequirementsForUser(req.user)
  if (!requirements) {
    return res.status(404).json({ error: "Graduation data not found" })
  }
  const graduation = calculateGraduationCheck(requirements)

  res.status(200).json({
    ...graduation,
    term: req.user.expectedGraduation,
  })
})

app.get("/student-information", requireLogin, (req, res) => {
  const user = req.user

  res.status(200).json({
    firstName: user.firstName,
    middleName: user.middleName,
    lastName: user.lastName,
    studentId: user.studentId,
    universityId: user.universityId,
    major: user.major,
    minor: user.minor,
    expectedGraduation: user.expectedGraduation,
  })
})

app.put("/student-information", requireLogin, async (req, res) => {
  const data = req.body || {}

  const fields = [
    "firstName",
    "middleName",
    "lastName",
    "studentId",
    "universityId",
    "major",
    "minor",
    "expectedGraduation",
  ]

  for (const field of fields) {
    if (typeof data[field] !== "string" || !data[field].trim()) {
      return res.status(400).json({
        error: "Invalid student information",
      })
    }
  }
  // make sure the major is one of the majors in declaration.json
  try {
    if (!(await Major.exists({ name: data.major.trim() }))) {
      return res.status(400).json({ error: "Unknown major" })
    }
  } catch {
    return res.status(500).json({ error: "Could not check major" })
  }
  // check the student ID: letters followed by exactly 4 numbers
  if (!/^[A-Za-z]+\d{4}$/.test(data.studentId.trim())) {
    return res.status(400).json({
      error: "Invalid student ID",
    })
  }

  // check the university ID: the letter N followed by exactly 8 numbers
  if (!/^N\d{8}$/.test(data.universityId.trim())) {
    return res.status(400).json({
      error: "Invalid university ID",
    })
  }

  // check expected graduation: Spring or Fall, a space, then a 4-digit year
  if (!/^(Spring|Fall) \d{4}$/.test(data.expectedGraduation.trim())) {
    return res.status(400).json({
      error: "Invalid expected graduation",
    })
  }

  const student = {}
  for (const field of fields) {
    student[field] = data[field].trim()
  }

  try {
    req.user.set(student)
    await req.user.save()

    res.status(200).json({
      message: "Student information saved",
      student: student,
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({
      error: "Could not save student information",
    })
  }
})

// send the degree requirements to the front end
app.get("/degree/requirements", requireLogin, async (req, res) => {
  const requirements = await loadRequirementsForUser(req.user)
  if (!requirements) {
    return res.status(404).json({ error: "Degree requirements not found" })
  }
  const result = calculateDegreeRequirements(requirements)

  res.status(200).json(result)
})

// send in-progress courses to the front end
app.get("/degree/progress/courses", requireLogin, async (req, res) => {
  const requirements = await loadRequirementsForUser(req.user)
  if (!requirements) {
    return res.status(404).json({ error: "Degree requirements not found" })
  }
  const courses = getInProgressCourses(requirements)

  res.status(200).json({
    courses: courses,
  })
})

app.get("/api/courses", async (req, res) => {
  try {
    const courses = await Course.find().sort({ _id: 1 }).exec()

    res.status(200).json(
      courses.map((course) => ({
        code: course.code,
        name: course.name,
        career: course.career,
        school: course.school,
        format: course.format,
        description: course.description,
        prerequisite: course.prerequisite,
      })),
    )
  } catch {
    res.status(500).json({
      error: "Could not load course information",
    })
  }
})

app.get("/student-courses", requireLogin, async (req, res) => {
  try {
    const studentCourses = await StudentCourse.find({
      userId: req.user._id,
    }).exec()

    res.status(200).json(
      studentCourses.map((course) => ({
        id: course._id,
        courseCode: course.courseCode,
        credits: course.credits,
        term: course.term,
        status: course.status,
        grade: course.grade,
      })),
    )
  } catch (err) {
    console.error(err)
    res.status(500).json({
      error: "Could not load student courses",
    })
  }
})

app.post("/student-courses", requireLogin, async (req, res) => {
  const { courseCode, credits, term, status, grade } = req.body || {}

  const code = typeof courseCode === "string" ? courseCode.trim() : ""
  const selectedTerm = typeof term === "string" ? term.trim() : ""
  const selectedGrade =
    typeof grade === "string" ? grade.trim().toUpperCase() : ""
  const validStatuses = ["completed", "in-progress", "not-started"]
  const validGrades = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F"]

  if (
    !code ||
    !/^(Spring|Summer|Fall) \d{4}$/.test(selectedTerm) ||
    typeof credits !== "number" ||
    !Number.isFinite(credits) ||
    credits <= 0 ||
    !validStatuses.includes(status)
  ) {
    return res.status(400).json({ error: "Invalid course information" })
  }

  if (status === "completed" && !validGrades.includes(selectedGrade)) {
    return res.status(400).json({ error: "Invalid grade" })
  }

  try {
    const course = await Course.findOne({ code }).exec()

    if (!course) {
      return res.status(404).json({ error: "Course not found" })
    }

    const existing = await StudentCourse.findOne({
      userId: req.user._id,
      courseCode: code,
    }).exec()

    if (existing) {
      return res.status(409).json({ error: "Course already added" })
    }

    const studentCourse = await StudentCourse.create({
      userId: req.user._id,
      courseCode: code,
      credits,
      term: selectedTerm,
      status,
      grade: status === "completed" ? selectedGrade : null,
    })

    res.status(201).json({
      message: "Course added successfully",
      course: studentCourse,
    })
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "Course already added" })
    }

    console.error(err)
    res.status(500).json({ error: "Could not add course" })
  }
})

app.patch("/student-courses/:id", requireLogin, async (req, res) => {
  const { term, status, grade } = req.body || {}
  const validStatuses = ["completed", "in-progress", "not-started"]
  const validGrades = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F"]

  if (term === undefined && status === undefined && grade === undefined) {
    return res.status(400).json({ error: "No course updates provided" })
  }

  if (
    (term !== undefined &&
      (typeof term !== "string" ||
        !/^(Spring|Summer|Fall) \d{4}$/.test(term.trim()))) ||
    (status !== undefined && !validStatuses.includes(status)) ||
    (grade !== undefined && grade !== null && typeof grade !== "string")
  ) {
    return res.status(400).json({ error: "Invalid course information" })
  }

  try {
    const studentCourse = await StudentCourse.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).exec()

    if (!studentCourse) {
      return res.status(404).json({ error: "Student course not found" })
    }

    const newStatus = status ?? studentCourse.status
    const newGrade =
      grade === undefined
        ? studentCourse.grade
        : typeof grade === "string"
          ? grade.trim().toUpperCase()
          : null

    if (newStatus === "completed" && !validGrades.includes(newGrade)) {
      return res.status(400).json({ error: "Invalid grade" })
    }

    if (term !== undefined) studentCourse.term = term.trim()
    studentCourse.status = newStatus
    studentCourse.grade = newStatus === "completed" ? newGrade : null

    await studentCourse.save()

    res.status(200).json({
      message: "Course updated successfully",
      course: studentCourse,
    })
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid course ID" })
    }

    console.error(err)
    res.status(500).json({ error: "Could not update course" })
  }
})

// calculate cumulative, major and minor GPAs from course grades and credits
app.post("/gpa-overview/calculate", requireLogin, (req, res) => {
  const courses = req.body?.courses

  if (!Array.isArray(courses) || courses.length === 0) {
    return res.status(400).json({
      error: "Please provide course data",
    })
  }

  for (const course of courses) {
    if (
      !course ||
      typeof course.credits !== "number" ||
      typeof course.gradePoint !== "number" ||
      !Number.isFinite(course.credits) ||
      !Number.isFinite(course.gradePoint) ||
      course.credits <= 0 ||
      course.gradePoint < 0 ||
      course.gradePoint > 4 ||
      !["major", "minor", "other"].includes(course.type)
    ) {
      return res.status(400).json({
        error: "Invalid course information",
      })
    }
  }

  const majorCourses = courses.filter((course) => course.type === "major")
  const minorCourses = courses.filter((course) => course.type === "minor")

  const creditsTaken = courses.reduce((sum, course) => sum + course.credits, 0)

  res.status(200).json({
    cumulativeGPA: calculateGPA(courses),
    majorGPA: calculateGPA(majorCourses),
    minorGPA: calculateGPA(minorCourses),
    creditsTaken: creditsTaken,
  })
})

export default app // ES module export style!
