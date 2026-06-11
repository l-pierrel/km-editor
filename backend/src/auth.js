import jwt from 'jsonwebtoken';
import db from './db.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret-a-changer';

export function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, SECRET, { expiresIn: '7d' });
}

export function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Non authentifié' });

  let payload;
  try {
    payload = jwt.verify(token, SECRET);
  } catch {
    return res.status(401).json({ error: 'Session invalide ou expirée' });
  }

  // On s'assure que le compte référencé par le jeton existe toujours :
  // évite une erreur de clé étrangère si la base a été réinitialisée.
  const user = db.prepare('SELECT id, email FROM users WHERE id = ?').get(payload.id);
  if (!user) return res.status(401).json({ error: 'Compte introuvable, veuillez vous reconnecter' });

  req.user = user;
  next();
}
