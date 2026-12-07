// a mongoose model of a major or minor and the courses it requires
import mongoose from 'mongoose'
const Schema = mongoose.Schema

// one course that counts toward a requirement
const RequiredCourseSchema = new Schema({
  code: {
    type: String,
    required: true,
    trim: true,
  },
  title: {
    type: String,
    required: true,
  },
  credits: {
    type: Number,
    required: true,
  },
}, { _id: false })

// a named group of courses, such as "Mathematics Courses"
const RequirementGroupSchema = new Schema({
  name: {
    type: String,
    required: true,
  },
  courses: [RequiredCourseSchema],
}, { _id: false })

// this is our mongoose model for degree requirements
const DegreeRequirementSchema = new Schema({
  program: {
    type: String,
    required: true,
    enum: ['major', 'minor', 'core', 'generalElectives'],
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
    coursesRequired: {
    type: Number,
    default: null,
  },
  creditsRequired: {
    type: Number,
    required: true,
  },
  groups: [RequirementGroupSchema],
})

// a program name is unique within its type, so there is one "Math" minor
DegreeRequirementSchema.index({ program: 1, name: 1 }, { unique: true })

const DegreeRequirement = mongoose.model('DegreeRequirement', DegreeRequirementSchema)

export default DegreeRequirement