import jwt from 'jsonwebtoken'
import { col, config } from '../config/db.js'
export function check(ok, code = 403, message = 'Accès interdit') {
  if (!ok) throw Object.assign(new Error(message), { codeHTTP: code })
}
export async function auth(req, res, next) {
  let claims
  try {
    claims = jwt.verify(
      req.headers.authorization?.match(/^Bearer (.+)$/)?.[1],
      config.JWT_SECRET,
      { algorithms: ['HS256'] },
    )
  } catch {
    check(false, 401, 'Session expirée')
  }
  req.user = await col('users').findOne(
    { _id: claims.sub, version: claims.version },
    { projection: { hash: 0 } },
  )
  check(req.user, 401, 'Session expirée')
  req.admin = req.user.role === 'ADMIN'
  req.scope = req.admin ? {} : { users: req.user._id }
  next()
}
export function admin(req, res, next) {
  check(req.admin)
  next()
}
