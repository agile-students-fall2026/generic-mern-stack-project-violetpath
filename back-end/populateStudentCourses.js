import mongoose from 'mongoose'
import dotenv from 'dotenv'
import User from './models/User.js'
import StudentCourse from './models/StudentCourse.js'
import { connectDB } from './db.js'

dotenv.config({ silent: true })

// populate sample course records for a test student
const populateStudentCourses = async (email) => {
  try {
    if (!email) {
      console.log('Test student email is required')
      return
    }

    await connectDB()

    const user = await User.findOne({
      email: email,
    }).exec()

    if (!user) {
      console.log('User not found')
      return
    }

    // sample student course data
    const courses = [
      {
        courseCode: 'CSCI-UA 101',
        credits: 4,
        term: 'Fall 2026',
        status: 'completed',
        grade: 'A',
      },
      {
        courseCode: 'CSCI-UA 102',
        credits: 4,
        term: 'Fall 2026',
        status: 'completed',
        grade: 'B',
      },
      {
        courseCode: 'MATH-UA 102',
        credits: 4,
        term: 'Fall 2026',
        status: 'completed',
        grade: 'A-',
      },
      {
        courseCode: 'CSCI-UA 310',
        credits: 4,
        term: 'Spring 2027',
        status: 'in-progress',
        grade: null,
      },
    ]

    for (const data of courses) {
      const existing = await StudentCourse.findOne({
        userId: user._id,
        courseCode: data.courseCode,
      }).exec()

      if (existing) {
        console.log(`${data.courseCode}: Already exists`)
      }
      else {
        await new StudentCourse({
          userId: user._id,
          ...data,
        }).save()

        console.log(`${data.courseCode}: Saved`)
      }
    }

    console.log('Sample student course data populated successfully')
  }
  catch (err) {
    console.error(`Failed to populate student courses: ${err.message}`)
    process.exitCode = 1
  }
  finally {
    await mongoose.connection.close()
  }
}

export default populateStudentCourses