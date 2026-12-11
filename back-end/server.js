#!/usr/bin/env node

// import the express app
import server from './app.js'
import { connectDB } from './db.js'
import mongoose from 'mongoose'

// which port to listen for HTTP(S) requests
const port = process.env.PORT || 3000

let listener

// connect to MongoDB first, then start listening to the port
connectDB()
  .then(() => {
    listener = server.listen(port, () => {
      console.log(`Server running on port: ${port}`)
    })
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message)
    process.exit(1)
  })

// a function to stop listening to the port and close the DB connection
const close = async () => {
  if (listener) {
    listener.close()
  }
  await mongoose.connection.close()
}

// export the close function
export { close }
