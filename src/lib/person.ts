/** Kurzform der Person für strukturierte Daten; ein Verweis nur über `@id` hat auf einer anderen Seite keinen Typ. */
export const PERSON_KURZ = {
  '@type': 'Person',
  '@id': 'https://alex-schneider.dev/#person',
  name: 'Alexander Schneider',
  url: 'https://alex-schneider.dev/ueber-mich/',
} as const;

/** Angaben zur Person für Startseite und „Über mich“. Das Bild ergänzt die Seite. */
export const PERSON = {
  ...PERSON_KURZ,
  jobTitle: 'Angehender Fachinformatiker Systemintegration',
  address: { '@type': 'PostalAddress', addressLocality: 'Leipzig', addressCountry: 'DE' },
  sameAs: [
    'https://www.wikidata.org/wiki/Q139493022',
    'https://github.com/arn0ld87',
    'https://www.linkedin.com/in/alexander-schneider-9a8b38379',
    'https://www.xing.com/profile/Alexander_Schneider010923/web_profiles',
    'https://www.threads.net/@alexle135',
    'https://www.instagram.com/alexxaar87',
    'https://www.facebook.com/AlexLE135',
  ],
  knowsAbout: [
    'DevOps',
    'Linux',
    'Docker',
    'CI/CD',
    'Systemintegration',
    'Automatisierung',
    'KI-Workflows',
    'Nginx',
    'systemd',
    'Proxmox',
  ],
};
