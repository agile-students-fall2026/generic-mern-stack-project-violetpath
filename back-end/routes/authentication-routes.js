import express from 'express'
import User from '../models/User.js'
import Major from '../models/Major.js'

const checkPassword = password => {
  if (password.length < 6) return 'Password must be at least 6 characters long.'
  if (!/\d/.test(password)) return 'Password must contain at least one number'
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one upper case letter'
  if (!/[a-z]/.test(password)) return 'Password must contain at least one lower case letter'
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain at least one special character'
  return null
}

const isNyuEmail = email => /^[A-Za-z0-9._%+-]+@nyu\.edu$/.test(email)

const authenticationRouter = (requireLogin) => {
  const router = express.Router()

  router.post('/signup', async (req, res) => {
    const email = req.body.email
    const password = req.body.password
    const major = req.body.major

    if (!email || !password || !major) {
      res.status(400).json({
        error: 'All fields are required',
      })
      return
    }

    if (!isNyuEmail(email)) {
      res.status(400).json({
        error: 'Your email should be a NYU email address',
      })
      return
    }

    const passwordError = checkPassword(password)
    if (passwordError) {
      res.status(400).json({
        error: passwordError,
      })
      return
    }

    if (typeof major !== 'string') {
      res.status(400).json({
        error: 'Unknown major',
      })
      return
    }

    // try to create a new user
    try {
      const majorExists = await Major.exists({ name: major })
      if (!majorExists) {
        res.status(400).json({
          error: 'Unknown major',
        })
        return
      }

      // check whether an account with this email already exists in the database
      const existingUser = await User.findOne({ email: email }).exec()
      if (existingUser) {
        res.status(409).json({
          error: 'An account already exists with this email address',
        })
        return
      }

      const user = await new User({ email, password, major }).save()
      const token = user.generateJWT() // generate a signed token
      res.status(200).json({
        message: 'Signup Successful',
        token: token,
        email: user.email,
      })
      return
    }
    catch (err) {
      // two signups with the same email at the same moment
      if (err.code === 11000) {
        res.status(409).json({
          error: 'An account already exists with this email address',
        })
        return
      }
      // error saving user to database
      console.error(`Failed to save user: ${err}`)
      res.status(500).json({
        error: 'Error saving user to database.',
      })
      return
    }
  })

  router.post('/login', async function (req, res) {
    const email = req.body.email
    const password = req.body.password

    if (!email || !password) {
      res.status(400).json({
        error: 'Missing email or password',
      })
      return
    }

    if (!isNyuEmail(email)) {
      res.status(401).json({
        error: 'Invalid email or password',
      })
      return
    }

    // find this user in the database
    try {
      const user = await User.findOne({ email: email }).exec()
      // check if user was found and if the password is correct
      if (!user || !user.validPassword(password)) {
        res.status(401).json({
          error: 'Invalid email or password',
        })
        return
      }

      const token = user.generateJWT() // generate a signed token
      res.status(200).json({
        message: 'Login Successful',
        token: token,
        email: user.email,
      })
      return
    }
    catch (err) {
      // check error
      console.error(`Error looking up user: ${err}`)
      res.status(500).json({
        error: 'Error looking up user in database.',
      })
      return
    }
  })

  router.post('/change-password', requireLogin, async (req, res) => {
    const currentPassword = req.body.currentPassword
    const newPassword = req.body.newPassword

    if (!currentPassword || !newPassword) {
      res.status(400).json({
        error: 'Enter your current password and your new password',
      })
      return
    }

    try {
      const user = await User.findById(req.user._id).exec()
      if (!user) {
        res.status(401).json({
          error: 'Please sign in again',
        })
        return
      }

      const currentPasswordIsValid = await user.validPassword(currentPassword)
      if (!currentPasswordIsValid) {
        res.status(400).json({
          error: 'Current password is incorrect',
        })
        return
      }

      const passwordError = checkPassword(newPassword)
      if (passwordError) {
        res.status(400).json({
          error: passwordError,
        })
        return
      }

      user.password = newPassword
      await user.save()
      res.status(200).json({
        message: 'Password changed successfully',
      })
      return
    }
    catch {
      console.error('Failed to change password')
      res.status(500).json({
        error: 'Could not change password',
      })
      return
    }
  })

  return router
}

// export the router
export default authenticationRouter

