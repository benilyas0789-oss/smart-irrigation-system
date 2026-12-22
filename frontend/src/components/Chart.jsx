import React, { useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import { time, fmt } from '../services/api'
const labels = {
  soilMoisture: 'Humidité du sol',
  temperature: 'Température',
  airHumidity: 'Humidité de l’air',
}
export default function Chart({
  data,
  plot,
  hours,
  setHours,
  source,
  setSource,
}) {
  const [metric, setMetric] = useState('soilMoisture')
  const soil = metric === 'soilMoisture'
  const unit = metric === 'temperature' ? ' °C' : ' %'
  const values = data.map((row) => row[metric])
  const lo =
    Math.floor(Math.min(...values, soil ? plot.minimum : Infinity) / 10) * 10 -
    5
  const hi =
    Math.ceil(Math.max(...values, soil ? plot.target : -Infinity) / 10) * 10 + 5
  const tick = (n) =>
    new Date(n).toLocaleString(
      'fr-FR',
      Number(hours) > 24
        ? { day: 'numeric', month: 'short' }
        : { hour: '2-digit', minute: '2-digit' },
    )
  return (
    <section className="chart">
      <div className="row">
        <h2>{labels[metric]}</h2>
        {setSource && (
          <select aria-label="Source de l’historique" value={source}
            onChange={(e) => setSource(e.target.value)}>
            <option value="real">Données réelles</option>
            <option value="simulated">Données simulées</option>
          </select>
        )}
        <select
          aria-label="Période"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
        >
          {['1', '24', '168', '720'].map((n, i) => (
            <option key={n} value={n}>
              {['1 h', '24 h', '7 jours', '30 jours'][i]}
            </option>
          ))}
        </select>
      </div>
      {setSource && (
        <div className="tabs">
          {Object.entries(labels).map(([key, title]) => (
            <button
              key={key}
              className={metric === key ? 'selected' : ''}
              onClick={() => setMetric(key)}
            >
              {title}
            </button>
          ))}
        </div>
      )}
      {data.length ? (
        <div className="graph">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 20, left: -4, right: 24, bottom: 6 }}
            >
              <defs>
                <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#29e2cb" stopOpacity=".2" />
                  <stop offset="1" stopColor="#29e2cb" stopOpacity="0" />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#303a4b" />
              <XAxis
                dataKey="at"
                tick={{ fill: '#acbbcc' }}
                tickFormatter={tick}
                minTickGap={35}
                tickMargin={12}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#acbbcc' }}
                tickFormatter={(v) => fmt(v) + unit}
                domain={
                  metric === 'temperature'
                    ? [lo, hi]
                    : [Math.max(0, lo + 5), Math.min(100, hi - 5)]
                }
                axisLine={false}
                tickLine={false}
                width={62}
                tickMargin={10}
              />
              <Tooltip
                contentStyle={{
                  background: '#101824',
                  border: '1px solid #405367',
                  borderRadius: 10,
                }}
                labelFormatter={time}
                formatter={(v, k, item) => [
                  fmt(v) + unit,
                  labels[metric] +
                    (item.payload.sources.includes('simulated')
                      ? ' · simulation'
                      : ''),
                ]}
              />
              {soil && (
                <ReferenceLine
                  y={plot.minimum}
                  stroke="#ffbb42"
                  strokeDasharray="6 5"
                  label={{
                    value: 'Seuil ' + plot.minimum + ' %',
                    position: 'insideTopLeft',
                    fill: '#ffbb42',
                  }}
                />
              )}
              <Area
                dataKey={metric}
                type="linear"
                strokeWidth={3}
                stroke="#29e2cb"
                fill="url(#fade)"
                dot={data.length === 1}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="empty">Aucune mesure sur cette période.</p>
      )}
    </section>
  )
}
