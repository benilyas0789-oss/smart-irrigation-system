# Persistance MongoDB

Le serveur crée les index au démarrage dans la base sélectionnée par MONGODB_URI. Les références utilisent des UUID sous forme de chaînes. Les dates at, end et seen sont des dates BSON. timestamp conserve les millisecondes reçues.

| Collection | Rôle et index utiles |
| --- | --- |
| users | email unique, rôle, hash bcrypt, version du jeton et préférences |
| devices | deviceId unique, nom d’affichage |
| plots | deviceId unique pour une seule parcelle par carte, users multiclés pour le filtrage par utilisateur |
| measurements | (plotId, at décroissant) unique pour les courbes, TTL séparé sur at de 90 jours |
| alerts | (plotId, type) unique pour les alertes ouvertes uniquement, (plotId, at décroissant) pour le journal |
| commands | (plotId, at décroissant) et (actor, at décroissant) pour filtrer les demandes |
| irrigationCycles | (plotId, at décroissant) pour les périodes de marche |
| auditLogs | at décroissant pour les dernières actions |

Les seuils, le mode et le dernier relevé sont intégrés à la parcelle pour le tableau de bord. Les mesures et événements restent séparés pour éviter une croissance illimitée du document. Le retrait d’une parcelle ne réattribue pas ses mesures à la nouvelle parcelle. Les identifiants historiques sont conservés. Le TTL ne concerne que les mesures.

Une collection standard convient à la fréquence du prototype et permet de dédupliquer le couple parcelle/date. Une collection Time Series serait à envisager pour de grandes séries nécessitant une meilleure compression. L’historique utilise $match sur la parcelle et la période, puis $group par tranches de temps pour limiter la courbe à environ 120 points et $bucket pour la répartition du taux d’humidité. La moyenne inclut toutes les sources de la période et signale les points comportant de la simulation.

Le journal retourne au maximum 100 entrées récentes par catégorie. Un arrêt observé par télémétrie peut être décalé de quelques secondes. Une coupure de liaison laisse la fin du cycle inconnue.
