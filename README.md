# Irriga

Irriga suit l’humidité du sol, la température et l’humidité de l’air par parcelle. Depuis le tableau de bord, l’utilisateur consulte les alertes, choisit une durée et commande une LED qui représente la pompe. Une confirmation MQTT indique si la carte a appliqué la commande.

![La sonde dans la terre, l’ESP32 alimenté par USB et la plaque d’essai avec ses deux LED](documentation/photos-prototype/vue-ensemble.png)

*Prototype de l’équipe A · Sujet 01. La sonde plonge dans le bac de terre. La carte et la plaque d’essai restent à l’extérieur du bac.*

## Du sol au tableau de bord

Toutes les cinq secondes, l’ESP32 transmet les mesures à Mosquitto. Le serveur les enregistre dans MongoDB et calcule une durée d’arrosage si le sol est sous le seuil de la parcelle. En mode automatique, il envoie la commande à la carte. En mode manuel, l’utilisateur choisit la durée dans l’interface.

| Élément | Broche ESP32 | Rôle dans le prototype |
| --- | --- | --- |
| Sonde de sol, sortie AO | GPIO 34 | Mesure relative de l’humidité du sol |
| DHT22 | GPIO 4 | Température et humidité de l’air |
| LED verte | GPIO 18 | Représente la pompe en marche |
| LED rouge | GPIO 19 | Signale une erreur de lecture des capteurs |

### Lire les deux voyants de la plaque d’essai

| Pompe en marche · GPIO 18 | Défaut de mesure · GPIO 19 |
| :--- | :--- |
| ![LED verte allumée à côté du couvercle transparent](documentation/photos-prototype/led-pompe.png) | ![LED rouge externe allumée après le retrait de la sonde](documentation/photos-prototype/led-alerte.png) |
| La LED verte s’allume pendant la commande manuelle de 10 s, puis s’éteint à l’échéance. | Après le retrait de la sonde, la LED rouge s’allume. La sortie pompe reste éteinte. |

Les petits voyants rouges du module de sol, visibles à gauche, sont indépendants de la LED d’alerte. Un sol sous le seuil peut déclencher un arrosage automatique. Une mesure invalide entraîne l’arrêt de la sortie pompe.

Lors des essais, nous avons ajouté l’eau à la main. La LED permet de vérifier la commande et sa durée. La borne sèche de la sonde reste à étalonner dans la terre.

[Voir le câblage](documentation/photos-prototype/esp32-cablage.png) · [Essai en sol humide](documentation/photos-prototype/essai-sol-humide.png) · [Sonde après arrosage](documentation/photos-prototype/sonde-apres-arrosage.png)

## Rapports et démonstration

- [Rapport fonctionnel](documentation/rapports/Irriga-01-fonctionnel.docx) — profils, tableau de bord et essais d’arrosage.
- [Rapport conceptuel](documentation/rapports/Irriga-02-conceptuel.docx) — architecture, séquences et modèle de données.
- [Rapport technique](documentation/rapports/Irriga-03-technique.docx) — montage, étalonnage, API, persistance et résultats des essais.
- [Scénario de démonstration](documentation/demonstration.md) — parcours ADMIN et USER, commande de la LED, contrôle d’accès et perte de liaison.

## Essayer l’application

Prérequis testés sous Windows : Node.js 26, MongoDB local sur le port 27017 et Mosquitto 2.1 installé dans `C:\Program Files\Mosquitto`. Exécuter à la racine.

```sh
npm ci
npm run build
npm run demo
```

