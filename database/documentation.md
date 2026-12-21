# Mise en service locale

1. Démarrer MongoDB et Mosquitto. Le service local nécessite les deux comptes et les droits décrits dans [le contrat MQTT](../documentation/mqtt.md).
2. Depuis la racine, lancer `node database/setup.js`. Le script vérifie le mot de passe MQTT du serveur. Saisir ensuite une adresse et un mot de passe propres à Irriga. Le script crée backend/.env s’il manque, génère la clé JWT puis appelle le script de seed pour créer le premier ADMIN et la parcelle esp32-01 en mode manuel. Un second lancement refuse de recréer l’administrateur.
3. Autre méthode pour un environnement disposant déjà de secrets injectés localement : fournir JWT_SECRET (32 caractères aléatoires minimum), MQTT_PASSWORD et MONGODB_URI selon backend/.env.example. Fournir ADMIN_EMAIL et ADMIN_PASSWORD uniquement au processus `npm run seed`.
4. Sous Windows, lancer `npm.cmd start` puis ouvrir http://127.0.0.1:5000. Le serveur écoute sur la boucle locale. La connexion de la carte nécessite une configuration réseau distincte du broker.
5. Dans Administration, créer un USER et modifier la parcelle pour lui donner accès. Le compte USER peut commander en mode manuel, arrêter un cycle automatique et consulter ses propres commandes. Le mode, les seuils et les affectations sont réservés aux administrateurs.

Les fichiers locaux de secrets sont ignorés par Git. Éviter de les synchroniser ou de les inclure dans les captures. Le profil de démonstration n’utilise ni cette base ni ces mots de passe.
