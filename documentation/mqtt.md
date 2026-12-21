# Contrat MQTT · Sujet 01

Racine par carte : `kit-esp32/01/<A|B>/<equipe>/<deviceId>/`. Exemple utilisé : `kit-esp32/01/A/teamA/esp32-01/`.  Le dernier segment identifie une carte, même si l’équipe en installe plusieurs.

| Suffixe | Émetteur | QoS publication | Retenu | Contenu |
| --- | --- | --- | --- | --- |
| status | Carte ou broker | 0 en ligne, 1 LWT | oui | Texte online ou offline |
| telemetry | Carte | 0 | non | Mesure JSON toutes les 5 s |
| command | Backend | 1 | non | Durée entière de 0 à 60 s, 0 pour arrêter |
| ack | Carte | 0 | non | Accusé de commande appliquée |
| events | Carte | 0 | non | Erreur de capteur |

## Exemples

Les temps sont en millisecondes Unix. Le champ source vaut real ou simulated et correspond au mode du capteur. La LED reste physique dans les deux modes.

```json
{"deviceId":"esp32-01","timestamp":1800000000000,"source":"simulated","soilMoisture":30,"temperature":24.5,"airHumidity":62,"pump":false}
```

Pour générer une commande fraîche dans PowerShell, exécuter la ligne suivante. Publier immédiatement le résultat via un client MQTT authentifié sur le topic command de la carte, sans rétention.

```powershell
@{deviceId='esp32-01'; timestamp=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); source='simulated'; commandId=[guid]::NewGuid().ToString(); durationSec=10} | ConvertTo-Json -Compress
```

Exemple de réponse sur ack avec l’identifiant de la commande reçue :

```json
{"deviceId":"esp32-01","timestamp":1800000001000,"source":"simulated","commandId":"demo-1","durationSec":10,"pump":true}
```

Exemple sur events en mode réel :

```json
{"deviceId":"esp32-01","timestamp":1800000005000,"source":"real","error":"sensor","pump":false}
```

La carte exige les cinq champs de commande. L’identifiant comporte 1 à 64 caractères alphanumériques ou tirets. L’horodatage doit être strictement supérieur au dernier accepté depuis le démarrage et compris entre −15 et +3 s de l’horloge de la carte. Une commande rejetée ne modifie pas la LED.

## Droits Mosquitto et suivi côté serveur

Désactiver les accès anonymes. Créer un compte par carte et un compte distinct pour le backend. Exemple d’ACL pour une carte :

```text
user esp32_teamA
topic read kit-esp32/01/A/teamA/esp32-01/command
topic write kit-esp32/01/A/teamA/esp32-01/telemetry
topic write kit-esp32/01/A/teamA/esp32-01/ack
topic write kit-esp32/01/A/teamA/esp32-01/status
topic write kit-esp32/01/A/teamA/esp32-01/events

user backend_teamA
topic write kit-esp32/01/A/teamA/+/command
topic read kit-esp32/01/A/teamA/+/telemetry
topic read kit-esp32/01/A/teamA/+/ack
topic read kit-esp32/01/A/teamA/+/status
topic read kit-esp32/01/A/teamA/+/events
```

Vérifier la correspondance topic/document et l’autorisation sur la parcelle. Bloquer tout nouveau départ si une commande est en attente, si le capteur est en erreur ou si les mesures sont absentes depuis plus de 15 s. Distinguer la perte de télémétrie du statut offline. Une publication seule ne prouve pas l’allumage. Corréler l’accusé par commandId, puis confirmer l’arrêt par un accusé ou une mesure. Signaler un état inconnu en l’absence de confirmation.
