// Démonstration isolée, uniquement sur 127.0.0.1. Aucun accès au broker du kit.
import { randomBytes, randomUUID } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import mqtt from 'mqtt'
import bcrypt from 'bcrypt'
const key = () => randomBytes(24).toString('hex')
const demoPort = 31885
const database = 'irriga_demo_' + randomUUID().replaceAll('-', '')
Object.assign(process.env, {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/' + database,
  JWT_SECRET: key(),
  MQTT_USER: 'backend_teamA',
  MQTT_PASSWORD: key(),
  MQTT_URL: 'mqtt://127.0.0.1:' + demoPort,
})
const { connect, col, mongo, db } = await import('./src/config/db.js')
const { seed } = await import('../database/seed.js')
const { startBroker, monitor, root } = await import('./src/mqtt/client.js')
const { app } = await import('./server.js')
const path = mkdtempSync(join(tmpdir(), 'irriga-'))
const bin = process.platform === 'win32' ? 'C:/Program Files/Mosquitto/' : ''
const devicePassword = key()
const deviceId = 'esp32-01',
  base = root + deviceId + '/'
const files = ['passwd', 'acl', 'broker.conf']
function cleanup() {
  for (const file of files)
    try {
      unlinkSync(join(path, file))
    } catch {}
  try {
    rmdirSync(path)
  } catch {}
}
process.on('exit', cleanup)
writeFileSync(
  join(path, 'passwd'),
  'backend_teamA:' +
    process.env.MQTT_PASSWORD +
    '\nesp32_teamA:' +
    devicePassword +
    '\n',
  { mode: 0o600 },
)
execFileSync(bin + 'mosquitto_passwd', ['-U', 'passwd'], { cwd: path })
writeFileSync(
  join(path, 'acl'),
  ['backend_teamA', 'esp32_teamA']
    .map(
      (name, i) =>
        'user ' +
        name +
        '\n' +
        ['telemetry', 'events', 'status', 'ack', 'command']
          .map(
            (k) =>
              'topic ' +
              ((k === 'command') === !i ? 'write' : 'read') +
              ' ' +
              base +
              k,
          )
          .join('\n'),
    )
    .join('\n'),
)
writeFileSync(
  join(path, 'broker.conf'),
  'listener ' +
    demoPort +
    ' 127.0.0.1\nallow_anonymous false\npassword_file passwd\nacl_file acl\n',
)
const broker = spawn(bin + 'mosquitto', ['-c', 'broker.conf'], {
  cwd: path,
  windowsHide: true,
  stdio: 'ignore',
})
process.on('exit', () => broker.kill())
broker.on('exit', () => {
  if (!closing) {
    console.error('Broker de démonstration indisponible')
    process.exit(1)
  }
})
let closing = false
await connect()
const pass = key().slice(0, 16)
await seed('admin@irriga.test', pass)
const user = randomUUID()
await col('users').insertOne({
  _id: user,
  name: 'Utilisateur test',
  email: 'user@irriga.test',
  hash: await bcrypt.hash(pass, 12),
  role: 'USER',
  version: 0,
  notifications: true,
})
const plot = await col('plots').findOneAndUpdate(
  { deviceId },
  { $set: { users: [user] } },
)
const now = Date.now()
await col('measurements').insertMany(
  Array.from({ length: 144 }, (_, i) => {
    const timestamp = now - (144 - i) * 600000
    return {
      timestamp,
      deviceId,
      plotId: plot._id,
      at: new Date(timestamp),
      source: 'simulated',
      temperature: 24 + 2 * Math.sin(i / 12),
      airHumidity: 63 + 4 * Math.cos(i / 20),
      soilMoisture:
        50 - (i * 20) / 144 + Math.sin(i / 6) + Math.sin(i / 2) * 0.45,
      pump: false,
    }
  }),
)
const backend = startBroker()
await once(backend, 'connect')
const board = mqtt.connect(process.env.MQTT_URL, {
  username: 'esp32_teamA',
  password: devicePassword,
  will: { topic: base + 'status', payload: 'offline', retain: true, qos: 1 },
})
let until = 0,
  soil = 30
const emit = (kind, data) =>
  board.publish(
    base + kind,
    JSON.stringify({
      ...data,
      deviceId,
      source: 'simulated',
      timestamp: Date.now(),
      pump: Date.now() < until,
    }),
  )
function sample() {
  soil = Math.min(100, Math.max(25, soil + (Date.now() < until ? 2 : -0.01)))
  emit('telemetry', {
    soilMoisture: Math.round(soil * 10) / 10,
    temperature: 26,
    airHumidity: 62,
  })
}
board.on('message', (_, buf) => {
  const { durationSec, commandId } = JSON.parse(buf.toString())
  until = Date.now() + durationSec * 1000
  emit('ack', { durationSec, commandId })
})
await once(board, 'connect')
await board.subscribeAsync(base + 'command')
board.publish(base + 'status', 'online', { retain: true })
sample()
const interval = setInterval(sample, 2000),
  watch = monitor()
const server = app().listen(5050, '127.0.0.1', () => {
  console.log(
    'http://127.0.0.1:5050 · admin@irriga.test ou user@irriga.test · mot de passe temporaire ' +
      pass,
  )
})
async function stop() {
  if (closing) return
  closing = true
  clearInterval(interval)
  clearInterval(watch)
  server.close()
  board.end(true)
  backend.end(true)
  broker.kill()
  if (
    db.databaseName === database &&
    /^irriga_demo_[a-f0-9]{32}$/.test(database)
  )
    await db.dropDatabase()
  await mongo.close()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
if (process.send) {
  process.send({ pass })
  process.on('message', (msg) => {
    if (msg === 'stop') stop()
    if (msg === 'offline') {
      clearInterval(interval)
      board.publish(base + 'status', 'offline', { retain: true })
    }
  })
}
