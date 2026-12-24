# dsh-bid-health-check

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[中文](README.md) | [English](README-en.md)

Leia um `RequirementsPack` e um arquivo `.docx` de proposta para localizar respostas prováveis, correspondências fracas, itens não localizados e cláusulas bloqueadas pelo pacote por meio de correspondência lexical determinística.

![dsh-bid-health-check tool card](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## Visão geral

`dsh-bid-health-check` é um plugin local somente leitura do DeepSeek Harness (DSH) para autores e revisores de propostas. Ele compara um `RequirementsPack` (produzido por `dsh-tender-requirements`) com parágrafos extraídos de um `.docx` de proposta via `dsh-table-ingest`, categorizando cada requisito em `responded`, `weak`, `not-located` ou `blockedByPack` e distinguindo explicitamente "não localizado" de "ausente".

## Início rápido

### 1. Instalar o plugin

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. Executar com o exemplo incluído

Pergunte no chat do DeepSeek Harness:

> Execute bid response localization on the bundled sample and report how many requirements were located, weak, or not located.

Ou execute o script de verificação incluído:

```bash
node samples/quickstart/run.mjs --check
```

O plugin lê `samples/quickstart/input/bid-sample.docx` e `samples/quickstart/input/pack.json`, reportando contagens para `responded`, `weak`, `not-located` e `blockedByPack`.

![dsh-bid-health-check quickstart example](docs/assets/quickstart.png)

## Principais recursos

- **Três estados lexicais + repasse de bloqueios do pacote**: Agrupa requisitos em `responded`, `weak` e `not-located`, enquanto encaminha cláusulas Queue-C não resolvidas como `blockedByPack` sem penalizar o licitante.
- **Limiares lexicais protegidos**: Exige uma maior substring comum de ≥ 5 caracteres entre o título e o parágrafo da proposta (preferindo parágrafos mais longos em empates); recorre a `quote` do requisito (< 4 caracteres, limitado a `weak` com ≥ 6 caracteres) e limita a `weak` títulos curtos (≤ 12 caracteres sem pontuação) e itens `reject-clause`.
- **Relatório honesto de "não localizado"**: Separa itens `not-located` e esclarece que as respostas podem estar em tabelas, anexos, digitalizações ou outra redação.
- **Proteção contra pacote vazio**: Rejeita listas `items` vazias em vez de reportar uma aprovação falsa.

## Como funciona

Operando totalmente offline, sem chamadas de rede ou LLM, o plugin lê parágrafos `.docx` via `dsh-table-ingest`, pontua cada requisito pela maior substring comum, aplica regras de limite e retorna índices de parágrafo, trechos de 200 caracteres e comprimentos de sobreposição.

![dsh-bid-health-check workflow](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## Comandos, ferramentas e interface

| Ferramenta | Nível de risco | Finalidade |
|---|---|---|
| `bid_health_check` | R0 (Somente leitura) | Compara um `RequirementsPack` (`pack`) com um `.docx` de proposta (`file`) e retorna um relatório de localização de três estados |

Consulte [docs/configuration.md](docs/configuration.md) para limiares de correspondência, definições de estado e chaves de configuração.

## Configuração

`timeoutMs` (padrão `120000` ms) é a única chave de configuração em tempo de execução em `cordis.patch.yml`. O arquivo incluído `rules/bid-health-check.yaml` (`rules: []`) é resolvido internamente. Detalhes completos estão em [docs/configuration.md](docs/configuration.md).

## Limites de segurança, permissões e limitações conhecidas

- **Somente leitura e offline**: Lê apenas os caminhos `pack` e `file` fornecidos pelo chamador; não faz varredura de diretórios, gravações em disco, chamadas de rede ou de modelo.
- **Ponteiros, não pareceres de conformidade**: `responded` aponta para parágrafos candidatos e `not-located` não significa não escrito; revisores humanos continuam responsáveis pela verificação substantiva.
- **Escopo restrito a parágrafos**: Lê parágrafos do corpo `.docx` via `dsh-table-ingest` e não inspeciona tabelas incorporadas ou imagens digitalizadas nesta versão.
- **Aviso de confidencialidade**: Os relatórios incluem trechos de 200 caracteres dos parágrafos correspondentes; trate-os com o mesmo nível de confidencialidade do documento da proposta.

## Compatibilidade

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-alpha.1 <0.5.0-0` · Node.js `>=24.9.0 <25` · Correspondência lexical offline somente leitura
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **5,422** (2026-10-23 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-10-23:2026-12-21/dsh-bid-health-check); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

## Extensões e uso avançado

- Combine diretamente com [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) para gerar arquivos `RequirementsPack` antes de verificar rascunhos de propostas.
- Aumente `timeoutMs` (por exemplo, `180000`) em `cordis.patch.yml` para documentos de proposta muito extensos com centenas de páginas.

## Perguntas frequentes

**P: `not-located` significa que um requisito está ausente na proposta?**
R: Não. Significa apenas que nenhum parágrafo do corpo atingiu o limiar lexical; a resposta pode estar em uma tabela, anexo, digitalização ou redigida de outra forma.

**P: Por que cláusulas de desclassificação (`reject-clause`) são limitadas a `weak`?**
R: São condições a cumprir, não frases para repetir literalmente, portanto são sempre limitadas a `weak` para aprovação humana.

**P: Os arquivos de proposta são enviados externamente?**
R: Não. Toda a correspondência é executada localmente sem atividade de rede.

## Ecossistema e interoperabilidade

- Consome saídas `RequirementsPack` de [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) e usa [dsh-table-ingest](https://github.com/PerryLink/dsh-table-ingest) para extração de parágrafos `.docx`.
- Navegue por todos os 99 plugins DSH da PerryLink em [docs/family.md](docs/family.md).

## Desenvolvimento e licença

```bash
pnpm install
pnpm run check
```

`pnpm run check` executa `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`.

Licenciado sob [Apache-2.0](LICENSE).

<!-- automd:footer -->
