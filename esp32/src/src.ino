// Point d'entrée requis par Arduino IDE pour le dossier src.
// Arduino concatène automatiquement main.ino à ce fichier.
#include <ArduinoJson.h>
bool sendData(const char* suffix, JsonDocument& doc);
void initIrrigation();
void checkTimer();

void setup() { initIrrigation(); }
void loop() { checkTimer(); }
