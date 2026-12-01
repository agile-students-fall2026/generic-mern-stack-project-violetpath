
// a mongoose model of a student's target GPA
import mongoose from 'mongoose'
const Schema = mongoose.Schema

// this is our mongoose model for target GPA
const TargetGPASchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    required: true,
    unique: true,
  },
  targetGPA: {
  type: Number,
  required: true,
  min: 0,
  max: 4,
},
futureCredits: {
  type: Number,
  required: true,
  min: 1,
},
})

// create a model from this schema
const TargetGPA = mongoose.model('TargetGPA', TargetGPASchema)

// export the model
export default TargetGPA