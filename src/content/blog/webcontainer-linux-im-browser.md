---
title: 'WebContainer – Wie mein erstes Terminal im Browser funktionierte'
summary: 'Rückblick auf die erste Fassung der Terminal Missionen: Node.js im Browser per WebContainer, darauf eine selbst geschriebene Shell mit nachgebauten Linux-Befehlen. Was das konnte und warum es kein echtes Linux war.'
publishedAt: 2025-12-04
updatedAt: 2026-12-28
tags:
  - WebContainer
  - WebAssembly
  - Linux
  - Technologie
  - JavaScript
heroImage: ../../assets/blog/motiv-terminal.webp
heroImageAlt: 'Ausgeschaltetes altes Röhrenterminal mit Tastatur auf einer dunklen Werkbank.'
author: Alexander Schneider
---

> **Aktualisiert am 28.12.2026.** Der Artikel beschreibt die erste Fassung der Terminal Missionen vom Dezember 2025. In ihr lief kein echtes Linux, auch wenn das hier stand. Heute läuft im [Linux-Krimi](/projekte/terminal-missionen/) ein echtes Alpine Linux im Emulator v86, ohne WebContainer.

## Ein Terminal, das nur im Browser läuft

Die erste Fassung der Terminal Missionen kam ohne Server aus. Keine VM irgendwo, kein SSH zu irgendeinem Rechner. Das Terminal lief **lokal in deinem Browser**, dank einer Technologie namens WebContainer.

Ein Linux war das nicht. WebContainer bringt Node.js und ein Dateisystem mit, die Linux-Befehle habe ich selbst nachgebaut.

## Was ist WebContainer?

