// a mongoose model of a user
import mongoose from 'mongoose'
const Schema = mongoose.Schema
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

// this is our mongoose model for a user
const UserSchema = new Schema({
  email: {
    type: String,
    unique: true,
    required: true,
  },
  password: {
    type: String,
    required: true,
  },
  major: {
    type: String,
    required: true,
  },
  firstName: {
    type: String,
    default: '',
  },
  middleName: {
    type: String,
    default: 'None',
  },
  lastName: {
    type: String,
    default: '',
  },
  studentId: {
    type: String,
    default: '',
  },
  universityId: {
    type: String,
    default: '',
  },
  minor: {
    type: String,
    default: 'None',
  },
  expectedGraduation: {
    type: String,
    default: '',
  },
  advisorName: {
    type: String,
    default:'',

  },
  advisorEmail: {
    type:String, 
    default:'',
  },
})

// hash the password before the user is saved
// mongoose provides hooks that allow us to run code before or after specific events
UserSchema.pre('save', async function () {
  const user = this
  // if the password has not changed, no need to hash it
  if (!user.isModified('password')) return
  // otherwise, the password is being modified, so hash it
  user.password = await bcrypt.hash(user.password, 10) // update the password to the hashed version
})

// mongoose allows us to attach methods to a model...

// compare a given password with the database hash
UserSchema.methods.validPassword = function (password) {
  return bcrypt.compareSync(password, this.password)
}

// return a JWT token for the user
UserSchema.methods.generateJWT = function () {
  const today = new Date()
  const exp = new Date(today)
  exp.setDate(today.getDate() + Number(process.env.JWT_EXP_DAYS)) // assuming an environment variable with num days in it

  return jwt.sign(
    {
      id: this._id,
      email: this.email,
      exp: parseInt(exp.getTime() / 1000),
    },
    process.env.JWT_SECRET
  )
}

// return the user information without sensitive data
UserSchema.methods.toAuthJSON = function () {
  return {
    email: this.email,
    token: this.generateJWT(),
  }
}

// create a model from this schema
const User = mongoose.model('User', UserSchema)

// export the model
export default User