# xirr-ttwror

Money- und zeitgewichtete Portfoliorendite als Bibliothek. Keine Abhängigkeiten, TypeScript-Typen inklusive.

[English version](./README.en.md)

```bash
npm install xirr-ttwror
```

## Warum es das gibt

XIRR und TTWROR beantworten unterschiedliche Fragen, und in selbstgebauten Rechnern werden sie fast immer verwechselt oder falsch berechnet:

- **XIRR und TTWROR sind nicht austauschbar.** XIRR ist geldgewichtet — eine späte große Einzahlung dominiert das Ergebnis. TTWROR ist zeitgewichtet — sie blendet Ein- und Auszahlungen bewusst aus, um die reine Anlageleistung zu messen. Ein Rechner, der nur eine der beiden Zahlen anzeigt und sie „Rendite“ nennt, beantwortet nur die halbe Frage.
- **TTWROR wird additiv statt multiplikativ verkettet.** Zwei Teilperioden mit je +10 % ergeben nicht +20 %, sondern `1,1 × 1,1 − 1 = +21 %`. Wer die Teilrenditen addiert statt verkettet, unterschätzt den Zinseszinseffekt systematisch.
- **Ein- und Auszahlungen werden nicht aus der TTWROR-Formel herausgerechnet.** Eine Einzahlung von 500 in ein Depot, das anschließend um 10 % wächst, sieht bei naiver Rechnung `(1650 − 1000) / 1000 = 65 %` aus — tatsächlich sind es `1650 / (1000 + 500) − 1 = 10 %`. Die Differenz ist die Einzahlung, nicht die Rendite.
- **XIRR ohne Bisektions-Fallback bricht bei ungewöhnlichen Cashflow-Mustern ab.** Newton-Raphson konvergiert nicht immer; ohne Fallback wirft die Funktion dann einen Fehler oder gibt `NaN` zurück, statt trotzdem ein Ergebnis zu liefern.

Diese Bibliothek trennt beide Kennzahlen sauber und macht die Verkettung/Bereinigung richtig.

## Verwendung

### XIRR (geldgewichtet)

```ts
import { xirr } from "xirr-ttwror";

// Das klassische Beispiel aus Excels XIRR-Dokumentation.
const rendite = xirr([
  { date: new Date("2008-01-01"), amount: -10000 },
  { date: new Date("2008-03-01"), amount: 2750 },
  { date: new Date("2008-10-30"), amount: 4250 },
  { date: new Date("2009-02-15"), amount: 3250 },
  { date: new Date("2009-04-01"), amount: 2750 },
]);

rendite; // 0.3733625335188317 (≈ 37,34 %, wie in Excel)
```

Auszahlungen (Investitionen) sind negativ, Einzahlungen (Rückflüsse) positiv — das übliche Cashflow-Vorzeichen. Bei nicht konvergierendem Newton-Raphson greift automatisch eine Bisektion als Fallback.

### TTWROR (zeitgewichtet)

```ts
import { ttwror } from "xirr-ttwror";

// Start 1000, eine Einzahlung von 500 kommt hinzu, danach wächst das
// kombinierte Depot (1500) um 10 % auf 1650.
const rendite = ttwror([
  { startValue: 1000, endValue: 1650, inflow: 500, outflow: 0 },
]);

rendite; // 0.10000000000000009 (≈ 10 %) — nicht die naiven 65 %
```

```ts
// Zwei Teilperioden mit je +10 % werden multiplikativ verkettet.
const rendite = ttwror([
  { startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 },
  { startValue: 1100, endValue: 1210, inflow: 0, outflow: 0 },
]);

rendite; // 0.2100000000000002 (≈ 21 %), nicht 20 %
```

### Periodenrenditen für Risikokennzahlen

```ts
import { ttwrorPeriodReturns } from "xirr-ttwror";

// Dieselbe cashflow-bereinigte Reihe, die ttwror verkettet — separat
// verfügbar für Volatilität, Sharpe/Sortino, Max Drawdown etc.
ttwrorPeriodReturns([
  { startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 },
  { startValue: 1100, endValue: 1210, inflow: 0, outflow: 0 },
]);
// [0.1, 0.1]
```

### Unbewertbare Perioden (In-Kind-Transfers)

```ts
import { ttwror, ttwrorPeriodReturns } from "xirr-ttwror";

// Ein Krypto-Transfer ohne bekannten Wert lässt den Depotwert einbrechen,
// ohne dass die Größe des Abflusses bekannt ist. `unvalued: true` schließt
// die Periode aus der Kette aus, statt sie fälschlich als Verlust zu werten.
const perioden = [
  { startValue: 700, endValue: 737.89, inflow: 0, outflow: 0 },
  { startValue: 737.89, endValue: 1.43, inflow: 0, outflow: 0, unvalued: true },
  { startValue: 1.43, endValue: 1.5, inflow: 0, outflow: 0 },
];

ttwrorPeriodReturns(perioden).length; // 2 — die unbewertbare Periode fehlt
ttwror(perioden); // > 0, statt eines künstlichen ~-99 %-Einbruchs
```

## Konventionen

| Kennzahl | Konvention |
|---|---|
| XIRR | Auszahlungen negativ, Einzahlungen positiv; Newton-Raphson mit Bisektions-Fallback |
| TTWROR | Portfolio-Performance-ClientIndex-Formel: `(endValue + outflow) / (startValue + inflow) − 1`, multiplikativ verkettet |
| Datumsbasis (XIRR) | Actual/365 |

Die TTWROR-Formel folgt derselben Konvention wie [Portfolio Performance](https://www.portfolio-performance.info/), der verbreiteten Open-Source-Software für Depot-Tracking im deutschsprachigen Raum.

## Grenzen

Bewusst nicht abgebildet: Kosten-/Gebührenbereinigung, Benchmark-Vergleich, Annualisierung über Mehrjahreszeiträume (TWROR selbst ist periodenübergreifend, nicht annualisiert). XIRR wirft bei weniger als zwei Cashflows einen Fehler statt eines stillen Fallback-Werts.

Diese Bibliothek rechnet die beiden Kennzahlen korrekt — sie ersetzt keine vollständige Portfolio-Analyse.

## Mitwirken

Fehler in der Berechnung oder ein Edge Case, den die Tests nicht abdecken, sind die wertvollsten Meldungen — bitte als Issue mit einem minimalen Reproduktionsbeispiel.

## Herkunft

Herausgelöst aus [Planafolio](https://planafolio.com), einem Portfolio-Tracker mit Altersvorsorge-Planung für deutsche Privatanleger. Dieselbe Logik steht dort hinter der [Rendite-Berechnung](https://planafolio.com).

MIT-Lizenz.
