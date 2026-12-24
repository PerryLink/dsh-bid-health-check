# dsh-bid-health-check

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[中文](README.md) | [English](README-en.md)

Lea un `RequirementsPack` y un archivo `.docx` de oferta para localizar respuestas probables, coincidencias débiles, elementos no localizados y cláusulas bloqueadas por el paquete mediante coincidencia léxica determinista.

![dsh-bid-health-check tool card](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## Descripción general

`dsh-bid-health-check` es un complemento local de solo lectura de DeepSeek Harness (DSH) para autores y revisores de licitaciones. Compara un `RequirementsPack` (generado por `dsh-tender-requirements`) con los párrafos extraídos de un `.docx` de oferta mediante `dsh-table-ingest`, clasificando cada requisito en `responded`, `weak`, `not-located` o `blockedByPack` y distinguiendo explícitamente «no localizado» de «faltante».

## Inicio rápido

### 1. Instalar el complemento

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. Ejecutar con el ejemplo incluido

Pregunte en el chat de DeepSeek Harness:

> Execute bid response localization on the bundled sample and report how many requirements were located, weak, or not located.

O ejecute el script de verificación incluido:

```bash
node samples/quickstart/run.mjs --check
```

El complemento lee `samples/quickstart/input/bid-sample.docx` y `samples/quickstart/input/pack.json`, e informa los recuentos para `responded`, `weak`, `not-located` y `blockedByPack`.

![dsh-bid-health-check quickstart example](docs/assets/quickstart.png)

## Capacidades principales

- **Tres estados léxicos + paso directo de bloqueos de paquete**: Agrupa los requisitos en `responded`, `weak` y `not-located`, mientras reenvía cláusulas Queue-C no resueltas como `blockedByPack` sin penalizar al licitador.
- **Umbrales léxicos protegidos**: Requiere una subcadena común más larga de ≥ 5 caracteres entre el título y el párrafo de la oferta (prefiriendo párrafos más largos en caso de empate); recurre a `quote` del requisito (< 4 caracteres, limitado a `weak` con ≥ 6 caracteres) y limita a `weak` los encabezados cortos (≤ 12 caracteres sin puntuación) y los elementos `reject-clause`.
- **Informe honesto de «no localizado»**: Separa los elementos `not-located` y aclara que las respuestas pueden encontrarse en tablas, anexos, escaneos o con otra redacción.
- **Protección contra paquetes vacíos**: Rechaza de inmediato listas `items` vacías en lugar de informar un falso aprobado.

## Cómo funciona

Ejecutándose completamente sin conexión y sin llamadas a red ni LLM, el complemento lee los párrafos `.docx` mediante `dsh-table-ingest`, puntúa cada requisito por la subcadena común más larga, aplica reglas de límite y devuelve índices de párrafo, extractos de 200 caracteres y longitudes de solapamiento.

![dsh-bid-health-check workflow](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## Comandos, herramientas e interfaz

| Herramienta | Nivel de riesgo | Propósito |
|---|---|---|
| `bid_health_check` | R0 (Solo lectura) | Compara un `RequirementsPack` (`pack`) con un `.docx` de oferta (`file`) y devuelve un informe de localización de tres estados |

Consulte [docs/configuration.md](docs/configuration.md) para los umbrales de coincidencia, definiciones de estado y claves de configuración.

## Configuración

`timeoutMs` (valor predeterminado `120000` ms) es la única clave de configuración en tiempo de ejecución en `cordis.patch.yml`. El archivo incluido `rules/bid-health-check.yaml` (`rules: []`) se resuelve internamente. Los detalles completos están en [docs/configuration.md](docs/configuration.md).

## Límites de seguridad, permisos y limitaciones conocidas

- **Solo lectura y sin conexión**: Solo lee las rutas `pack` y `file` indicadas por el invocador; no escanea directorios, no escribe en disco ni realiza llamadas de red o de modelo.
- **Indicadores, no dictámenes de cumplimiento**: `responded` señala párrafos candidatos y `not-located` no significa que falte el texto; los revisores humanos siguen siendo responsables de la verificación sustantiva.
- **Alcance limitado a párrafos**: Lee párrafos del cuerpo `.docx` mediante `dsh-table-ingest` y no inspecciona tablas incrustadas ni imágenes escaneadas en esta versión.
- **Aviso de confidencialidad**: Los informes incluyen extractos de 200 caracteres de los párrafos coincidentes; trátelos con el mismo nivel de confidencialidad que el documento de oferta.

## Compatibilidad

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-alpha.1 <0.5.0-0` · Node.js `>=24.9.0 <25` · Comparador léxico de solo lectura sin conexión
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **5,422** (2026-10-23 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-10-23:2026-12-21/dsh-bid-health-check); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

## Extensiones y uso avanzado

- Combine directamente con [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) para generar archivos `RequirementsPack` antes de analizar borradores de ofertas.
- Aumente `timeoutMs` (por ejemplo, `180000`) en `cordis.patch.yml` para documentos de oferta muy extensos de cientos de páginas.

## Preguntas frecuentes

**P: ¿`not-located` significa que falta un requisito en la oferta?**
R: No. Solo significa que ningún párrafo del cuerpo cumplió el umbral léxico; la respuesta puede estar en una tabla, anexo, escaneo o redactada de otra forma.

**P: ¿Por qué las cláusulas de descalificación (`reject-clause`) se limitan a `weak`?**
R: Son condiciones que deben cumplirse en lugar de frases para repetir literalmente, por lo que siempre se limitan a `weak` para revisión humana.

**P: ¿Se suben los archivos de oferta a servidores externos?**
R: No. Toda la comparación se ejecuta localmente sin actividad de red.

## Ecosistema e interoperabilidad

- Consume salidas `RequirementsPack` de [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) y utiliza [dsh-table-ingest](https://github.com/PerryLink/dsh-table-ingest) para extraer párrafos `.docx`.
- Explore los 99 complementos DSH de PerryLink en [docs/family.md](docs/family.md).

## Desarrollo y licencia

```bash
pnpm install
pnpm run check
```

`pnpm run check` ejecuta `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`.

Bajo licencia [Apache-2.0](LICENSE).

<!-- automd:footer -->
