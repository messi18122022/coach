# Coach – Trainingstimer U9 Lamine Yamal

Persönliche Web-App (PWA) fürs Fussballtraining auf dem Handy.

- **Übungen**: Diagonalspiel in 5 Varianten (3+2 / 4+2, mit 0–2 Jokern), Verlagerungsspiel mit 3 Teams
  (2/2/2 und 3/3/3, mit/ohne Joker), Positionsspiel (3v3 / 4v4 mit 1–2 Jokern), Tab mit Filter „Spieler heute“
- **Heute**: Übungen mit einem Tipp für heute markieren, eigener Tab „Heute“ mit der Liste
- **Übungsblatt** mit Feldskizze (in den Leibchenfarben), Ablauf und Punkteregeln
- **Zwei Gruppen**: Standard Orange und Grün, per Tippen auf Pink umstellbar
- **Timer** pro Runde (Dauer auf dem Übungsblatt mit − / + einstellbar), Ton- und Vibrationssignal am Ende,
  3‑2‑1-Countdown; die nächste Runde startest du selbst
- **Punktezähler**: Kachel antippen = +1, −1 und Undo; Punkte laufen über alle Runden weiter
- Läuft **offline**, Bildschirm bleibt während der Runde an

App: https://messi18122022.github.io/coach/ (in Chrome öffnen → ⋮ → App installieren)

## Neue Übung hinzufügen

In `app/exercises.js` ein Objekt zu `EXERCISES` hinzufügen. Für die Feldskizze eine Funktion in
`DIAGRAMS` (`app/app.js`) ergänzen. Danach in `app/sw.js` die `VERSION` erhöhen und dieselbe Nummer in `app/index.html` bei `?v=…` eintragen
(sonst kann das Handy alte und neue Dateien mischen).

## Lokal ausprobieren

```bash
cd app && python3 -m http.server 8000
```

## Layout-Prüfung

Vor jeder Veröffentlichung prüft `tests/layout.js` alle Seiten und Übungen auf 320–412 px Breite:
nichts darf über den Rand ragen, keine Wörter dürfen umbrechen. Schlägt die Prüfung fehl, wird nicht veröffentlicht.

```bash
node tests/layout.js
```
