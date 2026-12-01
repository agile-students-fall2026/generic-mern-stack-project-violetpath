// get the token, or null if there is none
export const getToken = () => localStorage.getItem('token')

// true if there is a token and it has not expired yet
export const isLoggedIn = () => {
  const token = getToken()
  if (!token) return false

  try {
    // the middle part of a JWT is the payload... it is only encoded, not encrypted, so the client can read it
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.exp * 1000 > Date.now() // exp is in seconds
  } catch {
    return false // not a valid token
  }
}

// log out by deleting the token from local storage
export const logout = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('email')
}