// a mongoose model of course information
import mongoose from 'mongoose'
const Schema = mongoose.Schema

// this is our mongoose model for courses
const CourseSchema = new Schema({
  code: {
    type: String,
    required: true,
    unique: true,
  },
  name: {
    type: String,
    required: true,
  },
  career: {
    type: String,
    required: true,
  },
  school: {
    type: String,
    required: true,
  },
  format: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  prerequisite: {
    type: String,
    required: true,
  },
})

const Course = mongoose.model('Course', CourseSchema)

export default Course