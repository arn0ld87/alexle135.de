/** Texte über Alex und sein Homelab; `/ueber-mich/` und das 3D-Haus zeigen dieselben. */

export const UEBER_MICH = {
  vorspann:
    'Alexander Schneider, Leipzig. Aktuell mitten in der Umschulung zum Fachinformatiker Systemintegration. Nebenbei läuft ein Homelab, das eigentlich nie für Zuschauer gedacht war, und zwei, drei KI-Projekte, die mir selbst den Alltag interessanter machen.',
  weg: {
    titel: 'Ein paar Umwege, bevor es hier gelandet ist.',
    text: 'Ich bin nicht direkt von der Schule in die IT gestolpert. Erst Bundeswehr, dann ein paar Jahre bei der Post, später Handel und ein Stück Selbstständigkeit. Dass ich am Ende hier gelandet bin, war kein Masterplan, sondern das Ergebnis aus zu vielen Servern im Regal, kaputten Setups im Keller und dem Moment, an dem ich gemerkt habe: Das hier interessiert mich wirklich.',
    umschulung:
      'Seit 2025 läuft die Umschulung zum Fachinformatiker Systemintegration am BFW Leipzig. Abschluss ist für Juni 2027 geplant.',
  },
  grundsaetzeTitel: 'Drei Sachen, die bei mir ziemlich konstant sind.',
  suche: {
    titel: 'Praxis mit echter Reibung, am liebsten in Richtung KI und DevOps.',
    text: 'Nach dem FISI-Abschluss will ich weiter in Richtung lokaler LLM-Inferenz, GraphRAG und Agent-Orchestrierung, am liebsten auf eigener Hardware. Für die Zeit danach suche ich eine Stelle, an der ich an echter Infrastruktur mitarbeiten kann, ohne dass KI ein Fremdwort bleibt.',
    punkte: [
      'Junior-Stelle in Systemintegration oder DevOps ab Sommer 2027',
      'Teams, in denen lokale KI und Self-Hosting kein Nischenthema mehr sind',
      'Kleinere Projektanfragen mit konkretem Problem und sauberer Übergabe',
    ],
  },
} as const;

export const GRUNDSAETZE = [
  {
    label: 'Robust schlägt beeindruckend',
    text: 'Ein langweilig laufendes Setup ist mehr wert als eine Architektur, die auf Folien gut aussieht und sonst nirgends.',
  },
  {
    label: 'Erst Problem, dann Tool',
    text: 'Die meisten Projekte entstehen, weil ich selbst ein Problem hatte.',
  },
  {
    label: 'Doku gehört dazu',
    text: 'Wenn ich das Setup in drei Monaten selbst nicht mehr verstehe, ist es nicht fertig. Die Doku kommt nicht immer zuerst, aber sie kommt.',
  },
] as const;

export const HOMELAB = {
  titel: 'Werkstatt, kein Showroom.',
  text: 'Im Homelab teste ich, was auf dem VPS und später im Job stabil laufen soll. Hier darf auch mal was krachen, weil es genau dafür da ist.',
  /** `haus` ersetzt den Satz im 3D-Haus: Dort steht kein Anbieter. */
  teile: [
    {
      id: 'vps',
      titel: 'ARM-VPS',
      satz: 'ARM-VPS bei Netcup mit Docker-Diensten hinter Traefik: Portfolio, Self-Hosted-Services, eigene PostgreSQL, eigene Tools',
      haus: 'ARM-VPS mit Docker-Diensten hinter Traefik: Portfolio, Self-Hosted-Services, eigene PostgreSQL, eigene Tools',
    },
    {
      id: 'tailnet',
      titel: 'Tailscale-Tailnet',
      satz: 'Tailscale-Tailnet, damit nichts unnötig im offenen Netz hängt',
    },
    {
      id: 'dns',
      titel: 'AdGuard Home',
      satz: 'AdGuard Home als DNS-Filter für Werbung und Tracker im Heimnetz',
    },
    {
      id: 'rechner',
      titel: 'Meine Rechner',
      satz: 'Desktop-PC mit Omarchy, der zu Hause auch der Server ist, MacBook Air M3 für unterwegs, ein iMac 2017 mit OCLP für alles dazwischen',
    },
  ],
} as const satisfies {
  titel: string;
  text: string;
  teile: readonly { id: string; titel: string; satz: string; haus?: string }[];
};

export const KONTAKT = {
  text: 'Ob Junior-Stelle ab Sommer 2027, gemeinsames Side-Project, technischer Austausch oder ein konkretes Infrastruktur-Thema – schreib mir kurz, was der Kontext ist. Werktags antworte ich innerhalb von 24 Stunden.',
  mail: 'schneider@alex-schneider.dev',
} as const;
