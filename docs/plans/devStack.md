# Plan: Development-Stack

Status: offen (Stand 2026-12-02). Vercel bleibt auf dem Hobby-Plan.

## Ziel

- Ein festes Dev-Frontend auf Vercel, das gegen das Sanity-Dataset
  `development` läuft.
- Alle Vercel-Previews laufen ebenfalls gegen `development`, nie gegen
  `production`.
- Die Playwright-E2E-Tests und die Webhook-Checks laufen automatisch gegen
  diese Umgebung.
- Aus der Dev-Umgebung geht keine Mail an echte Mitglieder.

## Ausgangslage

- `development` ist eine Kopie von `production` (Import aus `studio/prod.tar.gz`)
  und enthält echte Namen, E-Mail-Adressen und Telefonnummern.
- Welches Dataset die Vercel-Previews heute nutzen, ist nicht geprüft.
  Wahrscheinlich `production`: dann schreibt jedes Speichern eines Profils in
  einer Preview in die echten Daten. **Zuerst im Vercel-Dashboard prüfen.**
- `.github/workflows/e2e.yml` startet bei `deployment_status` Cypress gegen die
  Preview-URL. Seit `b09acef` ist dort nur noch `cypress/e2e/pages.cy.ts`
  übrig.
- `playwright.config.ts` kann über `PLAYWRIGHT_BASE_URL` schon gegen eine
  laufende URL testen, ohne eigenen `next dev`.
- Alle Mails laufen über `sendMail` in `lib/Email/sendMail.ts` (MailerSend).
  Aufrufer: `pages/api/auth/sendMagicLink.ts`, `pages/api/auth/signup.ts`,
  und die Webhook-Verarbeitung in `pages/api/sanityUpdate.ts` /
  `lib/onSanityUpdate`.

## Vercel Hobby: was geht

Geprüft in der Vercel-Doku am 2026-12-02:

- Eigene Environment Variables für den Scope „Preview“: ja.
- Feste Domain für einen Git-Branch: ja (bis 50 Domains pro Projekt).
- Protection Bypass for Automation (`VERCEL_AUTOMATION_BYPASS_SECRET`): auf
  allen Plänen.
- Einschränkung: nur ein Build gleichzeitig. Previews und Production warten
  aufeinander.

