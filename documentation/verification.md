# Irriga — Vérification avant remise

Sujet 01, équipe A. Cette grille distingue les essais réalisés sur le prototype, les tests sur la démo isolée et les livrables restant à préparer.

## Bilan du cahier des charges

| Critère | Éléments vérifiables | À compléter ou à vérifier |
| --- | --- | --- |
| A · Fonctionnalités et technique (7) | ESP32 physique, DHT22 et sonde de sol, LED sur GPIO 18, modes manuel et automatique, conseil de durée, cycles, alertes et reconnexion. Les [topics](mqtt.md) utilisent le préfixe du sujet 01 et un identifiant de carte. Les mesures portent la source et la date. | Démontrer l’arrêt anticipé sur atteinte de la cible réelle. La règle est couverte par un test unitaire. Mesurer le point sec si possible et préciser la limite de calibration. |
| B · Ergonomie et UX (3) | Tableau de bord, historique par période et source, alertes, administration et profil. Le changement de source a été testé sur la démo à 375 et 1320 pixels. | Refaire le parcours complet sur téléphone. La vérification à largeur réduite ne couvre pas le matériel mobile. |
| C · Boîtier et prototypage (2) | [Vue d’ensemble](photos-prototype/vue-ensemble.png), [câblage](photos-prototype/esp32-cablage.png) et [essai en sol humide](photos-prototype/essai-sol-humide.png). | Les photos montrent le bac de terre et la carte à l’extérieur. Vérifier que la fixation de la carte et le cheminement des fils sont visibles dans la vidéo. |
| D · Présentation et documentation (5) | Rapports [fonctionnel](rapports/Irriga-01-fonctionnel.docx), [conceptuel](rapports/Irriga-02-conceptuel.docx) et [technique](rapports/Irriga-03-technique.docx), [six diagrammes](diagrammes/analyse.md), [analyse MongoDB](../database/collections-et-index.md), [README](../README.md) et [collection Postman](Irriga.postman_collection.json). Le binôme a terminé l’enregistrement de la démonstration. | Vérifier le contenu de la vidéo et les droits de lecture de tous les liens avant la remise. |
| E · Sécurité (3) | Premier ADMIN par [seed](../database/seed.js), bcrypt, JWT de 4 h, contrôle du rôle et des affectations, validation des commandes et audit. Comptes MQTT distincts et fichiers locaux exclus de Git. | Renouveler les secrets exposés en capture, vérifier les exports et masquer les jetons à l’écran. Mosquitto sur 1883 est authentifié et non chiffré. Utiliser un réseau de démonstration isolé. |

## Essais et preuves

- Sur le kit, le binôme a constaté l’allumage de la LED à distance puis en automatique. Avec 69 % mesurés, un seuil de 75 %, une cible de 85 % et 1 s par point, la carte a confirmé des commandes de 16 s. La LED représente la pompe. L’humidité réelle ne change pas sous l’effet de la LED.
- En décembre 2026, les essais de saturation ADC et de déconnexion ont ouvert puis résolu les alertes « Capteur défaillant » et « Hors ligne » dans MongoDB. Le retour au mode manuel avec seuil 35 % et cible 50 % a été vérifié.
- À la racine, `npm test` couvre les décisions d’arrosage. `npm run test:integration` utilise une base et un broker temporaires. Les tests incluent le refus sans jeton, le refus d’accès hors périmètre, les commandes, le délai entre cycles, le filtre de source et la perte de liaison.
- Pour tester l’arrêt anticipé, utiliser uniquement la LED. Choisir un seuil de départ supérieur au relevé courant et une cible encore supérieure. Après le départ automatique, humidifier la terre jusqu’à atteindre la cible avant la fin du compte à rebours. Vérifier la commande d’arrêt confirmée et le cycle dans l’historique ADMIN, puis rétablir les réglages initiaux.

## Répétition de la soutenance

| Temps | Action et preuve à montrer |
| --- | --- |
| 0–2 min | Connexion ADMIN, création d’un USER puis affectation à Parcelle 01. |
| 2–4 min | Connexion USER, relevé réel en direct et heure de mise à jour. |
| 4–6 min | Commande manuelle de 10 s, LED allumée puis éteinte et accusé de réception. |
| 6–7 min | Historique des commandes et des cycles, changement de période et de source. |
| 7–8 min | Dans Postman, utiliser le jeton USER pour demander la liste des utilisateurs. Vérifier le refus 403 sans montrer le jeton. |
| 8–10 min | Débrancher l’ESP32, observer l’alerte et les commandes indisponibles, puis reconnecter la carte. |

## Avant le dépôt Classroom

Vérifier que les deux membres sont correctement inscrits et que l’historique Git correspond aux contributions effectives. Vérifier la branche publiée, les droits de lecture du dépôt privé et les liens vers Postman, les rapports et la démonstration. Le texte fourni donne des délais relatifs. Consulter Classroom pour les dates exactes.
