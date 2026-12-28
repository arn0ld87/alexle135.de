---
title: 'Docker auf Ubuntu 24.04 installieren: Engine + Compose'
metaDescription: 'Docker Engine und Compose auf Ubuntu 24.04 installieren: offizielles apt-Repo statt Snap, GPG-Key, Docker ohne sudo und warum UFW deine Ports nicht schützt.'
summary: Praktische Anleitung zur Docker-Installation mit allen Fehlern, die ich dabei gemacht habe
tldr: 'Docker Engine und Docker Compose sauber auf Ubuntu 24.04 installieren: über das offizielle apt-Repo statt über Snap, User in die docker-Gruppe aufnehmen, Funktionstest mit hello-world. Dazu zwei Fehler, die ich selbst gemacht habe, und eine Warnung: Veröffentlichte Docker-Ports umgehen UFW.'
tags:
  - Docker
  - Ubuntu
  - Linux
  - Tutorial
heroImage: ../../assets/blog/motiv-container.webp
heroImageAlt: 'Gestapelte graue Stahlkisten auf Betonboden, eine davon offen.'
publishedAt: 2025-11-08
updatedAt: 2026-12-28
author: Alexander Schneider
---

## Das Ziel

Ich wollte Docker auf Ubuntu 24.04 installieren und zum Laufen bringen. Das klingt erstmal einfach, war es für mich am Anfang aber nicht. Es gab einige Stolpersteine, die ich dir ersparen möchte.

## Warum Docker?

Docker verpackt deine Apps in Container – inklusive allem, was sie zum Laufen brauchen. Das bedeutet: Kein "Dependency-Chaos" mehr. Wenn es einmal gebaut ist, läuft es überall gleich.

In meiner FISI-Ausbildung kam ich um das Thema Docker nicht herum. Anstatt nur theoretisch darüber zu lesen, habe ich mich entschieden, es einfach praktisch umzusetzen.

## Was du brauchst

- Ein System mit Ubuntu 24.04 (andere Versionen funktionieren meist ähnlich)
- Root-Zugriff oder einen User mit `sudo`-Rechten
- Etwa 10-15 Minuten Zeit
- Eine aktive Internetverbindung

## Schritt-für-Schritt Anleitung

### Schritt 1: System aktualisieren

Bevor wir irgendetwas installieren, bringen wir das System auf den neuesten Stand. Das vermeidet Konflikte mit veralteten Paketen.

```bash
sudo apt update && sudo apt upgrade -y
```

### Schritt 2: Alte Docker-Versionen entfernen

Ich hatte den Fehler gemacht, eine alte Docker-Version aus dem Standard-Ubuntu-Repository zu nutzen. Diese war veraltet und machte Probleme mit `docker-compose`. Deshalb: Erstmal alles Alte wegputzen.

```bash
sudo apt remove $(dpkg --get-selections docker.io docker-compose docker-compose-v2 docker-doc docker-buildx podman-docker containerd runc | cut -f1)
```

Meldet `apt`, dass keines dieser Pakete installiert ist, ist das kein Fehler. Images, Container und Volumes unter `/var/lib/docker/` bleiben dabei erhalten.

### Schritt 3: Das offizielle Docker Repository hinzufügen

