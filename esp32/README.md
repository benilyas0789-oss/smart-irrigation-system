# Essai sur ESP32

Brochage proposé pour un ESP32 DevKit V1, à vérifier sur la carte avant téléversement. Les constantes se trouvent en tête de [main.ino](src/main.ino). Les LED sont supposées actives à l’état haut.

| Élément | Entrée ou sortie prévue | Simulation |
| --- | --- | --- |
| LED pompe | GPIO 18 | Toujours physique |
| LED alerte | GPIO 19 | Défaut de lecture des capteurs en mode réel |
| LED intégrée | GPIO 2 | Allumée si MQTT est connecté |
| Humidité du sol | Sortie analogique compatible 3,3 V sur GPIO 34 (ADC1) | Départ à 38 %, −1 point par relevé au repos, +5 en marche |
| Température et humidité de l’air | DHT22, DATA sur GPIO 4 | De 21 à 29 °C et de 45 à 75 % |

Régler `DHT_MODEL` sur `DHT11` ou `DHT22` selon le modèle imprimé sur le capteur. Le moniteur série indique le modèle configuré. Les valeurs ADC de 0 et 4095 sont traitées comme des défauts. Vérifier les mesures réelles avant de fixer les bornes de calibration.

Vérifier où sont raccordés les fils VCC des deux capteurs. Le firmware laisse GPIO 32 libre. Si le montage utilise cette broche comme alimentation, le mode réel nécessite de vérifier et d’adapter le montage avant utilisation. Ne pas appliquer les paramètres d’identité ou de courtier d’une autre équipe.

## Configuration

1. Dans Arduino IDE, installer le support **esp32 by Espressif Systems** (version ciblée 2.0.17) et les bibliothèques PubSubClient 2.8, ArduinoJson 7.4.2, DHT sensor library 1.4.6 et Adafruit Unified Sensor. Garder les bibliothèques même en simulation.
2. Si `src/secrets.h` est absent, y copier [le modèle](config/secrets.example.h). Remplir les champs dans la copie uniquement. Groupe A, équipe teamA, compte esp32_teamA, appareil esp32-01. BROKER doit correspondre à l’adresse LAN du PC après activation de son accès local. Le service limité à 127.0.0.1 est inaccessible depuis la carte. Utiliser un identifiant de carte unique et des noms d’équipe et de carte alphanumériques avec tirets. Ne jamais partager les mots de passe dans le dépôt.
3. Prévoir un Mosquitto authentifié sur un réseau de TP isolé. Le port 1883 utilisé ici transporte les données en clair. Le montage actuel ne convient pas à un broker public. Appliquer les [droits par topic](../documentation/mqtt.md).
4. Ouvrir `src/src.ino` dans Arduino IDE. Le code se trouve dans l’onglet `main.ino`. Sélectionner la carte et son port, puis téléverser. Moniteur série à 115200 bauds. L’horloge doit se synchroniser par NTP avant la première publication.
5. Le prototype utilise actuellement `SIMULATE = false`. Pour un essai sans capteurs, choisir `true` puis téléverser. Pour revenir aux mesures réelles, remettre `false` et téléverser de nouveau.

## Étalonnage du sol

Le [programme d’étalonnage](Etalonnage/Etalonnage.ino) lit les sondes en local à 115200 bauds et maintient la sortie pompe inactive. Pendant cet essai la carte ne publie plus sur MQTT. Relever des séries stables à profondeur identique en sol sec puis humide et reporter les valeurs dans `main.ino` avant de téléverser de nouveau `src.ino`.

Le réglage actuel est provisoire. Quatre relevés humides (684, 597, 679 et 752) donnent une moyenne de 678, arrondie à 680 pour `WET`. La valeur `DRY = 3200` reste à mesurer en sol sec. Les 4095 obtenus dans l’air indiquent une saturation. Le pourcentage affiché représente une échelle relative entre les deux bornes.

## Vérifications sur le prototype

- Observer le statut online et deux mesures espacées de 5 secondes. Contrôler la source.
- Envoyer la commande de 10 s documentée. Vérifier l’accusé avec le même identifiant, l’allumage puis l’extinction et la mesure suivante avec pump à false.
- Refaire le test avec une durée de 61 s, un autre appareil ou un horodatage ancien. Vérifier que la LED reste éteinte et qu’aucun accusé n’arrive.
- Couper l’alimentation. Vérifier le Last Will après détection de la perte de connexion par le broker. Rétablir l’alimentation et observer le retour en ligne.
- En mode réel, une lecture DHT invalide ou une entrée analogique saturée arrête la sortie et publie un événement sensor. Vérifier le retour de la télémétrie après correction.
