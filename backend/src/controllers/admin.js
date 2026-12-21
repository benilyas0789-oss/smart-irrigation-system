import bcrypt from 'bcrypt'
import { randomUUID } from 'node:crypto'
import { col, audit } from '../config/db.js'
import { check } from '../middleware/auth.js'
import { schemas, id } from '../models/schema.js'
export async function change(req, kind) {
  const key = req.params.id ? id.parse(req.params.id) : randomUUID()
  const filter = { _id: key },
    collection = col(kind)
  const old = req.params.id ? await collection.findOne(filter) : null
  check(!req.params.id || old, 404, 'Élément introuvable')
  const del = req.method === 'DELETE'
  if (kind === 'users' && key === req.user._id)
    check(
      !del && req.body?.role === 'ADMIN',
      409,
      'Conservez votre compte administrateur',
    )
  if (kind === 'devices' && old)
    check(
      !del || !(await col('plots').findOne({ deviceId: old.deviceId })),
      409,
      'Supprimez la parcelle associée avant la carte',
    )
  if (kind === 'plots' && old)
    check(
      !old.pending && !old.cycle,
      409,
      'Arrêtez la pompe avant modification',
    )
  if (del) {
    await collection.deleteOne(filter)
    if (kind === 'users')
      await col('plots').updateMany({ users: key }, { $pull: { users: key } })
  } else {
    const schema =
      old && kind === 'users'
        ? schemas.users.partial({ password: true })
        : schemas[kind]
    const data = schema.parse(req.body)
    if (kind === 'users') {
      if (data.password) data.hash = await bcrypt.hash(data.password, 12)
      delete data.password
      data.version = (old?.version ?? -1) + 1
      data.notifications = old?.notifications ?? true
    }
    if (kind === 'devices' && old)
      check(
        old.deviceId === data.deviceId,
        409,
        'Identifiant matériel immuable',
      )
    if (kind === 'plots') {
      check(
        await col('devices').findOne({ deviceId: data.deviceId }),
        422,
        'Carte inconnue',
      )
      check(
        (await col('users').countDocuments({
          _id: { $in: data.users },
          role: 'USER',
        })) === data.users.length,
        422,
        'Affectation invalide',
      )
      if (old && old.deviceId !== data.deviceId)
        Object.assign(data, {
          latest: null,
          seen: null,
          online: null,
          created: new Date(),
          fault: false,
        })
      if (!old) data.created = new Date()
    }
    if (old) await collection.updateOne(filter, { $set: data })
    else await collection.insertOne({ _id: key, ...data })
  }
  await audit(req.user._id, req.method + ' ' + kind, key)
  return { _id: key }
}