Ouvrir [la démonstration](http://127.0.0.1:5050) et utiliser le mot de passe temporaire affiché dans le terminal avec `admin@irriga.test` ou `user@irriga.test`. L’avatar ouvre le profil et la déconnexion. Le simulateur publie toutes les deux secondes. Les écrans se rafraîchissent toutes les quatre secondes.

La démo crée une base MongoDB temporaire distincte et un broker authentifié sur le port 31885, limité à la machine locale. Les mesures sont simulées et aucune commande ne rejoint la carte physique. Arrêter avec Ctrl+C pour fermer les services de démonstration et supprimer la base temporaire.

## Utiliser le kit

1. Installer les dépendances avec `npm ci`, puis compiler l’interface avec `npm run build`. Suivre la [configuration locale et la création du premier administrateur](database/documentation.md).
2. Préparer les [droits MQTT](documentation/mqtt.md) et le [firmware ESP32](esp32/README.md). Vérifier les broches et calibrer la sonde. Le broker doit être accessible depuis le réseau du kit.
3. Lancer `npm start` et ouvrir [Irriga](http://127.0.0.1:5000). Le serveur Express fournit aussi les fichiers React compilés.
4. Créer un utilisateur dans **Administration** et lui affecter une parcelle. En mode manuel, demander un arrosage et vérifier l’accusé ainsi que le cycle dans **Historique**.

## Consulter les mesures

Le tableau de bord trace uniquement les mesures de même origine que le dernier relevé de la parcelle. Dans **Historique**, choisir **Données réelles** ou **Données simulées** pour filtrer les courbes, la répartition, les cycles et les commandes. Les alertes des deux sources restent visibles dans **Alertes**. L’API accepte le paramètre facultatif `source=real` ou `source=simulated` sur la route d’historique.

## Comment la durée est calculée

Sous le seuil configuré, la recommandation correspond au déficit par rapport à la cible multiplié par un coefficient en secondes par point, arrondi à la seconde supérieure et plafonné à 60 s. À 30 % pour un seuil de 35 %, une cible de 50 % et une seconde par point, Irriga conseille 20 s. Le coefficient est à calibrer. Le mode automatique demande aussi l’arrêt si la cible est atteinte. Après un arrêt, le système attend 30 s avant un nouveau départ.

## Architecture et tests

- **ESP32 et Mosquitto** — Télémétrie, commandes, accusés et détection des déconnexions.
- **Express et MongoDB** — JWT de quatre heures, mots de passe bcrypt, autorisations par parcelle, [collections et index](database/collections-et-index.md).
- **React et Recharts** — Tableau de bord, historique, alertes, profils et administration en français.
- [Collection Postman](documentation/Irriga.postman_collection.json) · [Diagrammes](documentation/diagrammes/analyse.md)

Dans Postman, importer le fichier JSON et sélectionner un environnement local avec les variables privées `email` et `password`. Exécuter **Connexion**, **Profil**, puis **Parcelles** pour obtenir le jeton et l’identifiant de la première parcelle accessible. Vérifier la parcelle avant de commander la LED. Les requêtes de création et de modification de compte utilisent aussi `userPassword`. Exécuter les requêtes une à une, car la collection inclut des suppressions.

`npm test` vérifie les règles d’irrigation. `npm run test:integration` lance une démo isolée pour tester les droits, le transport MQTT, les commandes et les alertes. Arrêter toute démo existante avant ce test. Il inclut une attente réelle de 30 s entre deux cycles.

## Contributeurs

Nous avons travaillé en binôme tout au long du projet. Voici comment nous avons réparti le travail.

| Tâche | Ilyas Benallal | Ilias Hammanou |
| --- | :---: | :---: |
| Développement du backend | 50 % | 50 % |
| Développement du frontend | 50 % | 50 % |
| Tests du système | 50 % | 50 % |
| Photographies du prototype | 50 % | 50 % |
| Enregistrement des vidéos | 50 % | 50 % |
| Captures d’écran du site pendant les essais | 50 % | 50 % |

Ilyas Benallal a pris en charge la base de données MongoDB ainsi que les tests et la documentation de l’API dans Postman. Ilias Hammanou a réalisé le câblage du prototype ESP32 et rédigé le script de la vidéo de démonstration.