Offen und nicht technisch: Hobby ist nur für nicht-kommerzielle Nutzung
erlaubt. Laut Fair-Use-Regeln zählt auch ein bezahlter Entwickler als
kommerziell. Bitte prüfen, ob das für KREISEL zutrifft
(https://vercel.com/docs/limits/fair-use-guidelines).

## Branch-Workflow

Entschieden am 2026-12-06: `develop` ist die Zwischenstufe vor Production.

1. Feature-Branch, PR nach `develop`.
2. Auf der Dev-Domain testen.
3. PR von `develop` nach `main` (Production).

Jeder Feature-Branch bekommt zusätzlich eine eigene Preview mit den
Preview-Variablen.

## Schritte

### 1. Mail-Umleitung (Code)

Status: umgesetzt am 2026-12-05 (`lib/Email/sendMail.ts`, Test
`lib/Email/sendMail.test.ts`). Noch offen: Die Links in den Mails zeigen
fest auf `https://kreisel.vercel.app` (`baseUrl` in `lib/Email/template.ts`),
auch aus der Dev-Umgebung.

Neue Env-Variable `EMAIL_REDIRECT_TO`. Ist sie gesetzt, schickt `sendMail`
jede Mail an diese Adresse statt an die echten Empfänger. Die ursprünglichen
Empfänger stehen im Betreff, zum Beispiel `[an: …] Betreff`, damit Tests sie
prüfen können.

- Eine Stelle (`sendMail`), deckt alle Aufrufer ab.
- Jest-Test: mit gesetzter Variable geht nichts an die echte Adresse.
- In Vercel für Preview und Dev-Branch setzen, in Production nie.
- Sicherheitsnetz: Läuft die App gegen `development` und
  `EMAIL_REDIRECT_TO` fehlt, verschickt `sendMail` nichts und loggt eine
  Warnung.

### 2. Dev-Dataset pseudonymisieren (Skript)

Status: am 2026-12-06 zurückgestellt, wird vorerst nicht umgesetzt. Folgen:
`development` enthält weiter echte Personendaten, und umgeleitete Mails mit
Namen landen bei testmail.app.

Skript, das im Dataset `development` personenbezogene Felder von `member`
ersetzt: E-Mail (`email.current`), Vor- und Nachname, Telefon, Mobil,
Straße, Website. Die PLZ und der Ort bleiben, damit Suche und Sortierung
realistisch bleiben.

- Verweigert jedes andere Dataset als `development`.
- Mit Dry-Run, der die Anzahl der Dokumente ausgibt.
- Profilbilder sind auch personenbezogen. Entweder entfernen oder durch ein
  Platzhalterbild ersetzen; vorher entscheiden.
- Danach den Import aus `studio/prod.tar.gz` nicht wiederholen, ohne das
  Skript erneut laufen zu lassen.
- Das Dataset ist `public`. Nach der Pseudonymisierung ist das unkritisch,
  vorher sind echte Daten öffentlich lesbar (wie bei `production`).

### 3. Vercel einrichten (Dashboard, manuell)

Environment Variables für „Preview“:

- `SANITY_PROJECT_DATASET=development`
- eigenes `AUTH_SECRET` und `IRONSESSION_PASSWORD`
- eigenes `SANITY_WEBHOOK_SECRET`
- `EMAIL_REDIRECT_TO=<namespace>.<tag>@inbox.testmail.app` (siehe
  „Testpostfach“)
- `SANITY_PREVIEW_SECRET` (eigener Wert, passend zum Dev-Workspace im Studio)

Branch `develop` anlegen und ihm unter Domains eine feste Domain geben, zum
Beispiel `dev.<domain>`. Das ist das Dev-Frontend.

Protection Bypass for Automation aktivieren und das Secret als GitHub Secret
`VERCEL_AUTOMATION_BYPASS_SECRET` hinterlegen.

### 4. Studio-Workspaces (Code)

`studio/sanity.config.tsx` liefert zwei Workspaces, `production` und
`development`, mit gleichem Schema. Ein `npm run deploy` reicht.

- Die Preview-URL im Dev-Workspace zeigt auf die Dev-Domain.
- Der Dev-Workspace bekommt einen deutlich anderen Namen oder eine andere
  Farbe, damit niemand versehentlich in `production` arbeitet.

### 5. Zweiter Sanity-Webhook (manage.sanity.io, manuell)

Kopie des bestehenden Webhooks mit diesen Unterschieden:

- Dataset: `development`
- URL: `https://dev.<domain>/api/sanityUpdate`
- Secret: das `SANITY_WEBHOOK_SECRET` aus Schritt 3

Preview-URLs wechseln, deshalb geht der Webhook nur an die feste Dev-Domain.

### 6. Playwright in CI (Code)

Status: Code umgesetzt am 2026-12-19. `cypress/e2e/pages.cy.ts` ist durch
`playwright/pages.spec.ts` ersetzt (alle veröffentlichten Seiten, Mitglieder-
seiten anonym und eingeloggt, 404), `.github/workflows/e2e.yml` läuft mit
Playwright nur bei Preview-Deployments. Abweichung vom Plan: statt eindeutiger
Testmitglieder pro Lauf serialisiert eine `concurrency`-Gruppe die Läufe.
Die vier GitHub Secrets sind angelegt; der erste CI-Lauf gegen eine echte
Preview war grün. Der Workflow nutzt das Playwright-Container-Image, damit
Chromium nicht bei jedem Lauf installiert wird. Danach wurden auch die
Cypress-Komponententests nach Jest portiert (Profil-Speichern zusätzlich als
Playwright-Test) und Cypress komplett entfernt.

`.github/workflows/e2e.yml` von Cypress auf Playwright umstellen.

- Läuft bei `deployment_status == success` für Preview-Deployments, nicht für
  Production.
- `PLAYWRIGHT_BASE_URL` = Preview-URL; Header `x-vercel-protection-bypass`
  über `extraHTTPHeaders` in `playwright.config.ts`.
- GitHub Secrets: `SANITY_PROJECT_ID`, `SANITY_API_TOKEN` (nur Rechte auf
  `development`, wenn möglich), `AUTH_SECRET` (gleicher Wert wie in der
  Vercel-Preview, sonst passen die Test-Cookies nicht).
- `SANITY_PROJECT_DATASET=development` fest im Workflow; `playwright/env.ts`
  verweigert `production` weiterhin.
- Testmitglied pro Lauf eindeutig benennen (zum Beispiel mit
  `GITHUB_RUN_ID`), damit parallele Läufe sich nicht stören. Aufräumen im
  `afterAll`, zusätzlich alte Testmitglieder älter als ein Tag löschen.
- `cypress/e2e/pages.cy.ts` nach Playwright portieren, dann Cypress-E2E
  entfernen.

### 7. Webhook-Checks (Code)

Zwei Stufen:

1. **Bei jeder Preview:** Playwright schickt signierte Payloads (mit
   `@sanity/webhook`) direkt an `/api/sanityUpdate`, zum Beispiel
   „Mitglied angelegt“ und „Profil freigegeben“. Geprüft wird die Antwort
   und, sofern das Testpostfach eine API hat, die umgeleitete Mail.
2. **Nur auf der Dev-Domain:** Playwright ändert ein Testdokument in
   `development` und wartet, bis die Mail aus dem echten Webhook-Aufruf im
   Testpostfach ankommt. Langsamer, deshalb nur nach Deploy von `develop`.

Das Testpostfach ist testmail.app (siehe „Testpostfach“). Im Free-Tier
reicht das Kontingent nicht für Mail-Prüfungen bei jeder Preview. Deshalb
prüft Stufe 1 nur die Antwort von `/api/sanityUpdate` und nicht die Mail.
Die Mail-Prüfung läuft nur in Stufe 2.

## Testpostfach

Entschieden am 2026-12-05: testmail.app.

- Adressen der Form `<namespace>.<tag>@inbox.testmail.app`. Der Tag wird
  pro Lauf gesetzt, zum Beispiel mit `GITHUB_RUN_ID`, damit sich parallele
  Läufe nicht stören.
- Die API kann auf eine neue Mail warten (Parameter `livequery`). Playwright
  fragt damit die umgeleitete Mail ab.
- Free-Tier: 100 Mails pro Monat. Ein E2E-Lauf erzeugt mehrere Mails
  (Magic Link, Signup, Webhook-Events). Darum laufen Mail-Prüfungen nur nach
  Deploy von `develop`, nicht bei jeder Preview.
- Ausnahme: `EMAIL_REDIRECT_TO` in den Previews zeigt trotzdem auf
  testmail.app, damit keine Mail verloren geht. Bei Bedarf einen eigenen Tag
  wie `preview` nutzen.
- Das API-Token kommt als GitHub Secret `TESTMAIL_API_KEY` dazu,
  der Namespace als `TESTMAIL_NAMESPACE`.
- Status 2026-12-19: Account und Namespace angelegt. `EMAIL_REDIRECT_TO`
  ist in Vercel (nur Preview, Tag `preview`) und in `.env.development.local`
  (Tag `dev`) gesetzt, beide GitHub Secrets sind hinterlegt.
  `playwright/mail.spec.ts` prüft den Magic Link über die GraphQL-API
  (Key im Header `Authorization: Bearer`). Der Workflow gibt den Key nur bei
  Deploys von `develop` weiter, sonst wird der Test übersprungen.
- Datenschutz: Erst nach Schritt 2 (Pseudonymisierung) Mails an
  testmail.app umleiten. Vorher Serverstandort und AV-Vertrag prüfen.

## Reihenfolge

1 und 2 zuerst, weil sie verhindern, dass echte Personen Mails bekommen oder
echte Daten in Tests landen. Dann 3, 4, 5 (Einrichtung), dann 6 und 7 (CI).

## Offene Entscheidungen

- Name der Dev-Domain.
- Hobby-Plan und kommerzielle Nutzung (siehe oben).
