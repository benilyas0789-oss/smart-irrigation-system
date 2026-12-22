#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <time.h>
#include "secrets.h"

constexpr bool SIMULATE = false;
// ESP32 DevKit V1 : vérifier le câblage avant le téléversement.
constexpr int LED_PIN = 18, SOIL_PIN = 34, TEMP_PIN = 4;
constexpr int STATUS_LED = 2, ALERT_LED = 19;
constexpr uint8_t DHT_MODEL = DHT22;
// GPIO 32 reste libre en attendant la vérification de l'alimentation.
// Étalonnage provisoire : sol humide mesuré, sol sec à confirmer.
constexpr int DRY = 3200, WET = 680;
static_assert(DRY > WET, "Verifier la calibration");
const char* sourceName = SIMULATE ? "simulated" : "real";
DHT sensor(TEMP_PIN, DHT_MODEL);
WiFiClient transport;
PubSubClient mqtt(transport);
String base, statusTopic, commandTopic;
portMUX_TYPE guard = portMUX_INITIALIZER_UNLOCKED;
bool pumping = false;
bool sensorReady = false;
uint32_t stopAt = 0;
int64_t lastIssued = 0;
float simulatedSoil = 38;

bool pumpState() {
  portENTER_CRITICAL(&guard);
  bool value = pumping;
  portEXIT_CRITICAL(&guard);
  return value;
}

void setPump(int seconds) {
  portENTER_CRITICAL(&guard);
  stopAt = millis() + seconds * 1000UL;
  pumping = seconds > 0;
  digitalWrite(LED_PIN, pumping ? HIGH : LOW);
  portEXIT_CRITICAL(&guard);
}

bool sendData(const char* suffix, JsonDocument& doc) {
  doc["deviceId"] = DEVICE;
  doc["source"] = sourceName;
  doc["timestamp"] = int64_t(time(nullptr)) * 1000;
  doc["pump"] = pumpState();
  String json;
  serializeJson(doc, json);
  return mqtt.publish((base + suffix).c_str(), json.c_str());
}

void receiveCommand(char* topic, byte* data, unsigned int size) {
  if (commandTopic != topic || size > 384) return;
  JsonDocument doc;
  if (deserializeJson(doc, data, size) || doc.size() != 5 ||
      doc["deviceId"] != DEVICE || doc["source"] != sourceName ||
      !doc["timestamp"].is<int64_t>() || !doc["durationSec"].is<int>() ||
      !doc["commandId"].is<const char*>()) return;
  String id = doc["commandId"].as<String>();
  if (!id.length() || id.length() > 64) return;
  for (char c : id) if (!isalnum((unsigned char)c) && c != '-') return;
  int seconds = doc["durationSec"];
  int64_t issued = doc["timestamp"];
  int64_t now = int64_t(time(nullptr)) * 1000;
  if (seconds < 0 || seconds > 60 || (seconds && !sensorReady) || issued <= lastIssued ||
      issued < now - 15000 || issued > now + 3000) return;
  lastIssued = issued;
  setPump(seconds);
  JsonDocument ack;
  ack["commandId"] = id;
  ack["durationSec"] = seconds;
  sendData("ack", ack);
}

bool measure() {
  JsonDocument doc;
  if (SIMULATE) {
    simulatedSoil = constrain(simulatedSoil + (pumpState() ? 5.f : -1.f), 0.f, 100.f);
    doc["soilMoisture"] = simulatedSoil;
    doc["temperature"] = random(210, 291) / 10.f;
    doc["airHumidity"] = random(45, 76);
  } else {
    int total = 0;
    for (int i = 0; i < 16; ++i) total += analogRead(SOIL_PIN);
    int raw = total / 16;
    float t = sensor.readTemperature();
    float h = sensor.readHumidity();
    Serial.printf("Sol ADC=%d | DHT%u %.1f C, %.1f %%\n", raw, unsigned(DHT_MODEL), t, h);
    if (raw <= 0 || raw >= 4095 || !isfinite(t) || t < -40 || t > 80 ||
        !isfinite(h) || h < 0 || h > 100) {
      sensorReady = false;
      digitalWrite(ALERT_LED, HIGH);
      setPump(0);
      doc["error"] = "sensor";
      return sendData("events", doc);
    }
    doc["soilMoisture"] = constrain(map(raw, DRY, WET, 0, 100), 0L, 100L);
    doc["temperature"] = t;
    doc["airHumidity"] = h;
  }
  digitalWrite(ALERT_LED, LOW);
  sensorReady = sendData("telemetry", doc);
  return sensorReady;
}

