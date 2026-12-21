# Irriga

Irriga suit l’humidité du sol, la température et l’humidité de l’air par parcelle. Depuis le tableau de bord, l’utilisateur consulte les alertes, choisit une durée et commande une LED qui représente la pompe. Une confirmation MQTT indique si la carte a appliqué la commande.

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

Ilias Hammanou et Ilyas Benallal.
