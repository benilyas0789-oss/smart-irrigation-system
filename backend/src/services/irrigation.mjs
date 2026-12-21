// Décision par parcelle, indépendante du transport MQTT.
export function recommend(plot, reading, now = Date.now()) {
  const { mode, minimum, target, secondsPerPoint, lastStop = 0 } = plot;
  const { soilMoisture, temperature, timestamp, pump, source } = reading;
  if (!['auto', 'manual'].includes(mode) ||
      ![minimum, target, secondsPerPoint, lastStop].every(Number.isFinite) ||
      minimum < 0 || minimum >= target || target > 100 ||
      secondsPerPoint <= 0 || lastStop < 0 || lastStop > now) {
    throw new RangeError('Configuration de parcelle invalide');
  }
  if (![soilMoisture, temperature, timestamp, now].every(Number.isFinite) ||
      soilMoisture < 0 || soilMoisture > 100 || temperature < -40 || temperature > 80 ||
      typeof pump !== 'boolean' || !['real', 'simulated'].includes(source)) {
    throw new RangeError('Mesure invalide');
  }
  const idle = reason => ({ reason, durationSec: 0, command: null });
  if (timestamp < now - 15000 || timestamp > now + 3000) return idle('stale');
  if (pump) {
    if (mode === 'auto' && soilMoisture >= target) {
      return { ...idle('target'), command: 'stop' };
    }
    return idle('running');
  }
  if (soilMoisture >= minimum) return idle('sufficient');
  if (lastStop && now - lastStop < 30000) return idle('settling');
  const durationSec = Math.min(60, Math.ceil((target - soilMoisture) * secondsPerPoint));
  return { reason: 'dry', durationSec, command: mode === 'auto' ? 'start' : null };
}
