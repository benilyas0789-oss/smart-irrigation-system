import { z } from 'zod'
const label = z.string().trim().min(1).max(70)
export const email = z.email().max(160).toLowerCase()
export const password = z
  .string()
  .min(10)
  .refine((s) => Buffer.byteLength(s) <= 72, 'Maximum 72 octets')
const deviceId = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/)
export const id = z.uuid()
export const schemas = {
  users: z.strictObject({
    name: label,
    email,
    password,
    role: z.enum(['ADMIN', 'USER']),
  }),
  devices: z.strictObject({ name: label, deviceId }),
  plots: z
    .strictObject({
      name: label,
      deviceId,
      users: z.array(id).max(100),
      minimum: z.number().min(0).max(99),
      target: z.number().positive().max(100),
      secondsPerPoint: z.number().min(0.1).max(10),
      mode: z.enum(['auto', 'manual']),
    })
    .refine((x) => x.minimum < x.target, 'La cible doit dépasser le seuil'),
}
export const duration = z.int().min(0).max(60)
const base = {
  deviceId,
  timestamp: z.int().positive(),
  source: z.enum(['real', 'simulated']),
  pump: z.boolean(),
}
export const packets = {
  telemetry: z.strictObject({
    ...base,
    soilMoisture: z.number().min(0).max(100),
    temperature: z.number().min(-40).max(80),
    airHumidity: z.number().min(0).max(100),
  }),
  ack: z.strictObject({ ...base, commandId: id, durationSec: duration }),
  events: z.strictObject({ ...base, error: z.literal('sensor') }),
}
