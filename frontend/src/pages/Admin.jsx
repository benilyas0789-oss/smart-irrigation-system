import React, { useState, useEffect } from 'react'
import { Plus, Trash2, Pencil } from 'lucide-react'
import { api } from '../services/api'
import { useSession } from '../contexts/Session'
const labels = {
  plots: 'Parcelles',
  users: 'Utilisateurs',
  devices: 'Cartes ESP32',
}
const defaults = {
  plots: {
    mode: 'manual',
    minimum: 35,
    target: 50,
    secondsPerPoint: 1,
    users: [],
  },
  users: { role: 'USER' },
  devices: {},
}
export default function Admin({ plots }) {
  const { run, busy } = useSession()
  const [kind, select] = useState('plots')
  const [draft, edit] = useState(null)
  const [lists, set] = useState({ devices: [], users: [] })
  async function reload() {
    const [users, devices] = await Promise.all([api('users'), api('devices')])
    set({ users, devices })
  }
  useEffect(() => {
    run(reload)
  }, [])
  const rows = kind === 'plots' ? plots : lists[kind]
  const users = kind === 'users',
    isPlot = kind === 'plots'
  const field = (key, label, type = 'text', extra = {}) => (
    <label>
      {label}
      <input
        type={type}
        required
        defaultValue={draft[key]}
        name={key}
        {...extra}
      />
    </label>
  )
  function submit(e) {
    e.preventDefault()
    const fd = new FormData(e.target),
      data = Object.fromEntries(fd)
    if (users && !data.password) delete data.password
    if (isPlot) {
      data.users = fd.getAll('users')
      for (const k of ['target', 'minimum', 'secondsPerPoint'])
        data[k] = Number(data[k])
    }
    run(async () => {
      await api(
        kind + (draft._id ? '/' + draft._id : ''),
        draft._id ? 'PUT' : 'POST',
        data,
      )
      edit(null)
      await reload()
    }, 'Enregistré')
  }
  return (
    <>
      <div className="row wrap">
        <div className="tabs">
          {Object.entries(labels).map(([key, title]) => (
            <button
              key={key}
              className={kind === key ? 'selected' : ''}
              onClick={() => {
                select(key)
                edit(null)
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => edit(defaults[kind])}>
          <Plus /> Ajouter
        </button>
      </div>
      {draft && (
        <form key={kind + (draft._id || 'new')} onSubmit={submit}>
          <section className="editor">
            <h2>
              {labels[kind]} · {draft._id ? 'Modification' : 'Création'}
            </h2>
            {field('name', 'Nom', 'text', { maxLength: 70 })}
            {users ? (
              <>
                {field('email', 'E-mail', 'email')}
                {field(
                  'password',
                  draft._id
                    ? 'Nouveau mot de passe (facultatif)'
                    : 'Mot de passe (10 caractères minimum)',
                  'password',
                  {
                    minLength: 10,
                    required: !draft._id,
                    autoComplete: 'new-password',
                  },
                )}
                <label>
                  Rôle
                  <select name="role" defaultValue={draft.role}>
                    <option>USER</option>
                    <option>ADMIN</option>
                  </select>
                </label>
              </>
            ) : isPlot ? (
              <>
                <label>
                  Carte
                  <select
                    name="deviceId"
                    required
                    defaultValue={draft.deviceId || ''}
                  >
                    <option value="">Sélectionner une carte libre</option>
                    {lists.devices.map((d) => (
                      <option
                        key={d._id}
                        disabled={plots.some(
                          (p) =>
                            p.deviceId === d.deviceId && p._id !== draft._id,
                        )}
                        value={d.deviceId}
                      >
                        {d.name} · {d.deviceId}
                      </option>
                    ))}
                  </select>
                </label>
                {field('minimum', 'Seuil de départ (%)', 'number', {
                  min: 0,
                  max: 99,
                  step: 'any',
                })}
                {field('target', 'Humidité cible (%)', 'number', {
                  min: 1,
                  max: 100,
                  step: 'any',
                })}
                {field('secondsPerPoint', 'Secondes par point', 'number', {
                  step: 0.1,
                  min: 0.1,
                  max: 10,
                })}
                <label>
                  Mode
                  <select name="mode" defaultValue={draft.mode}>
                    <option value="manual">Manuel</option>
                    <option value="auto">Automatique</option>
                  </select>
                </label>
                <div>
                  Utilisateurs autorisés
                  {lists.users
                    .filter((u) => u.role === 'USER')
                    .map((u) => (
                      <label className="check" key={u._id}>
                        <input
                          type="checkbox"
                          name="users"
                          value={u._id}
                          defaultChecked={draft.users.includes(u._id)}
                        />
                        {u.email}
                      </label>
                    ))}
                </div>
              </>
            ) : (
              field('deviceId', 'Identifiant MQTT', 'text', {
                readOnly: !!draft._id,
                pattern: '[a-zA-Z0-9_\\-]{1,40}',
              })
            )}
            <div className="actions">
              <button type="button" onClick={() => edit(null)}>
                Annuler
              </button>
              <button disabled={busy} className="primary">
                Enregistrer
              </button>
            </div>
          </section>
        </form>
      )}
      <section>
        <h2>{labels[kind]}</h2>
        {rows.map((r) => (
          <div className="entry" key={r._id}>
            <b>{r.name}</b>
            <span>{r.email || r.deviceId}</span>
            <span>
              {r.role || (isPlot ? r.minimum + ' % → ' + r.target + ' %' : '')}
            </span>
            <div className="actions">
              <button aria-label={'Modifier ' + r.name} onClick={() => edit(r)}>
                <Pencil />
              </button>
              <button
                aria-label={'Supprimer ' + r.name}
                onClick={() => {
                  if (confirm('Supprimer ' + r.name + ' ?'))
                    run(async () => {
                      await api(kind + '/' + r._id, 'DELETE')
                      edit(null)
                      await reload()
                    }, 'Suppression effectuée')
                }}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
      </section>
    </>
  )
}
