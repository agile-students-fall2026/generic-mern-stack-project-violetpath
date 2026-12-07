import mongoose from 'mongoose'
import dotenv from 'dotenv'
import fs from 'fs'
import DegreeRequirement from './models/DegreeRequirement.js'
import { connectDB } from './db.js'

dotenv.config({ silent: true })

// keep only the fields the database model stores for a course
const toCourse = (course) => ({
  code: course.code,
  title: course.title,
  credits: course.credits,
})

// copy the groups of one section, keeping only the fields we store
const toGroups = (groups) => groups.map(group => ({
  name: group.name,
  courses: group.courses.map(toCourse),
}))

// add the database records for the majors, core, electives, and minors
const buildRecords = (data) => [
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
      courses: data.generalElectives.courses.map(toCourse),
    }],
  },
  ...data.minorDetails.map(minor => ({
    program: 'minor',
    name: minor.name,
    creditsRequired: minor.creditsTaken + minor.creditsLeft,
    groups: [{
      name: minor.name,
      courses: minor.courses.map(toCourse),
    }],
  })),
]

// load the degree requirements into the database
const populateDegreeRequirements = async () => {
  try {
    await connectDB()

    const data = JSON.parse(
      fs.readFileSync(
        new URL('./mock-data/requirements.json', import.meta.url),
        'utf8'
      )
    )

    for (const record of buildRecords(data)) {
      // check whether this program already exists
      const existing = await DegreeRequirement.findOne({
        program: record.program,
        name: record.name,
      }).exec()

      if (existing) {
        console.log(`${record.program} ${record.name}: Already exists`)
      }
      else {
        await new DegreeRequirement(record).save()
        console.log(`${record.program} ${record.name}: Saved`)
      }
    }

    console.log('Degree requirements populated successfully')
  }
  catch (err) {
    console.error(`Failed to populate degree requirements: ${err.message}`)
    process.exitCode = 1
  }
  finally {
    await mongoose.connection.close()
  }
}

export default populateDegreeRequirements