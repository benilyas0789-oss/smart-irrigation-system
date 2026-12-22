import React, { useEffect, useState, useRef } from 'react'
import { Droplet, FlaskConical, LogOut, ChevronDown, Leaf } from 'lucide-react'
import { Session } from './src/contexts/Session'
import { api, time } from './src/services/api'
import Dashboard, { Entries } from './src/pages/Dashboard'
import Admin from './src/pages/Admin'

const logo = (
  <div className="logo">
    <Droplet />
    Irriga
  </div>
)
function Login({ login }) {
  const [error, set] = useState('')
  const [busy, wait] = useState(false)
  const demo = location.port === '5050'
  async function send(e) {
    e.preventDefault()
    wait(true)
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget))
      const { token } = await api('login', 'POST', data)
      sessionStorage.token = token
      login(true)
    } catch (e) {
      set(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <main className="login">
      <form onSubmit={send}>
        <section>
          {logo}
          <h2>Connexion</h2>
          <small>Accédez à vos parcelles et à vos relevés.</small>
          {demo && (
            <p className="warning">Démonstration locale · Données simulées</p>
          )}
          <label>
            Adresse e-mail
            <input type="email" name="email" autoComplete="username" required />
          </label>
          <label>
            Mot de passe
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            Se connecter
          </button>
        </section>
      </form>
    </main>
  )
}
export default function App() {
  const [signed, login] = useState(!!sessionStorage.token)
  useEffect(() => {
    const out = () => login(false)
    window.addEventListener('logout', out)
    return () => window.removeEventListener('logout', out)
  }, [])
  return signed ? (
    <Workspace
      logout={() => {
        sessionStorage.removeItem('token')
        login(false)
      }}
    />
  ) : (
    <Login login={login} />
  )
}
function Workspace({ logout }) {
  const [page, go] = useState('Tableau de bord'),
    [hours, period] = useState('24'),
    [historySource, setHistorySource] = useState(''),
    [selected, choose] = useState('')
  const [data, set] = useState(null),
    [busy, wait] = useState(false),
    [message, notify] = useState(''),
    [problem, error] = useState('')
  const generation = useRef(0)
  const refresh = async () => {
    const number = ++generation.current
    try {
      const [user, plots] = await Promise.all([api('me'), api('plots')])
      const plot = plots.find((p) => p._id === selected) || plots[0]
      const query = new URLSearchParams({ hours })
      if (page === 'Historique' && historySource) query.set('source', historySource)
      const history = plot
        ? await api('plots/' + plot._id + '/history?' + query)
        : null
      const events = page === 'Profil' ? await api('events') : []
      if (number === generation.current) {
        set({ user, plots, plot, history, events })
        error('')
      }
    } catch (e) {
      if (number === generation.current) error(e.message)
    }
  }
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 4000)
    return () => {
      clearInterval(t)
      generation.current++
    }
  }, [selected, hours, page, historySource])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(''), 4500)
      return () => clearTimeout(t)
    }
  }, [message])
  async function run(fn, msg = '') {
    wait(true)
    try {
      await fn()
      notify(msg)
      await refresh()
    } catch (e) {
      notify(e.message)
    } finally {
      wait(false)
    }
  }
  if (!data)
    return (
      <main>
        {problem || 'Chargement…'} <button onClick={logout}>Retour</button>
      </main>
    )
  const { user, plot, plots, history, events } = data
  const admin = user.role === 'ADMIN'
  const links = [
    'Tableau de bord',
    'Historique',
    'Alertes',
    ...(admin ? ['Administration'] : []),
  ]
  return (
    <Session.Provider value={{ user, run, busy }}>
      <header>
        <div className="bar">
          {logo}
          <nav>
            {links.map((n) => (
              <button
                key={n}
                className={page === n ? 'current' : ''}
                onClick={() => go(n)}
              >
                {n}
                {n === 'Alertes' &&
                user.notifications &&
                history?.alerts.some((a) => a.open) ? (
                  <i />
                ) : null}
              </button>
            ))}
          </nav>
          <button
            aria-label="Profil"
            className="avatar"
            onClick={() => go('Profil')}
          >
            {user.name
              .split(' ')
              .map((s) => s[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </button>
        </div>
      </header>
      <main>
        {message && (
          <div className="toast" role="status">
            {message}
          </div>
        )}
        {problem && <p role="alert">{problem} · Reconnexion en cours…</p>}
        {page === 'Administration' && admin ? (
          <Admin plots={plots} />
        ) : page === 'Profil' ? (
          <>
            <section>
              <div className="row wrap">
                <h2>
                  {user.name} · {user.role}
                </h2>
                <button onClick={logout}>
                  <LogOut /> Déconnexion
                </button>
              </div>
              <p>{user.email}</p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={user.notifications}
                  onChange={() =>
                    run(() =>
                      api('me', 'PATCH', {
                        notifications: !user.notifications,
                      }),
                    )
                  }
                />
                Afficher l’indicateur des alertes
              </label>
            </section>
            <Entries
              title={admin ? 'Journal d’audit' : 'Mes événements'}
              rows={events.map((e) => [
                time(e.at),
                e.action,
                e.subject,
                admin ? e.actor : '',
              ])}
            />
          </>
        ) : !plot ? (
          <section>
            <h2>Aucune parcelle attribuée</h2>
            <p>
              {admin
                ? 'Ajoutez une carte et une parcelle dans Administration.'
                : 'Contactez votre administrateur.'}
            </p>
          </section>
        ) : (
          <>
            <div className="row heading wrap">
              <div className="picker">
                <ChevronDown />
                <h1>{plot.name}</h1>
                <select
                  aria-label="Parcelle"
                  value={plot._id}
                  onChange={(e) => {
                    choose(e.target.value)
                    setHistorySource('')
                    set(null)
                  }}
                >
                  {plots.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="actions wrap">
                <span className="status">
                  <i className={!problem && plot.live ? 'online' : ''} />
                  {problem
                    ? 'Serveur indisponible'
                    : plot.fault
                      ? 'Capteur en erreur'
                      : plot.live
                        ? 'ESP32 en ligne'
                        : 'ESP32 hors ligne'}
                </span>
                {page === 'Tableau de bord' && plot.latest && (
                  <span className="status">
                    {plot.latest.source === 'simulated' ? (
                      <>
                        <FlaskConical /> Données simulées
                      </>
                    ) : (
                      <>
                        <Leaf /> Données réelles
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>
            <Dashboard
              page={page}
              plot={problem ? { ...plot, live: false } : plot}
              history={history}
              setHistorySource={setHistorySource}
              hours={hours}
              setHours={period}
            />
          </>
        )}
      </main>
    </Session.Provider>
  )
}
