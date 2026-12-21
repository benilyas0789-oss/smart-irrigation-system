import React, { useState, useEffect } from 'react'
import { Droplets, Play, Square } from 'lucide-react'
import { useSession } from '../contexts/Session'
import { api } from '../services/api'
export default function Pump({ plot: p }) {
  const { run, busy, user } = useSession()
  const [duration, setDuration] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  const recommended = p.advice?.durationSec || 0
  const seconds = duration === '' ? recommended : Number(duration)
  const active = p.latest?.pump
  const remaining = Math.max(0, Math.ceil((p.until - now) / 1000))
  const hold = Math.ceil(((p.lastStop || 0) + 30000 - now) / 1000)
  const stop = active || Boolean(p.pending)
  const manual = p.mode === 'manual'
  const send = () =>
    run(
      () =>
        api('plots/' + p._id + '/commands', 'POST', {
          durationSec: stop ? 0 : seconds,
        }),
      'Commande envoyée',
    )
  function mode(value) {
    const { name, deviceId, users, minimum, target, secondsPerPoint } = p
    run(
      () =>
        api('plots/' + p._id, 'PUT', {
          name,
          deviceId,
          users,
          minimum,
          target,
          secondsPerPoint,
          mode: value,
        }),
      'Mode enregistré',
    )
  }
  return (
    <section className="pump">
      <div className="row">
        <h2>
          <Droplets /> Pompe
        </h2>
        <span className={'badge ' + (active && p.live ? 'good' : '')}>
          {!p.live
            ? 'Inconnue'
            : p.pending
              ? 'En attente'
              : active
                ? 'Active'
                : 'Arrêtée'}
        </span>
      </div>
      <div className="tabs">
        {['manual', 'auto'].map((m, i) => (
          <button
            key={m}
            aria-pressed={m === p.mode}
            onClick={() => mode(m)}
            disabled={user.role !== 'ADMIN' || busy || stop}
            className={p.mode === m ? 'selected' : ''}
          >
            {i ? 'Auto' : 'Manuel'}
          </button>
        ))}
      </div>
      <div className="row">
        <span>{active ? 'Temps restant estimé' : 'Durée conseillée'}</span>
        <b>
          {active
            ? remaining
              ? remaining + ' s'
              : '—'
            : recommended
              ? recommended + ' s'
              : '—'}
        </b>
      </div>
      {manual && !stop ? (
        <label className="row">
          Durée (1 à 60 s)
          <input
            type="number"
            min="1"
            max="60"
            placeholder={String(recommended || '—')}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </label>
      ) : (
        <small>
          {p.pending
            ? 'Confirmation en attente…'
            : active
              ? 'Arrosage en cours'
              : 'Déclenchement sous le seuil de ' + p.minimum + ' %'}
        </small>
      )}
      <button
        className={'primary ' + (stop ? 'danger' : '')}
        disabled={
          busy ||
          (!stop &&
            (!p.live ||
              !manual ||
              hold > 0 ||
              seconds < 1 ||
              seconds > 60 ||
              !Number.isInteger(seconds)))
        }
        onClick={send}
      >
        {stop ? (
          <>
            <Square size={17} fill="currentColor" />
            Arrêter
          </>
        ) : !p.live ? (
          'Carte indisponible'
        ) : !manual ? (
          'Mode automatique'
        ) : hold > 0 ? (
          'Pause · ' + hold + ' s'
        ) : (
          <>
            <Play size={18} fill="currentColor" />
            Arroser {seconds > 0 ? seconds + ' s' : ''}
          </>
        )}
      </button>
    </section>
  )
}
