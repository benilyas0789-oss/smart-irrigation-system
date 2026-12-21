import { MongoClient } from 'mongodb'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const env = fileURLToPath(new URL('../../.env', import.meta.url))
if (existsSync(env)) process.loadEnvFile(env)
export const config = process.env
export const mongo = new MongoClient(
  config.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_irrigation',
  { serverSelectionTimeoutMS: 4000 },
)
export const db = mongo.db()
export const col = (name) => db.collection(name)
export const audit = (actor, action, subject) =>
  col('auditLogs').insertOne({ actor, action, subject, at: new Date() })
export async function connect() {
  await mongo.connect()
  for (const [name, key, options] of [
    ['users', { email: 1 }, { unique: true }],
    ['devices', { deviceId: 1 }, { unique: true }],
    ['plots', { deviceId: 1 }, { unique: true }],
    ['plots', { users: 1 }],
    ['measurements', { plotId: 1, at: -1 }, { unique: true }],
    ['measurements', { at: 1 }, { expireAfterSeconds: 7776000 }],
    [
      'alerts',
      { plotId: 1, type: 1 },
      { unique: true, partialFilterExpression: { open: true } },
    ],
    ['alerts', { plotId: 1, at: -1 }],
    ['commands', { plotId: 1, at: -1 }],
    ['commands', { actor: 1, at: -1 }],
    ['irrigationCycles', { plotId: 1, at: -1 }],
    ['auditLogs', { at: -1 }],
  ])
    await col(name).createIndex(key, options)
}
