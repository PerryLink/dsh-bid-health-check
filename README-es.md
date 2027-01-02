# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

Lee un `RequirementsPack` y una oferta `.docx` para localizar respuestas probables, coincidencias débiles, elementos no localizados y cláusulas bloqueadas por el pliego mediante coincidencia léxica determinista.

![Tarjeta de herramienta dsh-bid-health-check](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## Descripción general

`dsh-bid-health-check` es un complemento local y de solo lectura de DeepSeek Harness (DSH) para redactores y revisores de ofertas. Compara un `RequirementsPack` (generado por `dsh-tender-requirements`) con los párrafos extraídos de una oferta `.docx` mediante `dsh-table-ingest`, clasificando cada requisito en `responded`, `weak`, `not-located` o `blockedByPack` y distinguiendo claramente "no localizado" de "no escrito".

## Inicio rápido

### 1. Instalar el complemento

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. Probar con la muestra incluida

Escribe en el chat de DeepSeek Harness:

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

O ejecuta el script de verificación incluido:

```bash
node samples/quickstart/run.mjs --check
```

Lee `samples/quickstart/input/bid-sample.docx` y `samples/quickstart/input/pack.json`, devolviendo los conteos de `responded`, `weak`, `not-located` y `blockedByPack`.

![Ejemplo de inicio rápido de dsh-bid-health-check](docs/assets/quickstart.png)

## Capacidades principales

- **Tres estados léxicos + paso directo de bloqueos**: Agrupa requisitos en `responded`, `weak` y `not-located`, y reenvía cláusulas Queue-C sin resolver del pliego como `blockedByPack` sin penalizar al licitador.
- **Umbrales léxicos protegidos**: Exige una subcadena común más larga (LCS) ≥ 5 caracteres entre título y párrafo (prefiriendo párrafos más largos en empate); recurre a `quote` si es < 4 caracteres (limitado a `weak` con ≥ 6); títulos cortos (≤ 12 sin puntuación) y cláusulas de exclusión (`reject-clause`) se limitan a `weak`.
- **Reporte honesto de `not-located`**: Agrupa por separado los elementos no localizados y aclara que la respuesta puede estar en tablas, anexos, escaneos o redactada con otras palabras.
- **Protección contra paquetes vacíos**: Rechaza listas `items` vacías en lugar de emitir un aprobado falso.

## Cómo funciona

Opera completamente sin conexión y sin llamadas a LLM: extrae párrafos `.docx` con `dsh-table-ingest`, calcula la subcadena común más larga, aplica reglas de tope y devuelve índices de párrafo, extractos de 200 caracteres y longitud de coincidencia.

![Flujo de trabajo de dsh-bid-health-check](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## Comandos, herramientas e interfaz

| Herramienta | Nivel de riesgo | Propósito |
|---|---|---|
| `bid_health_check` | R0 (Solo lectura) | Compara un `RequirementsPack` (`pack`) con una oferta `.docx` (`file`) y devuelve un informe de localización en tres estados |

Consulta [docs/configuration.md](docs/configuration.md) para ver umbrales, estados y claves de configuración.

## Configuración

`timeoutMs` (por defecto `120000` ms) es la única clave configurable en `cordis.patch.yml`. El archivo `rules/bid-health-check.yaml` (`rules: []`) se resuelve internamente. Más detalles en [docs/configuration.md](docs/configuration.md).

## Límites de seguridad, permisos y limitaciones conocidas

- **Sin conexión y solo lectura**: Lee únicamente las rutas `pack` y `file` proporcionadas; no escanea directorios, no escribe en disco ni accede a la red.
- **Punteros, no dictámenes de cumplimiento**: `responded` señala párrafos candidatos y `not-located` no equivale a omisión; la verificación sustantiva corresponde al revisor.
- **Alcance de párrafos de cuerpo**: Lee párrafos del cuerpo `.docx` mediante `dsh-table-ingest` y no inspecciona tablas incrustadas ni imágenes escaneadas en esta versión.
- **Aviso de confidencialidad**: El informe incluye extractos de 200 caracteres de la oferta; custódialo con el mismo nivel de reserva.

## Compatibilidad

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (adaptado al modo PTC por defecto de `0.4.1-alpha.1`) · Node.js `^24.22.3 || >=26.13.1` · Comparador léxico local de solo lectura

## Extensiones y uso avanzado

- Combínalo con `dsh-tender-requirements` para generar el `RequirementsPack` antes de revisar borradores de oferta.
- Aumenta `timeoutMs` (por ejemplo, `180000`) en `cordis.patch.yml` para ofertas muy extensas.

## FAQ

**P: ¿`not-located` significa que falta el requisito en la oferta?**
R: No. Solo indica que ningún párrafo del cuerpo alcanzó el umbral léxico; la respuesta puede estar en una tabla, anexo, escaneo o redactada de otra manera.

**P: ¿Por qué las cláusulas de descalificación (`reject-clause`) se limitan a `weak`?**
R: Porque son condiciones a cumplir y no preguntas que se repitan literalmente, por lo que siempre requieren validación humana.

**P: ¿Se suben los archivos de oferta a servicios externos?**
R: No. Todo el cotejo se ejecuta en local sin tráfico de red.

## Ecosistema e interoperabilidad

- Consume salidas `RequirementsPack` de `dsh-tender-requirements` y utiliza `dsh-table-ingest` para extraer párrafos `.docx`.
- Explora todos los complementos de PerryLink en [docs/family.md](docs/family.md).

## Desarrollo y licencia

```bash
pnpm install
pnpm run check
```

`pnpm run check` ejecuta `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`.

Distribuido bajo licencia [Apache-2.0](LICENSE).
