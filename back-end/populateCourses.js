import mongoose from 'mongoose'
import dotenv from 'dotenv'
import fs from 'fs'
import Course from './models/Course.js'
import { connectDB } from './db.js'

dotenv.config({ silent: true })

// populate the course catalog
const populateCourses = async () => {
  try {
    await connectDB()

    const courses = JSON.parse(
      fs.readFileSync(
        new URL('./mock-data/courses.json', import.meta.url),
        'utf8'
      )
    )

    for (const data of courses) {
      // check whether the course already exists
      const existing = await Course.findOne({
        code: data.code,
      }).exec()

      if (existing) {
        console.log(`${data.code}: Already exists`)
      }
      else {
        await new Course(data).save()
        console.log(`${data.code}: Saved`)
      }
    }

    console.log('Course catalog data populated successfully')
  }
  catch (err) {
    console.error(`Failed to populate courses: ${err.message}`)
    process.exitCode = 1
  }
  finally {
    await mongoose.connection.close()
  }
}

export default populateCourses