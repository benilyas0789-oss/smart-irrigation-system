import { fork } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
const child = fork(new URL('../demo.js', import.meta.url), [], { silent: true })
child.stderr.pipe(process.stderr)
const url = 'http://127.0.0.1:5050'
try {
  const [{ pass }] = await Promise.race([
    once(child, 'message'),
    once(child, 'exit').then(() => {
      throw Error('Démo arrêtée')
    }),
  ])
  const request = async (
    token,
    path,
    body,
    method = body ? 'POST' : 'GET',
    status = 200,
  ) => {
    const res = await fetch(url + '/api/' + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    const json = await res.json()
    assert.equal(res.status, status, path + ' ' + (json.error || res.status))
    return json
  }
  const login = async (email) =>
    (await request('', 'login', { email, password: pass })).token
  const admin = await login('admin@irriga.test'),
    user = await login('user@irriga.test')
  const get = async () => (await request(admin, 'plots'))[0]
  async function until(test) {
    for (let n = 0; n < 45; n++) {
      const p = await get()
      if (test(p)) return p
      await delay(200)
    }
    throw Error('Délai dépassé ' + test)
  }
  const p = await until((x) => x.live)
  const path = 'plots/' + p._id
  console.log('Mesure MQTT reçue')
  await request('', 'me', null, 'GET', 401)
  await request(user, 'users', null, 'GET', 403)
  await request(user, path + '/commands', { durationSec: 61 }, 'POST', 422)
  const u = await request(admin, 'users', {
    email: 'sample@irriga.test',
    name: 'Test',
    password: pass,
    role: 'USER',
  })
  const other = await login('sample@irriga.test')
  await request(other, path + '/history', null, 'GET', 403)
  await request(other, path + '/commands', { durationSec: 5 }, 'POST', 403)
  const device = await request(admin, 'devices', {
    deviceId: 'esp-test',
    name: 'Carte test',
  })
  const extra = {
    name: 'Essai',
    deviceId: 'esp-test',
    mode: 'manual',
    minimum: 25,
    target: 40,
    secondsPerPoint: 1,
    users: [u._id],
  }
  const second = await request(admin, 'plots', extra)
  assert.equal((await request(other, 'plots'))[0]._id, second._id)
  await request(
    admin,
    'plots/' + second._id,
    { ...extra, minimum: 60 },
    'PUT',
    422,
  )
  await request(admin, 'devices/' + device._id, null, 'DELETE', 409)
  await request(admin, 'plots/' + second._id, null, 'DELETE')
  await request(admin, 'devices/' + device._id, null, 'DELETE')
  await request(user, 'me', { notifications: false }, 'PATCH')
  assert.equal((await request(user, 'me')).notifications, false)
  console.log('Rôles et propriété vérifiés')
  if (process.env.UI_TEST) {
    const { default: check } = await import('../../.tools/qa/ui.mjs')
    await check(pass)
  }
  await request(user, path + '/commands', { durationSec: 3 }, 'POST', 202)
  await until((x) => x.latest.pump && x.cycle)
  await until((x) => !x.latest.pump && !x.cycle)
  assert.equal((await request(user, path + '/history')).cycles.length, 1)
  await request(user, path + '/commands', { durationSec: 5 }, 'POST', 409)
  console.log('Commande USER et délai entre deux cycles vérifiés')
  const update = {
    name: p.name,
    deviceId: p.deviceId,
    minimum: 35,
    target: 50,
    secondsPerPoint: 1,
    mode: 'auto',
    users: p.users,
  }
  await request(admin, path, update, 'PUT')
  await delay(30000)
  await until((x) => x.latest.pump && x.cycle)
  await request(user, path + '/commands', { durationSec: 0 }, 'POST', 202)
  await until((x) => !x.latest.pump && !x.pending)
  const hist = await request(admin, path + '/history?hours=24')
  assert.equal(hist.source, 'simulated')
  assert(hist.groups.every(g => g.sources.length === 1 && g.sources[0] === 'simulated'))
  const real = await request(admin, path + '/history?hours=24&source=real')
  for (const key of ['groups', 'distribution', 'commands', 'cycles'])
    assert.deepEqual(real[key], [])
  await request(admin, path + '/history?source=invalid', null, 'GET', 422)
  assert(hist.groups.length && hist.distribution.length && hist.alerts.length)
  assert(hist.cycles[0].end)
  assert.equal(hist.commands[0].status, 'Confirmée')
  console.log(
    'Automatisation, arrêt manuel, accusés MQTT, cycle et agrégations vérifiés',
  )
  await request(admin, 'users/' + u._id, null, 'DELETE')
  await request(other, 'me', null, 'GET', 401)
  child.send('offline')
  await until((x) => !x.live)
  await request(user, path + '/commands', { durationSec: 10 }, 'POST', 409)
  assert(
    (await request(admin, path + '/history')).alerts.some(
      (a) => a.type === 'Hors ligne' && a.open,
    ),
  )
  console.log('Hors ligne et refus de démarrage vérifiés')
} finally {
  if (child.connected) child.send('stop')
}
