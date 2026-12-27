# Mobilitätskosten — Bahn & Carsharing statt eigenem Auto

Eine kleine iPhone-Web-App, die mitrechnet, was dich dein Leben ohne Auto kostet — und was
ein eigenes Auto im selben Zeitraum gekostet hätte.

Läuft komplett im Browser, offline, ohne Konto und ohne Server. Als Home-Bildschirm-App liegen die Daten nur auf
deinem Gerät (über „Sicherung herunterladen/kopieren" kannst du sie sichern und umziehen).

Läuft die Seite auf claude.ai, speichert sie stattdessen im privaten Online-Speicher deines
claude.ai-Kontos — dort bleibt der Browserspeicher nicht erhalten.

## Aufs iPhone

Liegt im selben Repository wie Rena und wird mit ihr zusammen veröffentlicht:

```
https://lukt28.github.io/SprachKI/kosten/
```

In **Safari** öffnen → **Teilen** → **Zum Home-Bildschirm**.

## So rechnet die App

**Deine Seite**
- Jede erfasste Fahrt (Bahn, Carsharing, Taxi, Leihrad, Sonstiges) mit ihrem Betrag.
- Abos und Monatskarten (z. B. Deutschlandticket) zählen in jedem Monat, in dem sie laufen, voll.

**Die Auto-Seite**
- **Feste Kosten pro Monat**: Wertverlust bzw. Rate, Versicherung, Steuer, Werkstatt & HU,
  Reifen, Parken, Sonstiges. Laufen tageweise ab „Vergleich ab" — der aktuelle Monat also nur anteilig bis heute.
- **Kilometerkosten**: Verbrauch × Sprit- oder Strompreis + Verschleiß (ct/km), für
  - die Kilometer, die du bei Fahrten einträgst („So weit wärst du mit dem Auto gefahren"), und
  - eine monatliche Pauschale für Wege, die du nicht einzeln einträgst.
- Fahrten mit dem Haken **„Wäre auch mit Auto angefallen"** (z. B. eine Fernreise, die du
  ohnehin mit dem Zug machen würdest) zählen auf beiden Seiten — sie verzerren den Vergleich also nicht.

Die Auto-Vorlagen (Kleinwagen, Kompakt, Diesel-Kombi, E-Auto) sind grobe Durchschnittswerte.
Trag deine eigenen Zahlen ein, wenn du sie kennst — z. B. aus dem ADAC-Autokostenrechner.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Oberfläche (Übersicht, Erfassen, Fahrten, Auto) |
| `app.js` | Speichern, Rechnen, Zeichnen |
| `app.css` | Gestaltung |
| `sw.js` | Offline-Betrieb, nur für `/kosten/` |
| `manifest.webmanifest`, `icons/` | Home-Bildschirm-App |
