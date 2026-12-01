import mongoose from 'mongoose'
import dotenv from 'dotenv'
import User from './models/User.js'
import TargetGPA from './models/TargetGPA.js'
import { connectDB } from './db.js'

dotenv.config({ silent: true })

const populateTargetGPA = async (email) => {
  try {
    // connect to MongoDB
    await connectDB()

    // find the user in the database
    const user = await User.findOne({ email: email }).exec()

    if (!user) {
      console.log('User not found')
      return
    }

    // check whether target GPA data already exists
    const existing = await TargetGPA.findOne({
      userId: user._id,
    }).exec()

    if (existing) {
      console.log('Target GPA data already exists')
      console.log(existing)
      return
    }

    // save sample target GPA data
    const target = await new TargetGPA({
      userId: user._id,
      targetGPA: 3.7,
      futureCredits: 56,
    }).save()

    // find the saved target GPA data
    const savedTarget = await TargetGPA.findOne({
      _id: target._id,
    }).exec()

    console.log('Target GPA data saved successfully')
    console.log(savedTarget)
  }
  catch (err) {
    console.error(`Failed to save target GPA data: ${err.message}`)
    process.exitCode = 1
  }
  finally {
    await mongoose.connection.close()
  }
}

export default populateTargetGPA