void networkTask(void*) {
  uint32_t retry = millis() + 10000, nextMeasure = 0;
  bool wifiUp = false;
  for (;;) {
    delay(15);
    uint32_t now = millis();
    if (WiFi.status() != WL_CONNECTED) {
      digitalWrite(STATUS_LED, LOW);
      if (wifiUp) {
        transport.stop();
        wifiUp = false;
        retry = now;
      }
      sensorReady = false;
      setPump(0);
      if (int32_t(now - retry) >= 0) {
        retry = now + 10000;
        WiFi.reconnect();
      }
      continue;
    }
    if (!wifiUp) {
      wifiUp = true;
      retry = now;
      Serial.println("Wi-Fi connecte, attente NTP");
    }
    if (time(nullptr) < 1700000000) continue;
    if (!mqtt.connected()) {
      digitalWrite(STATUS_LED, LOW);
      sensorReady = false;
      setPump(0);
      if (int32_t(now - retry) < 0) continue;
      retry = now + 5000;
      String clientId = String(TEAM) + "-" + GROUP + "-" + DEVICE;
      if (!mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASSWORD,
                        statusTopic.c_str(), 1, true, "offline")) {
        Serial.printf("MQTT indisponible (%d)\n", mqtt.state());
        continue;
      }
      if (!mqtt.subscribe(commandTopic.c_str(), 1) ||
          !mqtt.publish(statusTopic.c_str(), "online", true)) {
        transport.stop();
        continue;
      }
      nextMeasure = now;
      digitalWrite(STATUS_LED, HIGH);
      Serial.println("MQTT en ligne");
    }
    if (!mqtt.loop()) { setPump(0); continue; }
    if (int32_t(now - nextMeasure) >= 0) {
      nextMeasure = now + 5000;
      if (!measure()) { setPump(0); transport.stop(); }
    }
  }
}

void initIrrigation() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(STATUS_LED, OUTPUT);
  pinMode(ALERT_LED, OUTPUT);
  digitalWrite(STATUS_LED, LOW);
  digitalWrite(ALERT_LED, LOW);
  setPump(0);
  if (!*WIFI_NAME || !*BROKER || !*MQTT_USER || !*MQTT_PASSWORD ||
      !*TEAM || !*DEVICE || (strcmp(GROUP,"A") && strcmp(GROUP,"B")) ||
      strpbrk(TEAM, "/+#") || strpbrk(DEVICE, "/+#")) {
    Serial.println("Configuration incomplete ou invalide");
    return;
  }
  base = String("kit-esp32/01/") + GROUP + "/" + TEAM + "/" + DEVICE + "/";
  statusTopic = base + "status";
  commandTopic = base + "command";
  if (!SIMULATE) sensor.begin();
  mqtt.setServer(BROKER, PORT).setCallback(receiveCommand).setBufferSize(768);
  mqtt.setSocketTimeout(2);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NAME, WIFI_PASSWORD);
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  xTaskCreate(networkTask, "mqtt", 8192, nullptr, 1, nullptr);
}

// La minuterie reste active même si la connexion TCP est en attente.
void checkTimer() {
  portENTER_CRITICAL(&guard);
  if (pumping && int32_t(millis() - stopAt) >= 0) {
    pumping = false;
    digitalWrite(LED_PIN, LOW);
  }
  portEXIT_CRITICAL(&guard);
  delay(10);
}
