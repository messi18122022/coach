# Coach – Trainingstimer für Fussballtraining

Persönliche Web-App (PWA) fürs Training auf dem Handy:

- **Übungsbibliothek** mit Kategorien, Suche, Beschreibung/Regeln
- **Timer** pro Übung: Runden, Dauer pro Runde, Pausen, Ton- und Vibrationssignal, 3‑2‑1-Countdown; der Bildschirm bleibt an
- **Punktezähler** pro Team (1–6 Teams, eigene Namen und Farben), Punkte pro Runde, Undo
- **Verlauf** mit Ergebnis pro Durchgang, Notizen und Statistik pro Übung
- Läuft **offline**; alle Daten bleiben auf dem Handy (Backup als JSON-Export)

## Aufs Handy bringen

1. Auf GitHub: *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
2. Der Workflow `.github/workflows/pages.yml` veröffentlicht den Ordner `app/` bei jedem Push.
3. Die URL (z. B. `https://<user>.github.io/coach/`) auf dem Handy in **Chrome** öffnen →
   Menü ⋮ → **Zum Startbildschirm hinzufügen / App installieren**.

## Lokal ausprobieren

```bash
cd app && python3 -m http.server 8000
```

## Struktur

```
app/index.html            Grundgerüst
app/app.js                Logik (Bibliothek, Timer, Punkte, Verlauf)
app/styles.css            Design (hell/dunkel automatisch)
app/sw.js                 Offline-Cache (bei Änderungen VERSION erhöhen)
app/manifest.webmanifest  App-Name, Icons
```
