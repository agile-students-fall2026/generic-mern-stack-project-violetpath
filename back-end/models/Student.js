// a mongoose model of a student's profile
import mongoose from 'mongoose'
const Schema = mongoose.Schema

// this is our mongoose model for student information
const StudentSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  firstName: {
    type: String,
    required: true,
    trim: true,
  },
  middleName: {
    type: String,
    default: 'None',
    trim: true,
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
  },
  studentId: {
    type: String,
    required: true,
    trim: true,
    match: /^[A-Za-z]+\d{4}$/,
  },
  universityId: {
    type: String,
    required: true,
    trim: true,
    match: /^N\d{8}$/,
  },
  major: {
    type: String,
    required: true,
    trim: true,
  },
  minor: {
    type: String,
    default: 'None',
    trim: true,
  },
  expectedGraduation: {
    type: String,
    required: true,
    match: /^(Spring|Fall) \d{4}$/,
  },
})

const Student = mongoose.model('Student', StudentSchema)

export default Student