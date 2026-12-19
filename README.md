# Smart Irrigation Management System

**Sujet 01 · Équipe A · Ilias Hammanou et Ilyas Benallal**

Le projet aide à décider quand arroser chaque parcelle et pendant combien de temps. L’ESP32 relève la température de l’air et l’humidité du sol. Une LED représente la pompe sur le prototype.

## Architecture prévue

- **ESP32** — Mesure de température et d’humidité de l’air avec le DHT11, sonde d’humidité du sol à intégrer, commande de la LED et mode simulation.
- **Mosquitto** — Comptes distincts pour la carte et le serveur. Les échanges utilisent le préfixe `kit-esp32/01/A/teamA/esp32-01/`.
- **Node.js, Express et MongoDB** — Contrôle des accès, calcul des recommandations et conservation des mesures, alertes et cycles.
- **React** — Suivi des parcelles en temps réel, historique et commandes pour les utilisateurs autorisés.

## Avancement du binôme

Les premiers essais de la LED, du DHT11 et du Wi-Fi ont été réalisés séparément. La base locale `smart_irrigation` contient la collection `measurements`. Les tests MQTT sur le poste de développement ont confirmé les échanges dans les deux sens avec authentification. Le broker écoute uniquement sur `127.0.0.1`. La communication avec la carte via le réseau local reste à tester.

## Quand arroser ?

Exemple pédagogique pour une parcelle avec un seuil de 35 %, une cible de 50 % et une seconde par point d’humidité. À 30 %, le déficit est de 20 points. Le système recommande donc 20 secondes. À 35 % ou plus, aucun nouveau départ. En automatique, une mesure à 50 % ou plus pendant l’arrosage demande un arrêt anticipé.

La durée vaut le déficit multiplié par le nombre de secondes par point, arrondi à la seconde supérieure et plafonné à 60 s. Le coefficient est à calibrer par parcelle. En simulation, la valeur de départ correspond à une hausse de 5 points toutes les 5 s. Après un arrêt, attendre 30 s avant de réévaluer un départ. Le mode manuel conserve la recommandation et laisse la décision à l’utilisateur.

## Suite du projet

| Jalon | Travail restant |
| --- | --- |
| L1 | Renseigner les paramètres du kit, vérifier sur carte et conserver les preuves MQTT et LED. |
| L2 | Relier le calcul au client MQTT.js, gérer les commandes en attente, enregistrer mesures, cycles et alertes dans MongoDB. Ajouter Express, JWT, bcrypt, seed ADMIN, autorisations par parcelle, audit et Postman. |
| L3 | Créer les espaces React ADMIN et USER, les courbes filtrables, le badge de source, les commandes et les alertes. |
| Final | Vérifier les accès interdits et les pannes, finir le boîtier, les rapports, les diagrammes et la vidéo. |

## Repères pour les prochains ajouts

Le premier commit présente le projet. Les fichiers de travail seront intégrés au fil des validations du binôme.

| Fichier | Contenu |
| --- | --- |
| `esp32/README.md` | Configuration Wi-Fi et MQTT de la carte |
| `documentation/mqtt.md` | Topics, exemples JSON et contrôle de la LED |
| `documentation/diagrammes/analyse.md` | Cas d’utilisation et architecture cible |
| `backend/src/services/irrigation.mjs` | Calcul de la durée conseillée |

Une fois les tests intégrés, exécuter `node --test backend/test/irrigation.test.mjs` depuis la racine avec Node.js 20 ou supérieur. Le calcul est testé isolément avant son raccordement au client MQTT.
