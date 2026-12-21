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
    B->>B: Journaliser la demande
    B->>M: command avec commandId
    M->>E: Durée bornée
    E->>E: Valider puis piloter la LED
    E->>M: ack
    M->>B: Confirmation
    B-->>R: État confirmé
    E->>E: Extinction à échéance
    E->>M: telemetry avec pump=false
    M->>B: Fin observée du cycle
    B-->>R: Historique actualisé
  end
```
