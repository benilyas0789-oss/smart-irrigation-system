import mqtt from 'mqtt'
import { config } from '../config/db.js'
import {
  processPacket,
  serial,
  transport,
  watchdog,
} from '../services/control.js'
export const root = 'kit-esp32/01/A/teamA/'
export function startBroker() {
  if (!config.MQTT_PASSWORD) throw Error('MQTT_PASSWORD absent')
  const client = mqtt.connect(config.MQTT_URL || 'mqtt://127.0.0.1:1883', {
    username: config.MQTT_USER || 'backend_teamA',
    password: config.MQTT_PASSWORD,
    reconnectPeriod: 3000,
    queueQoSZero: false,
    connectTimeout: 5000,
  })
  client.on('error', (e) => console.error('MQTT', e.message))
  client.on('connect', () =>
    client.subscribe(
      ['telemetry', 'events', 'ack', 'status'].map((k) => root + '+/' + k),
      { qos: 1 },
    ),
  )
  client.on('message', (topic, buf, packet) => {
    const [device, kind] = topic.slice(root.length).split('/')
    if (buf.length > 1024 || (packet.retain && kind !== 'status')) return
    try {
      const value =
        kind === 'status' ? buf.toString() : JSON.parse(buf.toString())
      serial(() => processPacket(device, kind, value)).catch((e) =>
        console.error('Réception', e.message),
      )
    } catch {
      console.warn('JSON MQTT rejeté')
    }
  })
  transport((packet) => {
    if (!client.connected) throw Error('Déconnecté')
    client.publish(
      root + packet.deviceId + '/command',
      JSON.stringify(packet),
      { qos: 1, retain: false },
    )
  })
  return client
}
export function monitor() {
  return setInterval(
    () => serial(watchdog).catch((e) => console.error(e.message)),
    2500,
  )
}