Wir wollen die neueste Version direkt von Docker, nicht die veraltete von Ubuntu. Dafür müssen wir den GPG-Key und das Repository hinzufügen. Die Befehle folgen der [offiziellen Docker-Anleitung](https://docs.docker.com/engine/install/ubuntu/): Der Key liegt als `docker.asc` unter `/etc/apt/keyrings/`, das Repository steht im deb822-Format in `docker.sources`.

```bash
# Notwendige Tools installieren
sudo apt update
sudo apt install ca-certificates curl

# Docker GPG Key hinzufügen
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

# Das Repository zu den Apt-Quellen hinzufügen
sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
```

Falls du die Anleitung früher schon mit `docker.gpg` und `docker.list` durchgespielt hast: Lösche die alte `docker.list`, sonst kennt `apt` das Repository doppelt.

### Schritt 4: Docker installieren

Jetzt, wo die Quelle bekannt ist, können wir Docker und die zugehörigen Plugins installieren.

```bash
sudo apt update
sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin -y
```

### Schritt 5: Installation überprüfen

Lass uns checken, ob alles geklappt hat.

```bash
docker --version
docker compose version
```

Beide Befehle sollten eine Versionsnummer ausgeben. Welche genau, hängt davon ab, wann du installierst.

### Schritt 6: Docker ohne sudo nutzen (Optional aber empfohlen)

Standardmäßig musst du vor jeden Docker-Befehl `sudo` schreiben. Das nervt auf Dauer gewaltig. Wir fügen daher unseren User zur `docker`-Gruppe hinzu.

```bash
sudo groupadd docker      # meldet "existiert bereits", wenn das Paket die Gruppe angelegt hat
sudo usermod -aG docker $USER
newgrp docker             # Gruppe in der aktuellen Shell aktivieren
```

**Wichtig:** Dauerhaft wirksam wird das erst, wenn du dich einmal aus- und wieder einloggst. `newgrp docker` gilt nur für die aktuelle Shell.

**Sicherheitshinweis:** Wer in der `docker`-Gruppe ist, hat faktisch Root-Rechte auf dem System. Nimm dort also nur User auf, denen du auch `sudo` geben würdest.

## Der Funktionstest

Jetzt kommt der Moment der Wahrheit. Wir starten den berühmten "Hello World" Container.

```bash
docker run hello-world
```

Wenn alles passt, siehst du:

```
Hello from Docker!
This message shows that your installation appears to be working correctly.
```

## Fehler, die ich gemacht habe (und wie du sie vermeidest)

### Fehler 1: Installation über Snap

Ich habe zuerst versucht, Docker über Snap zu installieren. Das führte zu seltsamen Berechtigungsproblemen und Container konnten teilweise nicht auf Dateien zugreifen.
**Lösung:** Snap-Version deinstallieren und den offiziellen Weg (siehe oben) nutzen.

### Fehler 2: Docker Daemon läuft nicht

Nach der Installation lief der Docker-Dienst nicht automatisch an.
**Lösung:** Manuelles Starten und Aktivieren des Autostarts:

```bash
sudo systemctl start docker
sudo systemctl enable docker
```

## UFW schützt deine Docker-Ports nicht

Hier stand früher, UFW blockiere Docker-Ports und eine `ufw allow`-Regel löse das. Das war falsch. Es ist genau umgekehrt: Ein mit `-p` veröffentlichter Port ist von außen erreichbar, auch wenn UFW ihn sperrt.

Docker legt für veröffentlichte Ports eigene Firewall-Regeln an, standardmäßig über iptables. Die Pakete werden in der `nat`-Tabelle zum Container umgeleitet, bevor sie die Ketten `INPUT` und `OUTPUT` erreichen, in denen UFW arbeitet. Die Docker-Doku nennt beide deshalb [nicht miteinander vereinbar](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw). `docker run -p 8080:80 nginx` macht Port 8080 also auf allen Adressen des Servers auf, egal was `ufw status` anzeigt.

### Abhilfe 1: Nur an localhost binden

Was nur auf dem Server selbst erreichbar sein muss, bekommt `127.0.0.1` vor den Port:

```bash
docker run -d -p 127.0.0.1:8080:80 nginx
```

In Compose sieht das so aus:

```yaml
ports:
  - '127.0.0.1:8080:80'
```

Dann kommt nur noch der Docker-Host an den Port. Vor Version 28.0.0 konnten Rechner im selben Netzwerksegment so gebundene Ports trotzdem erreichen, darauf weist die [Doku zu veröffentlichten Ports](https://docs.docker.com/engine/network/port-publishing/) hin. Halte Docker also aktuell.

### Abhilfe 2: Reverse Proxy davor

Webdienste gehören hinter einen Reverse Proxy. Nach außen sind dann nur 80 und 443 offen, die Container dahinter veröffentlichen gar keinen Port oder nur einen auf `127.0.0.1`. Wie das geht, steht in den Artikeln zu [Nginx](/blog/nginx-reverse-proxy-einrichten-ssl/) und [Traefik](/blog/traefik-v3-docker-reverse-proxy/).

Container im selben selbst angelegten Docker-Netz erreichen sich ohne `-p`. Eine Datenbank braucht deshalb fast nie einen veröffentlichten Port.

### Abhilfe 3: Regeln in der Kette DOCKER-USER

Soll ein Port offen sein, aber nur für bestimmte Absender, gehört die Regel in die Kette `DOCKER-USER`. Die wertet Docker vor seinen eigenen Regeln aus. Dieses Beispiel aus der [Docker-Doku zu iptables](https://docs.docker.com/engine/network/firewall-iptables/#restrict-external-connections-to-containers) lässt nur das Netz `192.0.2.0/24` durch:

```bash
sudo iptables -I DOCKER-USER -i ext_if ! -s 192.0.2.0/24 -j DROP
sudo iptables -I DOCKER-USER -m state --state RELATED,ESTABLISHED -j ACCEPT
```

`ext_if` ersetzt du durch deine externe Schnittstelle, das Netz durch dein eigenes. Die zweite Regel lässt Antworten auf Verbindungen durch, die schon erlaubt sind. Ohne sie bekommen Container keine Antworten mehr aus dem Internet. Weil `-I` oben einfügt, landet sie vor der `DROP`-Regel, und da muss sie hin.

Drei Fallen dabei:

- In `DOCKER-USER` ist die Zieladresse schon umgeschrieben. Eine Regel auf den Port sieht den Port im Container, nicht den auf dem Server. Für den ursprünglichen Port brauchst du laut Doku `conntrack`.
- `iptables` gilt nur für IPv4. Hat dein Server eine IPv6-Adresse, brauchst du die Regeln dort auch, mit `ip6tables`.
- So gesetzte Regeln sind nach einem Neustart weg, wenn du sie nicht dauerhaft speicherst.

Die Kette gibt es nur beim iptables-Backend, das ist der Standard. Mit nftables [fehlt `DOCKER-USER`](https://docs.docker.com/engine/network/firewall-nftables/).

Prüf am Ende von einem anderen Rechner aus, was offen ist. Auf dem Server selbst siehst du das nicht zuverlässig.

### Container ohne Internet sind ein anderes Problem

Veröffentlichte Ports regeln den Weg von außen in den Container. Der Weg vom Container ins Internet läuft getrennt davon: Docker maskiert ausgehende Verbindungen mit der Adresse des Servers. Dafür brauchst du weder `-p` noch eine UFW-Freigabe.

Kommt ein Container nicht ins Netz, prüf zuerst, ob er eine IP-Adresse erreicht und nur keine Namen auflöst. Dann liegt es am DNS. Geht beides nicht, schau nach, ob jemand in der `daemon.json` `"iptables": false` gesetzt hat. Den Schalter findet man oft als Tipp gegen das UFW-Problem. Die Doku [rät davon ab](https://docs.docker.com/engine/network/packet-filtering-firewalls/#prevent-docker-from-manipulating-firewall-rules), weil er sehr wahrscheinlich das Container-Netz kaputt macht.

Falls du aus der alten Fassung `sudo ufw allow from 172.17.0.0/16 to any` übernommen hast: Die Regel erlaubt Containern im Standardnetz den Zugriff auf Dienste des Servers. Brauchst du das nicht, nimm sie wieder raus:

```bash
sudo ufw delete allow from 172.17.0.0/16 to any
```

## Nächste Schritte

Jetzt wo Docker läuft, kannst du loslegen:

1.  **Starte deinen ersten Webserver:**
    `docker run -d -p 127.0.0.1:8080:80 nginx`, dann `curl http://127.0.0.1:8080` auf demselben Rechner.
2.  **Lerne Docker Compose:**
    Damit kannst du ganze Umgebungen (z.B. Webserver + Datenbank) in einer Datei definieren.
3.  **Baue dein eigenes Image:**
    Schreibe ein `Dockerfile` und lade dein eigenes Image auf Docker Hub hoch.

**Tipp:** Sitzen die Linux-Grundlagen noch nicht, übe sie vorher im [Linux-Krimi](/projekte/terminal-missionen/), einem echten Alpine Linux im Browser. Docker kommt darin nicht vor.

## Fazit

Die Docker-Installation auf Ubuntu ist eigentlich straightforward, wenn man weiß, wie es geht und die Fallstricke (wie Snap) vermeidet. Die 15 Minuten Investition lohnen sich definitiv, denn Container sind aus der modernen IT nicht mehr wegzudenken.

Bei Fragen schreib mir gerne: [schneider@alex-schneider.dev](mailto:schneider@alex-schneider.dev)
