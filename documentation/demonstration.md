# Irriga · Conducteur de la démonstration

**Sujet 01 · Équipe A · 10 minutes**

Le premier intervenant présente l’administration et le matériel. Le second utilise le compte USER et explique le contrôle d’accès. Les phrases entre guillemets servent de repères à adapter aux résultats visibles.

## Avant de filmer

- Garder le point d’accès actif. Ouvrir http://127.0.0.1:5000 et vérifier Parcelle 01, ESP32 en ligne, Données réelles, Manuel et Arrêtée. Attendre deux relevés. Se déconnecter pour revenir à l’écran de connexion.
- Placer la LED de la broche 18 à côté de l’écran. Filmer dix secondes en paysage et relire l’essai pour vérifier que les chiffres et la LED se voient ensemble. Garder le module électronique au sec.
- Préparer une adresse de test inédite et un mot de passe temporaire. Dans Postman, préparer hors champ une session USER valide de la même installation. Vérifier le rôle dans Profil, puis ouvrir GET Utilisateurs, onglet Params. Ne pas montrer la réponse de Connexion, les jetons, les variables privées ni le code de configuration.
- Couper les notifications. Si la commande a été répétée, attendre au moins 30 secondes après l’arrêt avant un nouveau départ.

## 0 à 2 min · Administrer une parcelle

**Intervenant 1** — « Voici Irriga, notre système de suivi et de commande de l’irrigation. La sonde mesure l’humidité du sol et le DHT22 relève la température et l’humidité de l’air. La LED représente la pompe. »

Montrer le boîtier, puis se connecter en ADMIN. Dans Administration → Utilisateurs → Ajouter, saisir le nom et l’adresse de test, garder le rôle USER et enregistrer. Dans Parcelles, modifier Parcelle 01 au crayon. Cocher le nouveau compte en conservant les affectations existantes. Enregistrer puis se déconnecter.

« L’administrateur choisit les parcelles accessibles à chaque utilisateur. Nous allons maintenant vérifier les droits du compte que nous venons de créer. »

## 2 à 4 min · Recevoir une mesure réelle

**Intervenant 2** — Se connecter avec le nouveau compte. Montrer Parcelle 01, les badges de connexion et de source, puis lire les trois valeurs du moment. Montrer un point récent de la courbe ou le dernier relevé. Si l’heure affichée reste à la même minute, attendre le changement de minute.

« L’ESP32 envoie un relevé toutes les cinq secondes par MQTT. Le serveur l’associe à cette parcelle et le conserve dans MongoDB. La valeur du sol est un indice relatif à notre étalonnage. »

Comparer le relevé à la ligne de seuil. Si le sol est au-dessus du seuil, expliquer pourquoi aucune durée automatique n’est conseillée.

## 4 à 6 min · Prouver la commande physique

**Intervenant 2** — Dans Pompe → Manuel, saisir 10 dans Durée. Cadrer la LED et le bouton avant de cliquer sur Arroser 10 s. Garder un plan continu du clic jusqu’à l’extinction. Attendre ensuite le retour à Arrêtée.

« Je demande dix secondes de marche. Le serveur transmet la commande à la carte. L’ESP32 pilote la LED et gère lui-même l’arrêt à l’échéance. »

**Intervenant 1** — « En automatique, le serveur compare la mesure au seuil. Lors de notre essai à 69 %, avec un seuil de 75 % et une cible de 85 %, l’écart était de 16 points. À une seconde par point, la durée calculée était de 16 secondes. » Préciser qu’il s’agit d’un essai antérieur. Laisser les réglages actuels inchangés.

## 6 à 7 min · Retrouver la preuve dans l’historique

**Intervenant 2** — Ouvrir Historique → Données réelles. Passer de 24 h à 1 h. Montrer la commande manuelle de 10 s, son statut et le cycle correspondant.

« La commande indique la durée demandée. Le cycle indique la durée observée. La mesure qui signale l’arrêt peut arriver quelques secondes après l’extinction. » Si la confirmation manque, signaler l’état affiché et vérifier la liaison.

## 7 à 8 min · Vérifier le refus côté serveur

**Intervenant 2** — Dans Postman, exécuter GET Utilisateurs avec le jeton USER préparé. Cadrer la requête et le résultat 403 Forbidden.

« Le serveur reconnaît le compte, mais il réserve la liste des utilisateurs à l’administrateur. Même en passant directement par l’API, cette opération est refusée. »

Si la réponse est 401, refaire la connexion USER hors champ. Si elle est 200, vérifier le rôle actif avant de reprendre. Ne pas afficher les données des comptes.

## 8 à 10 min · Détecter la coupure et le retour

**Intervenant 1** — Revenir au tableau de bord. Vérifier que la LED pompe est éteinte. Laisser le téléphone et le serveur connectés. Débrancher uniquement l’alimentation USB de l’ESP32. Attendre le changement d’état, puis montrer la commande indisponible et l’alerte dans Alertes.

« Les dernières valeurs restent visibles, mais la carte ne fournit plus de mesures fraîches. Irriga bloque les nouveaux départs. Le courtier peut signaler la perte de liaison et le serveur surveille aussi l’âge des relevés. »

Rebrancher la carte. Montrer le retour en ligne et un nouveau relevé réel avant de conclure. Si la reconnexion prend du temps, conserver le délai réel ou signaler la coupe au montage.

« Nous avons suivi une mesure de la sonde jusqu’au tableau de bord, commandé une sortie physique et vérifié le comportement du système en cas de perte de liaison. »

## Vérification de la vidéo

Relire la séquence du clic à l’extinction, le refus 403 et l’alerte hors ligne. Vérifier le son et l’absence de secrets. Conserver une copie locale avant le partage.
