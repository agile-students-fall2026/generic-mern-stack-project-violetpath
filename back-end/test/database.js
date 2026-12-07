import mongoose from 'mongoose'
import { connectDB } from '../db.js'

// connect to MongoDB once before any test runs
before(async function () {
  this.timeout(20000)
  if (mongoose.connection.readyState === 0) {
    await connectDB()
  }
})

// close the connection after all tests finish
after(async function () {
  this.timeout(20000)
  await mongoose.disconnect()
})