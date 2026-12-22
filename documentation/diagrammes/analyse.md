# Irrigation intelligente · Analyse fonctionnelle

## Cas d’utilisation

```mermaid
flowchart LR
  A[ADMIN] --> U([Gérer les comptes et rôles])
  A --> P([Associer parcelles, cartes et utilisateurs])
  A --> S([Configurer seuil, cible et mode])
  A --> J([Consulter statistiques et audit global])
  A --> C([Consulter les relevés et alertes])
  A --> D([Commander et suivre la LED])
  B[USER] --> R{Parcelle autorisée ?}
  R -->|Oui| C
  R -->|Oui| D
  R -->|Non| F([Refus API 403])
  B --> H([Consulter ses commandes et événements])
  B --> E([Modifier ses préférences])
  C --> I([Voir historique et durée conseillée])
```

Un ADMIN crée une parcelle et affecte la carte à un utilisateur. L’utilisateur consulte la courbe d’humidité puis, en mode manuel, lance le cycle conseillé ou choisit une durée bornée. Il peut demander l’arrêt avant la fin. Un autre utilisateur sans affectation reçoit un refus même s’il connaît l’identifiant de la parcelle.

## Architecture cible

```mermaid
flowchart LR
  S[Sol et DHT22 ou simulation] --> E[ESP32]
  E --> L[LED pompe]
  E -->|Mesures, statut, accusés| M[Mosquitto]
  M -->|Commande| E
  M <-->|MQTT.js| N[Node.js et Express]
  N <-->|Documents et agrégations| D[(MongoDB)]
  R[React] -->|REST et JWT| N
  N -->|Événements autorisés| R
```

## Séquence d’une mesure

```mermaid
sequenceDiagram
  participant E as ESP32
  participant M as Mosquitto
  participant B as Backend
  participant D as MongoDB
  E->>M: telemetry toutes les 5 s
  M->>B: Transmission du JSON
  B->>B: Contrôler topic, source, date et plages
  B->>D: Enregistrer la mesure et sa parcelle
  B->>B: Calculer le conseil et vérifier le mode
  opt Sol sec
    B->>D: Ouvrir ou actualiser une alerte
  end
```

## Séquence d’une commande manuelle

```mermaid
sequenceDiagram
  participant R as React
  participant B as Backend
  participant M as Mosquitto
  participant E as ESP32
  R->>B: Demande de cycle avec JWT
  B->>B: Vérifier rôle, affectation, mode et durée
  alt Accès interdit
    B-->>R: 403
  else Autorisé et carte disponible
    B->>B: Enregistrer la commande en attente
    B->>M: command avec commandId
    B-->>R: HTTP 202, commandId
    M->>E: Durée bornée
    E->>E: Valider puis piloter la LED
    E->>M: ack
    M->>B: Confirmation
    R->>B: Actualiser les parcelles
    B-->>R: État confirmé
    E->>E: Extinction à échéance
    E->>M: telemetry avec pump=false
    M->>B: Fin observée du cycle
    R->>B: Consulter l'historique
    B-->>R: Historique actualisé
  end
```

## Diagramme de classes

Le modèle décrit les objets métier. Les contrôleurs et services JavaScript assurent les opérations sur ces objets.

```mermaid
classDiagram
  class Utilisateur {
    String email
    String role
    Boolean notifications
  }
  class Parcelle {
    String nom
    String mode
    Number seuil
    Number cible
    Number secondesParPoint
  }
  class Carte {
    String deviceId
    String nom
  }
  class Mesure {
    Date instant
    String source
    Number humiditeSol
    Number temperature
    Number humiditeAir
    Boolean pompe
  }
  class Commande {
    String identifiant
    Number duree
    String statut
  }
  class Cycle {
    Date debut
    Date fin
    Boolean finInconnue
  }
  class Alerte {
    String type
    Boolean ouverte
  }
  class Evenement {
    String action
    String objet
    Date instant
  }
  Utilisateur "*" -- "*" Parcelle : affectation USER
  Carte "1" -- "0..1" Parcelle : surveille
  Parcelle "1" -- "*" Mesure : historique
  Parcelle "1" -- "*" Alerte : signale
  Parcelle "1" -- "*" Commande : reçoit
  Parcelle "1" -- "*" Cycle : enregistre
  Utilisateur "0..1" -- "*" Commande : demande manuelle
  Commande "0..1" -- "0..1" Cycle : déclenche
  Utilisateur "0..1" -- "*" Evenement : auteur
```

## Collections et index MongoDB

Les flèches indiquent les références enregistrées dans les documents. Les nœuds listent les index créés par [le serveur](../../backend/src/config/db.js), en plus de l’index automatique sur `_id`. Les nombres 1 et −1 indiquent le sens de tri.

```mermaid
flowchart BT
  U["users<br/>email 1 unique"]
  D["devices<br/>deviceId 1 unique"]
  P["plots<br/>deviceId 1 unique<br/>users 1 multiclés"]
  M["measurements<br/>plotId 1, at -1 unique<br/>at 1 TTL 90 jours"]
  A["alerts<br/>plotId 1, type 1 unique si open=true<br/>plotId 1, at -1"]
  C["commands<br/>plotId 1, at -1<br/>actor 1, at -1"]
  I["irrigationCycles<br/>plotId 1, at -1"]
  J["auditLogs<br/>at -1"]
  P -->|users| U
  P -->|deviceId| D
  M -->|plotId| P
  A -->|plotId| P
  C -->|plotId| P
  C -->|actor si manuel| U
  I -->|plotId| P
  I -->|commandId si connu| C
  I -->|actor si manuel| U
  J -->|actor si utilisateur| U
```

Le champ `plots.latest` contient une copie de la dernière mesure pour le tableau de bord. Les champs temporaires `pending` et `cycle` référencent la commande en attente et le cycle actif.
