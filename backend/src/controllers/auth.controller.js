import { registerUser, loginUser, getUserById } from '../services/auth.service.js';

export async function register(req, res, next) {
  try {
    res.status(201).json(await registerUser(req.body));
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    res.json(await loginUser(req.body));
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    res.json({ user: await getUserById(req.user.id) });
  } catch (err) {
    next(err);
  }
}