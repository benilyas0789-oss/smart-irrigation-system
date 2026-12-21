import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import mqtt from 'mqtt'
import { col, connect, mongo } from '../backend/src/config/db.js'
import { email, password } from '../backend/src/models/schema.js'
import { seed } from './seed.js'

const env = new URL('../backend/.env', import.meta.url)
let hidden = false
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk)
    done()
  },
})
const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 })
async function secret(prompt) {
  process.stdout.write(prompt + ' (saisie masquée) : ')
  hidden = true
  try {
    return await rl.question('')
  } finally {
    hidden = false
    console.log()
  }
}
rl.on('SIGINT', () => process.exit(130))

async function setup() {
  if (!process.stdin.isTTY) throw Error('Ouvrez un terminal interactif.')
  await mongo.connect()
  if (await col('users').countDocuments({ role: 'ADMIN' })) {
    console.log('Administrateur déjà créé. Lancez npm.cmd start.')
    return
  }
  const existing = existsSync(env)
  let pass = process.env.MQTT_PASSWORD
  for (;;) {
    if (!pass && !existing) pass = await secret('Mot de passe Mosquitto de backend_teamA')
    if (!pass || /[\r\n']/.test(pass)) {
      console.log('Saisie vide ou incompatible avec le fichier de configuration.')
    } else {
      try {
        const client = await mqtt.connectAsync(process.env.MQTT_URL || 'mqtt://127.0.0.1:1883', {
          username: process.env.MQTT_USER || 'backend_teamA',
          password: pass, reconnectPeriod: 0, connectTimeout: 5000,
        })
        await client.endAsync()
        console.log('Connexion Mosquitto validée.')
        break
      } catch (err) {
        const code = String(err.code || '')
        if (['4', '5', '134', '135'].includes(code)) {
          console.log('Mosquitto a refusé la connexion du compte backend_teamA. Utilisez son mot de passe MQTT, pas celui de la carte ou du site.')
        } else if (code === 'ECONNREFUSED') {
          throw Error('Broker MQTT inaccessible. Vérifiez le service Mosquitto et son port.')
        } else if (code === 'ETIMEDOUT' || /timeout/i.test(err.message)) {
          throw Error('Délai MQTT dépassé. Vérifiez l’adresse du broker et la connexion.')
        } else {
          throw Error('Erreur du client MQTT (' + (code || err.name) + ').')
        }
      }
    }
    if (existing) throw Error('Vérifiez backend/.env.')
    pass = null
  }
  let address
  do {
    address = email.safeParse((await rl.question('E-mail du premier administrateur Irriga : ')).trim())
    if (!address.success) console.log('Adresse invalide.')
  } while (!address.success)
  let admin
  for (;;) {
    admin = await secret('Nouveau mot de passe Irriga, 10 caractères minimum')
    if (!password.safeParse(admin).success || admin === pass) {
      console.log('Utilisez un mot de passe différent de MQTT, entre 10 caractères et 72 octets.')
    } else if (admin === await secret('Confirmez le mot de passe Irriga')) break
    else console.log('Les deux saisies sont différentes.')
  }
  await connect()
  if (!existing) {
    writeFileSync(env, [
      'MONGODB_URI=mongodb://127.0.0.1:27017/smart_irrigation',
      'JWT_SECRET=' + randomBytes(48).toString('hex'),
      'MQTT_URL=mqtt://127.0.0.1:1883',
      'MQTT_USER=backend_teamA',
      "MQTT_PASSWORD='" + pass + "'",
      'PORT=5000', '',
    ].join('\n'), { flag: 'wx', mode: 0o600 })
  }
  await seed(address.data, admin)
  console.log('Lancez npm.cmd start puis ouvrez http://127.0.0.1:5000')
}
try {
  await setup()
} catch (err) {
  console.error(err.name === 'MongoServerSelectionError' ? 'MongoDB inaccessible.' : err.message)
  process.exitCode = 1
} finally {
  rl.close()
  await mongo.close()
}
