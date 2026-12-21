import express from 'express'
import helmet from 'helmet'
import { ZodError } from 'zod'
import { fileURLToPath } from 'node:url'
import { connect, config } from './src/config/db.js'
import { api } from './src/routes/api.js'
import { monitor, startBroker } from './src/mqtt/client.js'
import { pathToFileURL } from 'node:url'

export function app() {
  if (!config.JWT_SECRET || config.JWT_SECRET.length < 32)
    throw Error('JWT_SECRET manquant ou trop court')
  const server = express()
  server.use(
    helmet({
      strictTransportSecurity: false,
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  )
  server.use('/api', express.json({ limit: '16kb' }), api)
  server.use('/api', (req, res) =>
    res.status(404).json({ error: 'Route inconnue' }),
  )
  server.use(
    express.static(fileURLToPath(new URL('../frontend/dist', import.meta.url))),
  )
  server.use((e, req, res, next) => {
    const status =
      e instanceof ZodError
        ? 422
        : e.code === 11000
          ? 409
          : e.codeHTTP || e.status || 500
    if (status === 500) console.error(e.message)
    res
      .status(status)
      .json({
        error: e.codeHTTP
          ? e.message
          : status === 409
            ? 'Adresse, carte ou affectation déjà utilisée'
            : status === 422
              ? 'Vérifiez les champs et les seuils'
              : status === 500
                ? 'Erreur interne'
                : 'Requête invalide',
      })
  })
  return server
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = app()
  await connect()
  startBroker()
  monitor()
  server.listen(Number(config.PORT || 5000), '127.0.0.1', () =>
    console.log('Irriga sur http://127.0.0.1:' + (config.PORT || 5000)),
  )
}
