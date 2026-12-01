// a mongoose model of a major
import mongoose from 'mongoose'
const Schema = mongoose.Schema

// this is our mongoose model for a major
const MajorSchema = new Schema({
  name: {
    type: String,
    unique: true,
    required: true,
  },
})

// create a model from this schema
const Major = mongoose.model('Major', MajorSchema)

// export the model
export default Major