import { randomUUID } from 'node:crypto'
import { col, audit } from '../config/db.js'
import { packets } from '../models/schema.js'
import { recommend } from './irrigation.mjs'
import { check } from '../middleware/auth.js'

// Une seule instance de serveur. Sérialiser décisions, accusés et commandes.
let queue = Promise.resolve()
export function serial(job) {
  const result = queue.then(job)
  queue = result.catch(() => {})
  return result
}
let send
export function transport(fn) {
  send = fn
}
const plots = col('plots'),
  commands = col('commands'),
  cycles = col('irrigationCycles')
async function save(p, data) {
  await plots.updateOne({ _id: p._id }, { $set: data })
  Object.assign(p, data)
}
async function alert(p, type, active) {
  const filter = { plotId: p._id, type, open: true }
  if (active)
    await col('alerts').updateOne(
      filter,
      { $setOnInsert: { at: new Date(), source: p.latest?.source || null } },
      { upsert: true },
    )
  else
    await col('alerts').updateOne(filter, {
      $set: { open: false, closed: new Date() },
    })
}
export function view(p) {
  const live =
    p.online && !p.fault && p.latest && Date.now() - p.latest.timestamp <= 15000
  const advice = live
    ? recommend({ ...p, lastStop: p.lastStop || 0 }, p.latest)
    : null
  return { ...p, live: Boolean(live), advice }
}
export async function issue(p, durationSec, actor) {
  check(view(p).live || (!durationSec && p.latest), 409, 'Carte indisponible')
  if (durationSec) {
    check(!p.pending && !p.latest.pump, 409, 'Commande déjà en cours')
    check(!actor || p.mode === 'manual', 409, 'Passez en mode manuel')
    check(
      Date.now() - (p.lastStop || 0) >= 30000,
      409,
      'Attendez 30 secondes après un arrêt',
    )
  }
  const commandId = randomUUID()
  const packet = {
    deviceId: p.deviceId,
    source: p.latest.source,
    commandId,
    durationSec,
    timestamp: Date.now(),
  }
  if (p.pending)
    await commands.updateOne(
      { _id: p.pending },
      { $set: { status: 'Remplacée' } },
    )
  await commands.insertOne({
    _id: commandId,
    plotId: p._id,
    actor,
    at: new Date(),
    durationSec,
    status: 'En attente',
    source: packet.source,
  })
  await save(p, { pending: commandId, pendingAt: Date.now() })
  try {
    await send(packet)
  } catch {
    await commands.updateOne({ _id: commandId }, { $set: { status: 'Échec' } })
    await save(p, { pending: null })
    check(false, 503, 'Broker MQTT indisponible')
  }
  await audit(
    actor || 'Automatique',
    durationSec ? 'Arrosage ' + durationSec + ' s' : 'Arrêt',
    p.name,
  )
  return { commandId }
}
async function transition(p, on, command) {
  const now = Date.now()
  if (on && !p.cycle) {
    const cycle = randomUUID()
    await cycles.insertOne({
      _id: cycle,
      plotId: p._id,
      at: new Date(now),
      source: p.latest.source,
      actor: command?.actor ?? null,
      commandId: command?._id,
    })
    await save(p, {
      cycle,
      until: command ? now + command.durationSec * 1000 : null,
    })
  } else if (!on && p.cycle) {
    await cycles.updateOne({ _id: p.cycle }, { $set: { end: new Date(now) } })
    await save(p, { cycle: null, until: null, lastStop: now })
  }
}
async function offline(p) {
  if (p.cycle)
    await cycles.updateOne({ _id: p.cycle }, { $set: { unknown: true } })
  await save(p, {
    online: false,
    cycle: null,
    until: null,
    lastStop: p.cycle ? Date.now() : p.lastStop || 0,
  })
  await alert(p, 'Hors ligne', true)
}
export async function processPacket(deviceId, kind, value) {
  const p = await plots.findOne({ deviceId })
  if (!p) return
  if (kind === 'status') {
    if (value === 'offline') await offline(p)
    return
  }
  const msg = packets[kind]?.safeParse(value)?.data
  if (
    !msg ||
    msg.deviceId !== deviceId ||
    msg.timestamp < Date.now() - 15000 ||
    msg.timestamp > Date.now() + 3000
  )
    return
  if (kind === 'events') {
    await save(p, {
      fault: true,
      seen: new Date(),
      online: true,
      latest: p.latest ? { ...p.latest, pump: false } : null,
    })
    await alert(p, 'Hors ligne', false)
    await transition(p, false)
    return alert(p, 'Capteur défaillant', true)
  }
  if (kind === 'ack') {
    if (
      msg.commandId !== p.pending ||
      msg.source !== p.latest?.source ||
      msg.pump !== msg.durationSec > 0
    )
      return
    const command = await commands.findOneAndUpdate(
      { _id: p.pending, durationSec: msg.durationSec, status: 'En attente' },
      { $set: { status: 'Confirmée', ack: new Date() } },
    )
    if (!command) return
    await save(p, { pending: null, latest: { ...p.latest, pump: msg.pump } })
    await transition(p, msg.pump, command)
    return
  }
  if (p.latest?.timestamp >= msg.timestamp) return
  await col('measurements').insertOne({
    ...msg,
    plotId: p._id,
    at: new Date(msg.timestamp),
  })
  await save(p, { latest: msg, seen: new Date(), online: true, fault: false })
  await transition(p, msg.pump)
  await Promise.all([
    alert(p, 'Sol sec', msg.soilMoisture < p.minimum),
    alert(p, 'Hors ligne', false),
    alert(p, 'Capteur défaillant', false),
  ])
  const advice = view(p).advice
  if (!p.pending && advice?.command) await issue(p, advice.durationSec, null)
}
export async function watchdog() {
  for (const p of await plots.find().toArray()) {
    if (p.pending && Date.now() - p.pendingAt > 10000) {
      await commands.updateOne(
        { _id: p.pending },
        { $set: { status: 'Sans réponse' } },
      )
      await save(p, { pending: null })
    }
    if (p.online !== false && Date.now() - (p.seen || p.created) > 15000)
      await offline(p)
  }
}
