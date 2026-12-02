// runs before any test file is loaded... gives the tests their own settings, so they work without a .env file
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret'
process.env.JWT_EXP_DAYS = process.env.JWT_EXP_DAYS || '7'