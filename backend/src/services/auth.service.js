import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';
import { env } from '../config/env.js';

const httpError = (status, message) => Object.assign(new Error(message), { status });

const signToken = (user) =>
  jwt.sign({ sub: user.id }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresIn });

const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email });

export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await User.create({ name, email, passwordHash });
    return { user: publicUser(user), token: signToken(user) };
  } catch (err) {
    if (err.code === 11000) throw httpError(409, 'Email already registered');
    throw err;
  }
}


export async function loginUser({ email, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail })
    .select('+passwordHash');

  const valid = user && (await bcrypt.compare(password, user.passwordHash));

  if (!valid) {
    throw httpError(401, 'Invalid email or password');
  }

  return { user: publicUser(user), token: signToken(user) };
}


export async function getUserById(id) {
  const user = await User.findById(id);
  if (!user) throw httpError(401, 'User no longer exists');
  return publicUser(user);
}