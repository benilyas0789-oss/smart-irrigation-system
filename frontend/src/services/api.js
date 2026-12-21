export async function api(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + sessionStorage.token,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  })
  if (response.status === 401 && sessionStorage.token) {
    sessionStorage.removeItem('token')
    window.dispatchEvent(new Event('logout'))
  }
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}
export const time = (v) =>
  new Date(v).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
export const fmt = (v) =>
  v == null ? '—' : Number(v.toFixed(1)).toLocaleString('fr-FR')
export const origin = (s) =>
  s === 'real' ? 'Réelles' : s === 'simulated' ? 'Simulées' : '—'
