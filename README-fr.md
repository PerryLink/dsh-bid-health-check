# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

Compare un `RequirementsPack` et un mémoire technique `.docx` afin de classer chaque exigence en `responded`, `weak`, `not-located` ou `blockedByPack` par correspondance lexicale déterministe.

![Carte outil dsh-bid-health-check](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## Aperçu

`dsh-bid-health-check` est un plugin local en lecture seule pour DeepSeek Harness (DSH) destiné aux rédacteurs et relecteurs d'offres. Il compare un `RequirementsPack` (produit par `dsh-tender-requirements`) aux paragraphes extraits d'une offre `.docx` via `dsh-table-ingest`, tout en distinguant clairement « non localisé » de « non rédigé ».

## Démarrage rapide

### 1. Installer le plugin

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. Tester avec l'échantillon fourni

Saisissez dans le chat DeepSeek Harness :

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

Ou exécutez le script de vérification fourni :

```bash
node samples/quickstart/run.mjs --check
```

Le plugin lit `samples/quickstart/input/bid-sample.docx` et `samples/quickstart/input/pack.json`, puis affiche les totaux `responded`, `weak`, `not-located` et `blockedByPack`.

![Exemple de démarrage rapide dsh-bid-health-check](docs/assets/quickstart.png)

## Fonctionnalités clés

- **Trois états lexicaux + relais des blocages** : Classe les exigences en `responded`, `weak` et `not-located`, et transmet les clauses Queue-C non résolues du cahier des charges en `blockedByPack` sans pénaliser le soumissionnaire.
- **Seuils lexicaux protégés** : Exige une plus longue sous-chaîne commune (LCS) ≥ 5 caractères entre titre et paragraphe (préférant les paragraphes plus longs en cas d'égalité) ; repli sur `quote` si < 4 caractères (plafonné à `weak` dès ≥ 6) ; les titres courts (≤ 12 sans ponctuation) et les clauses éliminatoires (`reject-clause`) plafonnent à `weak`.
- **Signalement honnête de `not-located`** : Regroupe les éléments non localisés et précise que la réponse peut figurer dans un tableau, une annexe, un scan ou une autre formulation.
- **Protection contre les packs vides** : Rejette toute liste `items` vide plutôt que d'annoncer un faux succès.

## Fonctionnement

Exécuté totalement hors ligne sans réseau ni LLM : extrait les paragraphes `.docx` via `dsh-table-ingest`, calcule la LCS, applique les plafonds et retourne numéros de paragraphe, extraits de 200 caractères et longueurs de chevauchement.

![Flux de travail dsh-bid-health-check](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## Commandes, outils et interface

| Outil | Niveau de risque | Rôle |
|---|---|---|
| `bid_health_check` | R0 (Lecture seule) | Compare un `RequirementsPack` (`pack`) à une offre `.docx` (`file`) et renvoie un rapport de localisation en trois états |

Voir [docs/configuration.md](docs/configuration.md) pour les seuils, définitions d'états et clés de configuration.

## Configuration

`timeoutMs` (défaut `120000` ms) est l'unique clé d'exécution dans `cordis.patch.yml`. Le fichier `rules/bid-health-check.yaml` (`rules: []`) est résolu en interne. Détails complets dans [docs/configuration.md](docs/configuration.md).

## Limites de sécurité, autorisations et limitations connues

- **Hors ligne et lecture seule** : Lit uniquement les chemins `pack` et `file` fournis ; aucun parcours de répertoire, aucune écriture disque et aucun accès réseau.
- **Pointeurs, pas verdicts de conformité** : `responded` pointe vers des paragraphes candidats et `not-located` ne signifie pas absent ; la validation de fond reste humaine.
- **Paragraphes de corps uniquement** : Lit les paragraphes du corps `.docx` via `dsh-table-ingest` sans inspecter les tableaux intégrés ni les pages scannées dans cette version.
- **Confidentialité** : Le rapport contient des extraits de 200 caractères de l'offre ; protégez-le au même niveau que le dossier d'offre.

## Compatibilité

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (adapté au mode PTC par défaut de `0.4.1-alpha.1`) · Node.js `^24.22.3 || >=26.13.1` · Comparateur lexical hors ligne en lecture seule

## Extensions et utilisation avancée

- Associez-le à `dsh-tender-requirements` pour générer le `RequirementsPack` avant de contrôler vos projets d'offres.
- Augmentez `timeoutMs` (ex. `180000`) dans `cordis.patch.yml` pour les offres de plusieurs centaines de pages.

## FAQ

**Q : `not-located` signifie-t-il que l'exigence a été oubliée ?**
R : Non. Aucun paragraphe de corps n'a atteint le seuil lexical ; la réponse peut se trouver dans un tableau, une annexe, un scan ou sous une autre tournure.

**Q : Pourquoi les clauses éliminatoires (`reject-clause`) plafonnent-elles à `weak` ?**
R : Ce sont des contraintes à respecter plutôt que des questions à recopier mot pour mot ; elles restent donc soumises à validation humaine.

**Q : Les fichiers d'offre sont-ils envoyés vers un service externe ?**
R : Non. Tout s'exécute localement sans aucune requête réseau.

## Écosystème et interopérabilité

- Consomme les `RequirementsPack` de `dsh-tender-requirements` et s'appuie sur `dsh-table-ingest` pour extraire les paragraphes `.docx`.
- Parcourez tous les plugins PerryLink dans [docs/family.md](docs/family.md).

## Développement et licence

```bash
pnpm install
pnpm run check
```

`pnpm run check` exécute `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`.

Sous licence [Apache-2.0](LICENSE).
