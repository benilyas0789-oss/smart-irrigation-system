import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { col, config, audit } from '../config/db.js'
import { auth, admin, check } from '../middleware/auth.js'
import { duration, email, id } from '../models/schema.js'
import { serial, view, issue } from '../services/control.js'
import { change } from '../controllers/admin.js'
export const api = Router()
api.post(
  '/login',
  rateLimit({
    windowMs: 60000,
    limit: 15,
    message: { error: 'Trop de tentatives' },
  }),
  async (req, res) => {
    const input = z
      .strictObject({ email, password: z.string().min(1).max(100) })
      .parse(req.body)
    const u = await col('users').findOne({ email: input.email })
    check(
      u && (await bcrypt.compare(input.password, u.hash)),
      401,
      'Identifiants incorrects',
    )
    await audit(u._id, 'Connexion', u.email)
    res.json({
      token: jwt.sign({ sub: u._id, version: u.version }, config.JWT_SECRET, {
        expiresIn: '4h',
      }),
    })
  },
)
api.use(auth)
api.get('/me', (req, res) => res.json(req.user))
api.patch('/me', async (req, res) => {
  const data = z.strictObject({ notifications: z.boolean() }).parse(req.body)
  await col('users').updateOne({ _id: req.user._id }, { $set: data })
  await audit(req.user._id, 'Préférences', req.user.name)
  res.json(data)
})
api.get('/plots', async (req, res) => {
  const list = await col('plots').find(req.scope).sort({ name: 1 }).toArray()
  res.json(
    list.map((p) => {
      if (!req.admin) delete p.users
      return view(p)
    }),
  )
})
async function allowed(req) {
  const p = await col('plots').findOne({
    _id: id.parse(req.params.id),
    ...req.scope,
  })
  check(p)
  return p
}
api.post('/plots/:id/commands', async (req, res) => {
  const input = z.strictObject({ durationSec: duration }).parse(req.body)
  res
    .status(202)
    .json(
      await serial(async () =>
        issue(await allowed(req), input.durationSec, req.user._id),
      ),
    )
})
api.get('/plots/:id/history', async (req, res) => {
  const p = await allowed(req)
  const period = z
    .enum(['1', '24', '168', '720'])
    .parse(req.query.hours || '24')
  const hours = Number(period)
  const source = z.enum(['real', 'simulated']).optional().parse(req.query.source)
    ?? p.latest?.source ?? 'real'
  const filter = {
    plotId: p._id,
    source,
    at: { $gte: new Date(Date.now() - hours * 3600000) },
  }
  const groups = await col('measurements')
    .aggregate([
      { $match: filter },
      { $sort: { at: 1 } },
      {
        $group: {
          _id: {
            $dateTrunc: { date: '$at', unit: 'second', binSize: hours * 30 },
          },
          at: { $last: '$at' },
          soilMoisture: { $avg: '$soilMoisture' },
          temperature: { $avg: '$temperature' },
          airHumidity: { $avg: '$airHumidity' },
          sources: { $addToSet: '$source' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ])
    .toArray()
  const distribution = await col('measurements')
    .aggregate([
      { $match: filter },
      {
        $bucket: { groupBy: '$soilMoisture', boundaries: [0, 25, 50, 75, 101] },
      },
    ])
    .toArray()
  const list = (kind, q) =>
    col(kind).find(q).sort({ at: -1 }).limit(100).toArray()
  const mine = req.admin ? filter : { ...filter, actor: req.user._id }
  const [commands, cycles, alerts] = await Promise.all([
    list('commands', mine),
    list('irrigationCycles', mine),
    list('alerts', { plotId: p._id, $or: [{ open: true }, { at: filter.at }] }),
  ])
  res.json({ source, groups, commands, cycles, alerts, distribution })
})
api.get('/events', async (req, res) =>
  res.json(
    await col('auditLogs')
      .find(req.admin ? {} : { actor: req.user._id })
      .sort({ at: -1 })
      .limit(100)
      .toArray(),
  ),
)
for (const kind of ['users', 'devices', 'plots']) {
  if (kind !== 'plots')
    api.get('/' + kind, admin, async (req, res) =>
      res.json(
        await col(kind)
          .find({}, { projection: { hash: 0 } })
          .toArray(),
      ),
    )
  for (const [method, path] of [
    ['post', ''],
    ['put', '/:id'],
    ['delete', '/:id'],
  ]) {
    api[method]('/' + kind + path, admin, async (req, res) =>
      res.json(await serial(() => change(req, kind))),
    )
  }
}
