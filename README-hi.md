# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

`RequirementsPack` और बोली `.docx` फ़ाइल को पढ़कर निर्धारक Longest Common Substring (LCS) मिलान के ज़रिए प्रत्येक आवश्यकता को `responded`, `weak`, `not-located`, या `blockedByPack` में वर्गीकृत करें और छूटे या कमज़ोर उत्तरों को तुरंत खोजें।

![dsh-bid-health-check टूल कार्ड](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## परिचय

`dsh-bid-health-check` बोली लेखकों और समीक्षकों के लिए DeepSeek Harness (DSH) का स्थानीय, रीड-ओनली प्लगइन है। यह `dsh-tender-requirements` द्वारा बनाए गए `RequirementsPack` की तुलना `dsh-table-ingest` के माध्यम से निकाले गए `.docx` पैराग्राफ़ से करता है और "स्थान नहीं मिला (`not-located`)" तथा "नहीं लिखा गया" के बीच स्पष्ट अंतर रखता है।

## त्वरित शुरुआत

### 1. प्लगइन इंस्टॉल करें

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. बंडल किए गए नमूने पर चलाएँ

DeepSeek Harness चैट में लिखें:

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

या सत्यापन स्क्रिप्ट चलाएँ:

```bash
node samples/quickstart/run.mjs --check
```

यह `samples/quickstart/input/bid-sample.docx` और `samples/quickstart/input/pack.json` पढ़कर `responded`, `weak`, `not-located`, और `blockedByPack` की गणना रिपोर्ट करेगा।

![dsh-bid-health-check त्वरित शुरुआत उदाहरण](docs/assets/quickstart.png)

## मुख्य क्षमताएँ

- **तीन अवस्थाएँ + पैक-ब्लॉक्ड पास-थ्रू**: आवश्यकताओं को `responded`, `weak`, और `not-located` में बाँटता है तथा निविदा दस्तावेज़ की अनसुलझी Queue-C धाराओं को बोलीदाता को दंडित किए बिना `blockedByPack` के रूप में आगे बढ़ाता है।
- **सुरक्षित शाब्दिक सीमाएँ**: शीर्षक और पैराग्राफ़ के बीच ≥ 5 अक्षरों का LCS (टाई पर लंबा पैराग्राफ़); < 4 अक्षरों पर `quote` पर फ़ॉलबैक (≥ 6 अक्षर पर `weak` सीमा); छोटे शीर्षक (बिना विराम चिह्न ≤ 12 अक्षर) और `reject-clause` भी `weak` पर सीमित।
- **ईमानदार `not-located` रिपोर्टिंग**: अज्ञात आइटम अलग समूहित होते हैं और स्पष्ट बताते हैं कि उत्तर तालिका, अनुलग्नक, स्कैन या अन्य शब्दों में हो सकता है।
- **रिक्त पैक सुरक्षा**: खाली `items` सूची को झूठा पास दिखाने के बजाय सीधे त्रुटि के साथ अस्वीकार करता है।

## यह कैसे काम करता है

पूरी तरह ऑफ़लाइन और बिना नेटवर्क या LLM कॉल के चलता है: `dsh-table-ingest` से `.docx` पैराग्राफ़ निकालता है, LCS स्कोर निकालता है, सीमा नियम लागू करता है, और पैराग्राफ़ इंडेक्स, 200-अक्षर अंश व ओवरलैप लंबाई के साथ रिपोर्ट लौटाता है।

![dsh-bid-health-check कार्यप्रवाह](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## कमांड, टूल और UI

| टूल | जोखिम स्तर | उद्देश्य |
|---|---|---|
| `bid_health_check` | R0 (रीड-ओनली) | `RequirementsPack` (`pack`) की बोली `.docx` (`file`) से तुलना कर त्रि-अवस्था रिपोर्ट लौटाता है |

मिलान नियम और पैरामीटर विवरण के लिए [docs/configuration.md](docs/configuration.md) देखें।

## कॉन्फ़िगरेशन

`cordis.patch.yml` में एकमात्र रनटाइम कुंजी `timeoutMs` (डिफ़ॉल्ट `120000` ms) है। बंडल की गई `rules/bid-health-check.yaml` (`rules: []`) आंतरिक रूप से लोड होती है। पूरा विवरण [docs/configuration.md](docs/configuration.md) में है।

## सुरक्षा सीमाएँ, अनुमतियाँ और ज्ञात सीमाएँ

- **ऑफ़लाइन व रीड-ओनली**: केवल दिए गए `pack` और `file` पथ पढ़ता है; कोई डायरेक्टरी स्कैन, डिस्क लेखन या नेटवर्क कॉल नहीं करता।
- **केवल संकेतक, अनुपालन निर्णय नहीं**: `responded` संभावित पैराग्राफ़ दर्शाता है और `not-located` का अर्थ अनुपस्थिति नहीं है; अंतिम निर्णय समीक्षक का है।
- **केवल मुख्य पैराग्राफ़**: यह संस्करण `dsh-table-ingest` से `.docx` मुख्य पैराग्राफ़ पढ़ता है, एम्बेडेड तालिकाओं या स्कैन छवियों को नहीं।
- **गोपनीयता सूचना**: रिपोर्ट में 200-अक्षर के बोली अंश शामिल होते हैं—इसे बोली दस्तावेज़ के समान गोपनीयता स्तर पर रखें।

## संगतता

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC डिफ़ॉल्ट मोड अनुकूलित) · Node.js `^24.22.3 || >=26.13.1` · ऑफ़लाइन रीड-ओनली शाब्दिक मैचर

## विस्तार और उन्नत उपयोग

- ड्राफ्ट बोली की जाँच से पहले `dsh-tender-requirements` से `RequirementsPack` तैयार कर सीधे जोड़ें।
- सैकड़ों पृष्ठों की बड़ी बोलियों के लिए `cordis.patch.yml` में `timeoutMs` बढ़ाएँ (जैसे `180000`)।

## FAQ

**Q: क्या `not-located` का मतलब यह है कि उत्तर बोली में लिखा ही नहीं गया?**
A: नहीं, इसका अर्थ केवल इतना है कि मुख्य पैराग्राफ़ में शाब्दिक सीमा पूरी नहीं हुई; उत्तर तालिका, संलग्नक या स्कैन में हो सकता है।

**Q: `reject-clause` हमेशा `weak` पर क्यों सीमित रहता है?**
A: अयोग्यता शर्तें पालन करने की बाधाएँ होती हैं, शब्दशः दोहराने के प्रश्न नहीं—इसलिए मानवीय सत्यापन हेतु इन्हें `weak` पर सीमित किया जाता है।

**Q: क्या बोली फ़ाइलें बाहरी सर्वर पर अपलोड होती हैं?**
A: नहीं, पूरी प्रक्रिया स्थानीय स्ट्रिंग तुलना पर आधारित है और कोई नेटवर्क गतिविधि नहीं होती।

## इकोसिस्टम और अंतरसंचालनीयता

- `dsh-tender-requirements` से प्राप्त `RequirementsPack` का उपयोग करता है और `.docx` पैराग्राफ़ निकालने के लिए `dsh-table-ingest` पर निर्भर है।
- सभी PerryLink प्लगइन देखने के लिए [docs/family.md](docs/family.md) देखें।

## विकास और लाइसेंस

```bash
pnpm install
pnpm run check
```

`pnpm run check` क्रमशः `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile` चलाता है।

[Apache-2.0](LICENSE) लाइसेंस के अंतर्गत उपलब्ध।
