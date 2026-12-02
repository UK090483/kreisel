# Migration: Profilbilder mit falschem `_type`

Status: offen, noch nicht ausgeführt (Stand 2026-12-02)

## Problem

Die alte Upload-Route `app/api/profileImage/route.tsx` hat Profilbilder mit
`_type: "reference"` statt `_type: "image"` gespeichert. Seit Commit `7597770`
schreibt die Route `"image"`, die Altdaten sind aber noch falsch.

Betroffen: 151 von 153 Mitgliedern mit Bild, sowohl in `production` als auch in
`development` (gezählt am 2026-12-02).

```jsonc
// falsch
"image": { "_type": "reference", "asset": { "_ref": "image-…", "_type": "reference" } }

// richtig (Schema: Feld `image`, type "image" in lib/Profile/Fields.tsx)
"image": { "_type": "image", "asset": { "_ref": "image-…", "_type": "reference" } }
```

## Auswirkung

- Website: keine. `imageQuery` (`PageBuilder/baseQueries.ts`) liest nur `asset->`,
  und der Verweis ist korrekt.
- Studio: Das Bildfeld erwartet `image`. Für diese Profile meldet das Studio
  vermutlich einen ungültigen Wert und bietet „Reset value“ an. Ein Klick darauf
  würde das Bild aus dem Profil entfernen. Zuschneiden und Hotspot funktionieren
  dort vermutlich nicht sauber. Nicht im Studio geprüft.

## Korrektur

Bei allen betroffenen Mitgliedern nur `image._type` von `"reference"` auf
`"image"` setzen. `asset._ref` und alle anderen Felder bleiben unverändert.
Drafts (`drafts.member.*`) mit falschem Typ ebenfalls patchen.

Betroffene Dokumente finden:

```groq
*[_type == "member" && image._type == "reference"]._id
```

## Ablauf

1. Skript schreiben, das nur `image._type` patcht (kein Ersetzen ganzer
   Dokumente), mit Dry-Run, der die Anzahl ausgibt.
2. In `development` ausführen. Danach im Studio einige Profile öffnen und prüfen,
   dass das Bildfeld ohne Fehlermeldung angezeigt wird und die Website die
   Bilder weiter zeigt.
3. Frisches Backup von `production` ziehen: Workflow `Backup Routine` oder
   `npx sanity dataset export production <datei>.tar.gz` in `studio/`.
4. Erst dann in `production` ausführen und mit der GROQ-Abfrage oben prüfen,
   dass 0 Treffer übrig sind.

Hinweis: Jeder Patch auf ein veröffentlichtes Mitglied löst den Sanity-Webhook
(`/api/sanityUpdate`) aus. Eine Änderung nur an `image` erzeugt laut
`lib/onSanityUpdate/Events.ts` kein Event und verschickt keine Mails. Vor dem Lauf in
`production` sollte das trotzdem noch einmal geprüft werden.
