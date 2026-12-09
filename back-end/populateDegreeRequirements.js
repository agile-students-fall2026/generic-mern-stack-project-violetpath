import mongoose from 'mongoose'
import dotenv from 'dotenv'
import fs from 'fs'
import DegreeRequirement from './models/DegreeRequirement.js'
import { connectDB } from './db.js'

dotenv.config({ silent: true })

// populate the degree requirements
const populateDegreeRequirements = async () => {
  try {
    await connectDB()

    const requirements = JSON.parse(
      fs.readFileSync(
        new URL('./mock-data/requirements.json', import.meta.url),
        'utf8'
      )
    )

    const programs = [
      {
        program: 'major',
        name: requirements.major.name,
        creditsRequired: requirements.major.creditsTaken + requirements.major.creditsLeft,
        groups: requirements.major.groups.map(group => ({
          name: group.name,
          courses: group.courses.map(course => ({
            code: course.code,
            title: course.title,
            credits: course.credits,
          })),
        })),
      },
    ]
        programs.push({
      program: 'core',
      name: requirements.core.name,
      creditsRequired: requirements.core.creditsTaken + requirements.core.creditsLeft,
      groups: requirements.core.groups.map(group => ({
        name: group.name,
        courses: group.courses.map(course => ({
          code: course.code,
          title: course.title,
          credits: course.credits,
        })),
      })),
    })

    programs.push({
      program: 'generalElectives',
      name: requirements.generalElectives.name,
      creditsRequired: requirements.generalElectives.creditsTaken + requirements.generalElectives.creditsLeft,
      groups: [
        {
          name: requirements.generalElectives.name,
          courses: requirements.generalElectives.courses.map(course => ({
            code: course.code,
            title: course.title,
            credits: course.credits,
          })),
        },
      ],
    })
    // add minor requirements
    for (const minor of requirements.minorDetails) {
      programs.push({
        program: 'minor',
        name: minor.name,
        creditsRequired: minor.creditsTaken + minor.creditsLeft,
        groups: [
          {
            name: `${minor.name} Courses`,
            courses: minor.courses.map(course => ({
              code: course.code,
              title: course.title,
              credits: course.credits,
            })),
          },
        ],
      })
    }

    // replace all major records with the majors in cas-majors.json
    // core, general electives and minors are not deleted
    const casMajors = JSON.parse(
      fs.readFileSync(
        new URL('./mock-data/cas-majors.json', import.meta.url),
        'utf8'
      )
    )
    const result = await DegreeRequirement.deleteMany({ program: 'major' }).exec()
    console.log(`Deleted ${result.deletedCount} old major records`)

    // use the bulletin majors instead of the mock major from requirements.json
    const otherPrograms = programs.filter(data => data.program !== 'major')
    programs.length = 0
    programs.push(...otherPrograms, ...casMajors)

    for (const data of programs) {
      // check whether the program already exists
      const existing = await DegreeRequirement.findOne({
        program: data.program,
        name: data.name,
      }).exec()

      if (existing) {
        console.log(`${data.name}: Already exists`)
      }
      else {
        await new DegreeRequirement(data).save()
        console.log(`${data.name}: Saved`)
      }
    }

    console.log('Degree requirement data populated successfully')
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