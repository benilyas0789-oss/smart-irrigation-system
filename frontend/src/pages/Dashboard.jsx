import React from 'react'
import { Sprout, Thermometer, Droplet } from 'lucide-react'
import Chart from '../components/Chart'
import Pump from '../components/Pump'
import { fmt, time, origin } from '../services/api'
export default function Dashboard({ plot, history, hours, setHours, page }) {
  const r = plot.latest
  const chart = { plot, data: history.groups, hours, setHours }
  const items = [
    [Sprout, 'Humidité du sol', r?.soilMoisture, '%'],
    [Thermometer, 'Température', r?.temperature, '°C'],
    [Droplet, 'Humidité de l’air', r?.airHumidity, '%'],
  ]
  if (page === 'Alertes')
    return (
      <Entries
        title="Alertes"
        rows={history.alerts.map((a) => [
          a.type,
          time(a.at),
          origin(a.source),
          a.open ? 'En cours' : 'Résolue',
        ])}
      />
    )
  if (page === 'Historique')
    return (
      <>
        <Chart {...chart} history />
        {history.groups.some((g) => g.sources.includes('simulated')) && (
          <small>
            Cette période contient des mesures simulées. Survolez la courbe pour
            repérer les moyennes concernées.
          </small>
        )}
        <section>
          <h2>Répartition de l’humidité du sol</h2>
          <div className="buckets">
            {[0, 25, 50, 75].map((n, i) => (
              <div key={n}>
                <small>
                  {
                    [
                      'Moins de 25 %',
                      '25 à < 50 %',
                      '50 à < 75 %',
                      '75 à 100 %',
                    ][i]
                  }
                </small>
                <h2>
                  {history.distribution.find((x) => x._id === n)?.count || 0}{' '}
                  relevés
                </h2>
              </div>
            ))}
          </div>
        </section>
        <Entries
          title="Cycles d’irrigation"
          rows={history.cycles.map((c) => [
            time(c.at),
            origin(c.source),
            c.end
              ? Math.round((new Date(c.end) - new Date(c.at)) / 1000) + ' s'
              : c.unknown
                ? 'Fin inconnue'
                : 'En cours',
          ])}
        />
        <Entries
          title="Commandes"
          rows={history.commands.map((c) => [
            time(c.at),
            c.actor ? 'Manuel' : 'Auto',
            c.durationSec ? c.durationSec + ' s' : 'Arrêt',
            c.status,
            origin(c.source),
          ])}
        />
      </>
    )
  return (
    <>
      {!plot.live && (
        <p className="warning">
          {plot.fault
            ? 'Erreur de capteur.'
            : r
              ? 'Dernières données connues.'
              : 'En attente de mesures.'}{' '}
          Vérifiez la carte et la connexion MQTT.
        </p>
      )}
      <div className="metrics">
        {items.map(([Icon, name, val, unit], i) => (
          <section key={name} className="metric">
            <Icon />
            <div>
              <span>{name}</span>
              <strong>
                {fmt(val)} <em>{unit}</em>
              </strong>
            </div>
            {!i && val < plot.minimum ? (
              <span className="badge dry">Sol sec</span>
            ) : null}
          </section>
        ))}
      </div>
      <div className="grid">
        <Chart {...chart} />
        <Pump key={plot._id} plot={plot} />
      </div>
      {r && (
        <small>
          {plot.deviceId} · Dernier relevé le {time(r.timestamp)}
        </small>
      )}
    </>
  )
}
export function Entries({ title, rows }) {
  return (
    <section>
      <h2>{title}</h2>
      {rows.length ? (
        rows.map((row, i) => (
          <div className="entry" key={i}>
            {row.map((x, j) => (
              <span key={j}>{x}</span>
            ))}
          </div>
        ))
      ) : (
        <p className="empty">Aucun élément à afficher.</p>
      )}
    </section>
  )
}
