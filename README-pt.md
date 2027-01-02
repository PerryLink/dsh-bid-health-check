# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

Leia um `RequirementsPack` e uma proposta `.docx` para localizar respostas prováveis, correspondências fracas, itens não localizados e cláusulas bloqueadas pelo edital por meio de correspondência lexical determinística.

![Cartão da ferramenta dsh-bid-health-check](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## Visão geral

`dsh-bid-health-check` é um plugin local e somente leitura do DeepSeek Harness (DSH) para redatores e revisores de propostas. Ele compara um `RequirementsPack` (gerado por `dsh-tender-requirements`) com parágrafos extraídos de uma proposta `.docx` via `dsh-table-ingest`, classificando cada requisito em `responded`, `weak`, `not-located` ou `blockedByPack` e distinguindo claramente "não localizado" de "ausente".

## Início rápido

### 1. Instalar o plugin

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. Executar com a amostra incluída

Digite no chat do DeepSeek Harness:

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

Ou execute o script de verificação incluído:

```bash
node samples/quickstart/run.mjs --check
```

O plugin lê `samples/quickstart/input/bid-sample.docx` e `samples/quickstart/input/pack.json`, reportando contagens de `responded`, `weak`, `not-located` e `blockedByPack`.

![Exemplo de início rápido do dsh-bid-health-check](docs/assets/quickstart.png)

## Principais recursos

- **Três estados lexicais + repasse de bloqueios**: Agrupa requisitos em `responded`, `weak` e `not-located`, repassando cláusulas Queue-C não resolvidas do edital como `blockedByPack` sem penalizar o licitante.
- **Limiares lexicais protegidos**: Exige maior subcadeia comum (LCS) ≥ 5 caracteres entre título e parágrafo (preferindo parágrafos mais longos em empate); recorre a `quote` quando < 4 caracteres (limitado a `weak` com ≥ 6); títulos curtos (≤ 12 sem pontuação) e `reject-clause` são limitados a `weak`.
- **Relatório honesto de `not-located`**: Separa itens não localizados e deixa claro que a resposta pode estar em tabelas, anexos, páginas digitalizadas ou outra redação.
- **Proteção contra pacote vazio**: Rejeita listas `items` vazias em vez de indicar falsa aprovação.

## Como funciona

Executa totalmente offline, sem rede nem chamadas a LLM: extrai parágrafos `.docx` via `dsh-table-ingest`, calcula a maior subcadeia comum, aplica limites e retorna índices de parágrafo, trechos de 200 caracteres e tamanho de sobreposição.

![Fluxo de trabalho do dsh-bid-health-check](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## Comandos, ferramentas e interface

| Ferramenta | Nível de risco | Finalidade |
|---|---|---|
| `bid_health_check` | R0 (Somente leitura) | Compara um `RequirementsPack` (`pack`) com uma proposta `.docx` (`file`) e gera relatório de localização em três estados |

Consulte [docs/configuration.md](docs/configuration.md) para limiares, definições de estado e chaves de configuração.

## Configuração

`timeoutMs` (padrão `120000` ms) é a única chave de configuração em `cordis.patch.yml`. O arquivo `rules/bid-health-check.yaml` (`rules: []`) é resolvido internamente. Detalhes completos em [docs/configuration.md](docs/configuration.md).

## Limites de segurança, permissões e limitações conhecidas

- **Offline e somente leitura**: Lê apenas os caminhos `pack` e `file` fornecidos; não varre diretórios, não grava em disco e não acessa a rede.
- **Ponteiros, não veredictos de conformidade**: `responded` indica parágrafos candidatos e `not-located` não significa não escrito; a verificação substantiva cabe ao revisor humano.
- **Escopo de parágrafos de corpo**: Lê parágrafos do corpo `.docx` via `dsh-table-ingest` e não inspeciona tabelas embutidas nem imagens digitalizadas nesta versão.
- **Aviso de confidencialidade**: O relatório contém trechos de 200 caracteres da proposta; trate-o com o mesmo nível de sigilo do documento.

## Compatibilidade

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (adaptado ao modo PTC padrão de `0.4.1-alpha.1`) · Node.js `^24.22.3 || >=26.13.1` · Comparador lexical offline somente leitura

## Extensões e uso avançado

- Use em conjunto com `dsh-tender-requirements` para gerar `RequirementsPack` antes de revisar minutas de proposta.
- Aumente `timeoutMs` (ex.: `180000`) em `cordis.patch.yml` para propostas muito extensas.

## FAQ

**P: `not-located` significa que o requisito foi omitido da proposta?**
R: Não. Significa apenas que nenhum parágrafo do corpo atingiu o limiar lexical; a resposta pode estar em tabela, anexo, digitalização ou com outra redação.

**P: Por que cláusulas de desclassificação (`reject-clause`) têm teto em `weak`?**
R: São restrições a cumprir e não perguntas a repetir literalmente; por isso exigem confirmação humana.

**P: Os arquivos da proposta são enviados para serviços externos?**
R: Não. Toda a comparação ocorre localmente, sem atividade de rede.

## Ecossistema e interoperabilidade

- Consome `RequirementsPack` de `dsh-tender-requirements` e usa `dsh-table-ingest` para extrair parágrafos `.docx`.
- Veja todos os plugins PerryLink em [docs/family.md](docs/family.md).

## Desenvolvimento e licença

```bash
pnpm install
pnpm run check
```

`pnpm run check` executa `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`.

Licenciado sob [Apache-2.0](LICENSE).
