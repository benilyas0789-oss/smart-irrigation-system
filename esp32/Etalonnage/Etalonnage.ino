#include <DHT.h>

// Essai local sans Wi-Fi ni MQTT. La sortie pompe reste inactive.
constexpr int SOL = 34, POMPE = 18, ALERTE = 19;
DHT dht(4, DHT22);

void setup() {
  pinMode(POMPE, OUTPUT);
  digitalWrite(POMPE, LOW);
  pinMode(ALERTE, OUTPUT);
  digitalWrite(ALERTE, LOW);
  Serial.begin(115200);
  dht.begin();
  Serial.println("Etalonnage local | pompe arretee");
}

void loop() {
  delay(2500);
  int total = 0;
  for (int i = 0; i < 16; ++i) total += analogRead(SOL);
  const int raw = total / 16;
  const float t = dht.readTemperature();
  const float h = dht.readHumidity();
  const bool limite = raw == 0 || raw == 4095;
  const bool erreur = !isfinite(t) || !isfinite(h);
  digitalWrite(ALERTE, limite || erreur ? HIGH : LOW);
  Serial.printf("Sol ADC=%d%s | ", raw, limite ? " (limite ADC)" : "");
  if (erreur) Serial.println("DHT22 : lecture impossible");
  else Serial.printf("DHT22 : %.1f C | humidite de l'air : %.1f %%\n", t, h);
}
