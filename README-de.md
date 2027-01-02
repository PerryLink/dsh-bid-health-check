# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

Gleicht ein `RequirementsPack` mit einer Angebotsdatei `.docx` per deterministischem Longest-Common-Substring-Abgleich ab und ordnet jede Anforderung in `responded`, `weak`, `not-located` oder `blockedByPack` ein.

![dsh-bid-health-check Werkzeugkarte](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## Überblick

`dsh-bid-health-check` ist ein lokales, schreibgeschütztes DeepSeek-Harness-(DSH)-Plugin für Angebotsautoren und Prüfer. Es vergleicht ein von `dsh-tender-requirements` erzeugtes `RequirementsPack` mit den über `dsh-table-ingest` extrahierten Fließtextabsätzen einer `.docx`-Angebotsdatei und trennt sauber zwischen „nicht lokalisiert“ und „nicht geschrieben“.

## Schnellstart

### 1. Plugin installieren

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. Mit dem mitgelieferten Beispiel testen

Geben Sie im DeepSeek-Harness-Chat ein:

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

Oder führen Sie das Prüfskript aus:

```bash
node samples/quickstart/run.mjs --check
```

Liest `samples/quickstart/input/bid-sample.docx` sowie `samples/quickstart/input/pack.json` und gibt die Anzahlen für `responded`, `weak`, `not-located` und `blockedByPack` aus.

![dsh-bid-health-check Schnellstart-Beispiel](docs/assets/quickstart.png)

## Kernfunktionen

- **Drei lexikalische Zustände + Blockierungs-Weiterleitung**: Gruppiert Anforderungen in `responded`, `weak` und `not-located` und reicht ungelöste Queue-C-Ausschreibungsklauseln ohne Nachteil für den Bieter als `blockedByPack` durch.
- **Geschützte lexikalische Schwellenwerte**: Erfordert mindestens 5 Zeichen LCS zwischen Titel und Absatz (bei Gleichstand gewinnt der längere Absatz); Rückfall auf `quote` bei < 4 Zeichen (bei ≥ 6 auf `weak` gedeckelt); kurze Überschriften (≤ 12 Zeichen ohne Satzzeichen) und Ausschlussklauseln (`reject-clause`) werden ebenfalls auf `weak` gedeckelt.
- **Ehrliche `not-located`-Ausgabe**: Gruppiert nicht lokalisierte Einträge separat und weist darauf hin, dass Antworten in Tabellen, Anhängen, Scans oder anderer Formulierung stehen können.
- **Leeres-Pack-Schutz**: Lehnt leere `items`-Listen direkt ab, statt fälschlich grünes Licht zu geben.

## Funktionsweise

Läuft vollständig offline ohne Netzwerk- oder LLM-Aufrufe: extrahiert `.docx`-Absätze per `dsh-table-ingest`, berechnet die LCS, wendet Deckelungsregeln an und liefert Absatzindizes, 200-Zeichen-Auszüge und Überlappungslängen.

![dsh-bid-health-check Arbeitsablauf](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## Befehle, Werkzeuge und Oberfläche

| Werkzeug | Risikostufe | Zweck |
|---|---|---|
| `bid_health_check` | R0 (Nur Lesen) | Vergleicht `RequirementsPack` (`pack`) mit einer `.docx`-Angebotsdatei (`file`) und liefert einen Drei-Zustands-Lokalisierungsbericht |

Schwellenwerte, Zustandsdefinitionen und Konfigurationsschlüssel siehe [docs/configuration.md](docs/configuration.md).

## Konfiguration

`timeoutMs` (Standard `120000` ms) ist der einzige Laufzeit-Konfigurationsschlüssel in `cordis.patch.yml`. Die mitgelieferte `rules/bid-health-check.yaml` (`rules: []`) wird intern aufgelöst. Details in [docs/configuration.md](docs/configuration.md).

## Sicherheitsgrenzen, Berechtigungen und bekannte Einschränkungen

- **Offline und schreibgeschützt**: Liest ausschließlich die angegebenen Pfade `pack` und `file`; kein Verzeichnis-Scan, kein Schreiben auf Datenträger, kein Netzwerkzugriff.
- **Hinweise, keine Compliance-Urteile**: `responded` verweist auf Kandidatenabsätze und `not-located` bedeutet nicht „fehlend“; die inhaltliche Prüfung bleibt beim Menschen.
- **Nur Fließtextabsätze**: Liest `.docx`-Textabsätze via `dsh-table-ingest` und untersucht in dieser Version keine eingebetteten Tabellen oder gescannten Bildseiten.
- **Vertraulichkeitshinweis**: Berichte enthalten 200-Zeichen-Auszüge aus dem Angebot und müssen entsprechend vertraulich behandelt werden.

## Kompatibilität

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (angepasst für `0.4.1-alpha.1` PTC-Standardmodus) · Node.js `^24.22.3 || >=26.13.1` · Lokaler schreibgeschützter Lexikal-Matcher

## Erweiterungen und fortgeschrittene Nutzung

- Kombinieren Sie das Plugin mit `dsh-tender-requirements`, um vor der Angebotsprüfung ein `RequirementsPack` zu erzeugen.
- Erhöhen Sie `timeoutMs` (z. B. `180000`) in `cordis.patch.yml` für sehr umfangreiche Angebote.

## FAQ

**F: Bedeutet `not-located`, dass eine Anforderung im Angebot fehlt?**
A: Nein. Es wurde lediglich kein Fließtextabsatz oberhalb der lexikalischen Schwelle gefunden; die Antwort kann in einer Tabelle, Anlage, einem Scan oder anders formuliert stehen.

**F: Warum werden Ausschlussklauseln (`reject-clause`) bei `weak` gedeckelt?**
A: Ausschlussklauseln sind einzuhaltende Bedingungen und keine wörtlich zu wiederholenden Fragen—daher ist stets eine menschliche Prüfung erforderlich.

**F: Werden Angebotsdateien extern hochgeladen?**
A: Nein. Der gesamte Abgleich erfolgt lokal ohne Netzwerkverkehr.

## Ökosystem und Interoperabilität

- Verarbeitet `RequirementsPack`-Ausgaben von `dsh-tender-requirements` und nutzt `dsh-table-ingest` zur `.docx`-Absatzextraktion.
- Alle PerryLink-Plugins finden Sie in [docs/family.md](docs/family.md).

## Entwicklung und Lizenz

```bash
pnpm install
pnpm run check
```

`pnpm run check` führt `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile` aus.

Lizenziert unter [Apache-2.0](LICENSE).
