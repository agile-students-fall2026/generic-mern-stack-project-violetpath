// a mongoose model of a course a student has taken or is taking
import mongoose from 'mongoose'
const Schema = mongoose.Schema

// this is our mongoose model for a student's courses
const StudentCourseSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  courseCode: {
    type: String,
    required: true,
    trim: true,
  },
  credits: {
    type: Number,
    required: true,
    min: 0,
  },
  term: {
    type: String,
    required: true,
    trim: true,
  },
  status: {
    type: String,
    required: true,
    enum: ['completed', 'in-progress', 'not-started'],
  },
  grade: {
    type: String,
    default: null,
  },
})

// a student can only have one record for each course
StudentCourseSchema.index({ userId: 1, courseCode: 1 }, { unique: true })

const StudentCourse = mongoose.model('StudentCourse', StudentCourseSchema)

export default StudentCourse