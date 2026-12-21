import { randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import { col, connect, mongo } from '../backend/src/config/db.js'
import { schemas } from '../backend/src/models/schema.js'
import { pathToFileURL } from 'node:url'

export async function seed(email, password) {
  const input = schemas.users.parse({
    email,
    password,
    role: 'ADMIN',
    name: 'Administration',
  })
  if (await col('users').countDocuments({ role: 'ADMIN' }))
    throw Error('Un administrateur existe déjà')
  const admin = randomUUID()
  await col('users').insertOne({
    _id: admin,
    email: input.email,
    name: input.name,
    role: 'ADMIN',
    hash: await bcrypt.hash(password, 12),
    version: 0,
    notifications: true,
  })
  await col('devices').updateOne(
    { deviceId: 'esp32-01' },
    { $setOnInsert: { _id: randomUUID(), name: 'ESP32 principal' } },
    { upsert: true },
  )
  await col('plots').updateOne(
    { deviceId: 'esp32-01' },
    {
      $setOnInsert: {
        _id: randomUUID(),
        name: 'Parcelle 01',
        users: [],
        minimum: 35,
        target: 50,
        secondsPerPoint: 1,
        mode: 'manual',
        created: new Date(),
      },
    },
    { upsert: true },
  )
  console.log('Administrateur et parcelle initialisés.')
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await connect()
    await seed(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD)
  } finally {
    await mongo.close()
  }
}
