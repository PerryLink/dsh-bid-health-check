# dsh-bid-health-check

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[中文](README.md) | [English](README-en.md)

निर्धारित शाब्दिक मिलान के माध्यम से संभावित प्रतिक्रियाओं, कमजोर मिलानों, अस्थानित आइटमों और पैक-अवरुद्ध खंडों का पता लगाने के लिए `RequirementsPack` और बोली `.docx` फ़ाइल पढ़ें।

![dsh-bid-health-check tool card](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## अवलोकन

`dsh-bid-health-check` बोली लेखकों और प्रस्ताव समीक्षकों के लिए एक स्थानीय, केवल-पढ़ने वाला DeepSeek Harness (DSH) प्लगइन है। यह `dsh-table-ingest` के माध्यम से बोली `.docx` से निकाले गए पैराग्राफ़ के विरुद्ध `RequirementsPack` (`dsh-tender-requirements` द्वारा उत्पादित) की तुलना करता है और प्रत्येक आवश्यकता को `responded`, `weak`, `not-located`, या `blockedByPack` में वर्गीकृत करता है।

## त्वरित शुरुआत

### 1. प्लगइन इंस्टॉल करें

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. बंडल किए गए नमूने के साथ चलाएं

DeepSeek Harness चैट में पूछें:

> Run bid response localization on the bundled sample and report how many requirements were located, weak, or not located.

या बंडल की गई सत्यापन स्क्रिप्ट चलाएं:

```bash
node samples/quickstart/run.mjs --check
```

प्लगइन `samples/quickstart/input/bid-sample.docx` और `samples/quickstart/input/pack.json` पढ़ता है और `responded`, `weak`, `not-located` और `blockedByPack` के लिए गिनती रिपोर्ट करता है।

![dsh-bid-health-check quickstart example](docs/assets/quickstart.png)

## मुख्य क्षमताएँ

- **तीन शाब्दिक स्थितियाँ + पैक-अवरुद्ध पास-थ्रू**: आवश्यकताओं को `responded`, `weak` और `not-located` में समूहित करता है, जबकि अनसुलझे Queue-C निविदा खंडों को बोलीदाता को दंडित किए बिना `blockedByPack` के रूप में अग्रेषित करता है।
- **सुरक्षित शाब्दिक सीमाएँ**: शीर्षक और बोली पैराग्राफ़ के बीच ≥ 5-अक्षर का सबसे लंबा सामान्य सबस्ट्रिंग आवश्यक है; आवश्यकता `quote` (< 4 अक्षर, ≥ 6 अक्षरों पर `weak` तक सीमित) पर वापस लौटता है, और छोटे शीर्षकों (≤ 12 अक्षर बिना विराम चिह्न के) और `reject-clause` आइटमों को `weak` तक सीमित करता है।
- **ईमानदार "अस्थानित" रिपोर्टिंग**: `not-located` आइटमों को अलग करता है और स्पष्ट करता है कि प्रतिक्रियाएँ तालिकाओं, संलग्नकों, स्कैन या वैकल्पिक शब्दावली में हो सकती हैं।
- **खाली-पैक सुरक्षा**: गलत पास रिपोर्ट करने के बजाय खाली `items` सूचियों को सीधे अस्वीकार करता है।

## यह कैसे काम करता है

पूरी तरह से ऑफ़लाइन और शून्य नेटवर्क या LLM कॉल के साथ चलते हुए, प्लगइन `dsh-table-ingest` के माध्यम से `.docx` पैराग्राफ़ पढ़ता है, सबसे लंबे सामान्य सबस्ट्रिंग द्वारा प्रत्येक आवश्यकता को स्कोर करता है, कैपिंग नियम लागू करता है, और पैराग्राफ़ इंडेक्स, 200-अक्षर के अंश और ओवरलैप लंबाई आउटपुट करता है।

![dsh-bid-health-check workflow](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## कमांड, टूल और UI

| टूल | जोखिम स्तर | उद्देश्य |
|---|---|---|
| `bid_health_check` | R0 (केवल-पढ़ने के लिए) | `RequirementsPack` (`pack`) की तुलना बोली `.docx` (`file`) से करता है और तीन-स्थितीय स्थानीयकरण रिपोर्ट लौटाता है |

मिलान सीमाओं, स्थिति परिभाषाओं और कॉन्फ़िग कुंजियों के लिए [docs/configuration.md](docs/configuration.md) देखें।

## कॉन्फ़िगरेशन

`timeoutMs` (डिफ़ॉल्ट `120000` ms) `cordis.patch.yml` में एकमात्र रनटाइम कॉन्फ़िगरेशन कुंजी है। बंडल की गई `rules/bid-health-check.yaml` (`rules: []`) आंतरिक रूप से हल की जाती है। पूर्ण विवरण [docs/configuration.md](docs/configuration.md) में हैं।

## सुरक्षा सीमाएँ, अनुमतियाँ और ज्ञात सीमाएँ

- **केवल-पढ़ने के लिए और ऑफ़लाइन**: केवल कॉलर द्वारा प्रदान किए गए `pack` और `file` पथ पढ़ता है; कोई निर्देशिका स्कैनिंग, डिस्क लेखन, नेटवर्क कॉल या मॉडल कॉल नहीं करता।
- **संकेतक, अनुपालन निर्णय नहीं**: `responded` उम्मीदवार पैराग्राफ़ की ओर इशारा करता है और `not-located` का अर्थ अलिखित नहीं है; मानव समीक्षक वास्तविक सत्यापन के लिए जिम्मेदार हैं।
- **केवल-पैराग्राफ़ दायरा**: `dsh-table-ingest` के माध्यम से `.docx` मुख्य पैराग्राफ़ पढ़ता है और इस संस्करण में एम्बेडेड तालिकाओं या स्कैन की गई छवियों की जांच नहीं करता है।
- **गोपनीयता सूचना**: आउटपुट रिपोर्ट में मिलान किए गए बोली पैराग्राफ़ के 200-अक्षर के अंश शामिल होते हैं—उन्हें बोली दस्तावेज़ के समान गोपनीयता स्तर पर संभालें।

## संगतता

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-alpha.1 <0.5.0-0` · Node.js `>=24.9.0 <25` · ऑफ़लाइन केवल-पढ़ने वाला शाब्दिक मिलानकर्ता
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **5,422** (2026-10-23 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-10-23:2026-12-21/dsh-bid-health-check); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

## विस्तार और उन्नत उपयोग

- ड्राफ़्ट बोलियों को स्कैन करने से पहले `RequirementsPack` फ़ाइलें उत्पन्न करने के लिए [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) के साथ सीधे जोड़ें।
- बहुत बड़े सैकड़ों पृष्ठों के बोली दस्तावेज़ों के लिए `cordis.patch.yml` में `timeoutMs` (जैसे `180000`) बढ़ाएँ।

## सामान्य प्रश्न

**प्र: क्या `not-located` का मतलब है कि बोली में कोई आवश्यकता गायब है?**
उ: नहीं। इसका केवल यह अर्थ है कि कोई मुख्य पैराग्राफ़ शाब्दिक सीमा को पूरा नहीं करता; प्रतिक्रिया किसी तालिका, संलग्नक, स्कैन में या अलग तरीके से लिखी हो सकती है।

**प्र: अयोग्यता खंड (`reject-clause`) `weak` तक सीमित क्यों हैं?**
उ: ये पालन करने की शर्तें हैं, न कि शब्दशः दोहराने के वाक्य, इसलिए मानव अनुमोदन के लिए इन्हें हमेशा `weak` तक सीमित रखा जाता है।

**प्र: क्या बोली फ़ाइलें बाहरी रूप से अपलोड की जाती हैं?**
उ: नहीं। सभी मिलान शून्य नेटवर्क गतिविधि के साथ स्थानीय रूप से चलते हैं।

## पारिस्थितिकी तंत्र और अंतरसंचालनीयता

- [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) से `RequirementsPack` आउटपुट का उपभोग करता है और `.docx` पैराग्राफ़ निष्कर्षण के लिए [dsh-table-ingest](https://github.com/PerryLink/dsh-table-ingest) का उपयोग करता है।
- [docs/family.md](docs/family.md) में सभी 99 PerryLink DSH प्लगइन देखें।

## विकास और लाइसेंस

```bash
pnpm install
pnpm run check
```

`pnpm run check` `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile` चलाता है।

[Apache-2.0](LICENSE) के तहत लाइसेंस प्राप्त।

<!-- automd:footer -->
