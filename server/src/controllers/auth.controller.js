const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../utils/token');

// POST /api/auth/register
async function register(req, res) {
  const { name, email, password } = req.valid.body;

  const exists = await User.exists({ email });
  if (exists) throw ApiError.conflict('An account with this email already exists');

  // Role is never taken from the request: new users are always engineers.
  const user = await User.create({ name, email, password });
  res.status(201).json({ success: true, data: { user: user.toPublic(), token: signToken(user) } });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.valid.body;

  const user = await User.findOne({ email }).select('+password');
  // Same message for "no user" and "wrong password", so attackers
  // cannot find out which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  res.json({ success: true, data: { user: user.toPublic(), token: signToken(user) } });
}

// GET /api/auth/me
async function me(req, res) {
  res.json({ success: true, data: { user: req.user.toPublic() } });
}

// GET /api/users  (for the "assign to" dropdown)
async function listUsers(_req, res) {
  const users = await User.find().sort({ name: 1 }).limit(200);
  res.json({ success: true, data: users.map((u) => u.toPublic()) });
}

module.exports = { register, login, me, listUsers };