WebContainer ist eine Technologie von [StackBlitz](https://stackblitz.com/), die Node.js und ein Dateisystem direkt im Browser ausführt.

**Das Besondere:**

- Läuft komplett client-side, kein Server nötig
- Basiert auf WebAssembly (WASM)
- Hat ein echtes Dateisystem
- Unterstützt npm und Node.js

StackBlitz nutzt das für ihre Online-IDE. Ich habe damit ein Übungsterminal gebaut.

## Wie funktioniert das technisch?

### 1. WebAssembly als Basis

WebAssembly (WASM) ist ein Binärformat, das nahezu native Geschwindigkeit im Browser erreicht. Statt JavaScript zu interpretieren, führt der Browser kompilierten Code aus.

```
Traditionell:
JavaScript wird interpretiert, das ist langsam

Mit WASM:
Kompilierter Code wird direkt ausgeführt, das ist schnell
```

### 2. Virtuelles Dateisystem

WebContainer emuliert ein POSIX-kompatibles Dateisystem. Wenn du `ls -la` tippst, greift das auf ein echtes (virtuelles) Dateisystem zu:

```javascript
// So mounte ich Dateien in WebContainer
await webcontainer.mount({
  'welcome.txt': {
    file: { contents: 'Willkommen im Terminal!' },
  },
  home: {
    directory: {
      visitor: {
        directory: {
          '.secret': {
            file: { contents: 'U3VwZXJTZWNyZXQxMjM=' },
          },
        },
      },
    },
  },
});
```

### 3. Custom Shell statt jsh

WebContainer kommt mit `jsh`, einer minimalen Shell. Problem: `jsh` findet keine Scripts in `/bin/` wie Bash das tun würde.

**Meine Lösung:** Eine Custom Node.js Shell, die alle Befehle selbst implementiert:

```javascript
const commands = {
  whoami: () => console.log('visitor'),
  pwd: () => console.log(process.cwd()),
  ls: (args) => {
    const entries = fs.readdirSync('.');
    console.log(entries.join('  '));
  },
  // ... 25+ weitere Befehle
};
```

Wenn du `whoami` tippst, führt meine Shell die entsprechende JavaScript-Funktion aus.

## Die Herausforderungen

### Problem 1: jsh findet keine Befehle

Mein erster Ansatz war, Node.js-Scripts in `/bin/` zu legen – wie auf einem echten Linux-System. Hat nicht funktioniert.

**Versuch 1:** Scripts in `/bin/whoami.js` ... `jsh: command not found`  
**Versuch 2:** npm bin linking ... Immer noch nicht gefunden  
**Versuch 3:** Custom Shell ... Funktioniert!

### Problem 2: Cross-Origin Isolation

WebContainer braucht spezielle HTTP-Headers:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Ohne diese Headers kein SharedArrayBuffer, ohne SharedArrayBuffer kein WebContainer.

**Lösung:** Astro Middleware, die diese Headers setzt:

```typescript
// src/middleware.ts
export function onRequest({ request }, next) {
  const response = await next();
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return response;
}
```

### Problem 3: Fallback für ältere Browser

Nicht jeder Browser unterstützt WebContainer. Meine Lösung: Ein Mock-System als Fallback.

```typescript
const canUseWC = canUseWebContainer();

if (!canUseWC) {
  // Mock-Modus: Simulierte Befehle
  initMockMode(terminal);
} else {
  // Echter WebContainer
  await initRealMode(terminal);
}
```

Der Mock-Modus sieht identisch aus, läuft aber ohne WebContainer.

## Der Tech-Stack

Der Stack von damals:

| Komponente             | Technologie                  |
| ---------------------- | ---------------------------- |
| **Framework**          | Astro 5.x                    |
| **UI**                 | React 19 + TypeScript        |
| **Terminal Rendering** | xterm.js                     |
| **Runtime**            | WebContainer API (Node.js)   |
| **Shell**              | Custom Node.js Shell         |
| **Styling**            | Tailwind CSS + Glassmorphism |

## Was dafür spricht

### Keine Server-Kosten

Traditionelle Code-Playgrounds brauchen Server, die User-Code ausführen. Das kostet Geld und ist ein Sicherheitsrisiko.

Mit WebContainer läuft alles im Browser des Users. Ich zahle nur für statisches Hosting.

### Keine Installation

"Installiere erst Docker, dann eine VM, dann Ubuntu..." Das schreckt Anfänger ab.

Mit WebContainer öffnest du einfach den Browser und legst los. Fertig.

### Sicher

Was auch immer du im Terminal machst, es bleibt in deinem Browser. Kein Risiko für dein System.

### Offline-fähig (theoretisch)

Da alles client-side läuft, könnte man das Ganze offline-fähig machen. Gebaut habe ich das nicht.

## Selbst ausprobieren

Du willst WebContainer in deinem eigenen Projekt nutzen? Hier ein minimales Beispiel:

```typescript
import { WebContainer } from '@webcontainer/api';

// WebContainer starten
const webcontainer = await WebContainer.boot();

// Dateien mounten
await webcontainer.mount({
  'index.js': {
    file: { contents: 'console.log("Hello World!")' },
  },
});

// Script ausführen
const process = await webcontainer.spawn('node', ['index.js']);

// Output lesen
process.output.pipeTo(
  new WritableStream({
    write(data) {
      console.log(data);
    },
  })
);
```

**Ressourcen:**

- [WebContainer Docs](https://webcontainers.io/)
- [StackBlitz](https://stackblitz.com/)
- [Mein GitHub Repo](https://github.com/arn0ld87/alexle135.de)

## Fazit

WebContainer ist eine Game-Chan... nein, warte, das Wort darf ich nicht benutzen. 😄

WebContainer ist gut, wenn du Node.js im Browser brauchst. Für ein Linux-Terminal war es der falsche Unterbau: Jeder Befehl, den ich nicht nachgebaut hatte, war ein Fehler.

Wie es mit echtem Linux aussieht: [Linux-Krimi starten](/projekte/terminal-missionen/app/)

---

**Weiterführende Artikel:**

- [Linux-Befehle für Einsteiger](/blog/linux-befehle-fuer-einsteiger/)
- [Docker Ubuntu Setup](/blog/docker-ubuntu-setup/)
- [Terminal Missionen: die Ankündigung von damals](/blog/terminal-missionen-launch-dezember-2025/)
