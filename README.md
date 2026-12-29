# Code Agent — ايجنت يبني موقعك من الكلام

موقع بيشتغل كايجنت برمجة في المتصفح: بتكتبله عايز تعمل إيه، وهو بيكتب ملفات حقيقية (HTML / CSS / JS)، بيعدّلها، وبيعرضها في معاينة لايف — كله من غير سيرفر.

**الموقع:** https://somvv3a.github.io/code-agent/

---

## إزاي بيشتغل

1. **المفتاح:** بتحط مفتاحك الخاص من Google AI Studio (مجاني) في الإعدادات. المفتاح بيتخزن في `localStorage` بتاع متصفحك بس، وبيتبعت لـ Google مباشرة من جهازك. مفيش سيرفر بيعدّي عليه، ومحدش تاني بيشوفه.
2. **الطلب:** بتكتب بالمصري: «اعمللي لاندنج بيج لشركة برمجيات». الايجنت بيبدأ يستدعي أدوات.
3. **الملفات:** كل أداة بتتنفذ على المشروع فورًا، وبتشوف الـ diff (اللي اتزود واللي اتشال) قبل النتيجة.
4. **المعاينة:** الصفحة بتترندر في iframe معزول، وبتتحدث لوحدها مع كل تعديل.
5. **التحميل:** زر ZIP بيجمع كل الملفات في مشروع واحد تنزله وتكمل عليه في أي محرر.

## الأدوات اللي الموديل بيستخدمها

| الأداة | بتعمل إيه |
| --- | --- |
| `write_file` | إنشاء ملف أو استبداله بالكامل |
| `edit_file` | تعديل مقطع محدد داخل ملف (بحث واستبدال) |
| `read_file` | قراءة ملف قبل تعديله |
| `list_files` | عرض كل ملفات المشروع |
| `delete_file` | حذف ملف |

الفكرة نفسها اللي شغالة في OpenHands و Aider و Cline و OpenCode: مجموعة أدوات صغيرة + لوب واضح + سجل خطوات ظاهر للمستخدم + موافقة قبل التطبيق لو حبيت. الكود هنا مكتوب من الصفر ومش منسوخ من أي منهم.

## المزوّدين

| المزوّد | الموديل الافتراضي | ملاحظات |
| --- | --- | --- |
| Google Gemini | `gemini-3-flash-preview` | عن طريق `models/{model}:generateContent`، وفيه طبقة مجانية |
| Anthropic Claude | `claude-sonnet-5-6` | بمفتاحك انت، والطلب بيتبعت من المتصفح مباشرة |
| أي API متوافق مع OpenAI | تكتبه انت | OpenAI، OpenRouter، Groq، Ollama… |

نفس اللوب ونفس الأدوات مع كل المزوّدين، يعني لو حطيت موديل أقوى الموقع بيبقى أقوى من غير أي تغيير في الكود.

## وضع التجربة

من غير مفتاح خالص: فيه وضع تجربة (Demo) بموديل مكتوب سكريبت جوه الموقع، بينفذ نفس الأدوات ونفس اللوب بالظبط — مفيد عشان تشوف الشغل قبل ما تجيب مفتاح. واضح في الواجهة إنه تجربة.

## الخصوصية

- مفيش تحليلات ولا تتبع ولا سيرفر.
- المشروع بيتحفظ في `localStorage` بتاع متصفحك.
- المفتاح عمره ما بيتبعت لأي حد غير المزوّد اللي انت اختارته.

## الملفات

```
index.html        الواجهة
styles.css        التنسيق
js/i18n.js        نصوص عربي/إنجليزي
js/state?         (الحالة جوه app.js)
js/tools.js       الأدوات وتنفيذها
js/providers.js   Gemini / Anthropic / OpenAI
js/agent.js       اللوب
js/mock.js        وضع التجربة
js/diff.js        حساب الفروق
js/preview.js     تركيب صفحة المعاينة
js/zip.js         توليد ملف ZIP
js/app.js         ربط الواجهة بالأحداث
```

---

## English

A browser coding agent: describe a site in plain words and the agent writes real files, edits them, shows a diff, and renders a live preview. Static site, no server, no build step.

- **Key:** your own Google AI Studio key (free tier), stored in `localStorage` and sent directly to the provider from your browser. The request goes to `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `contents`, `systemInstruction`, `tools[0].functionDeclarations` and `generationConfig`, and the reply is read from `candidates[0].content.parts` (text and `functionCall`).
- **Loop:** small tool set (`write_file`, `edit_file`, `read_file`, `list_files`, `delete_file`) driven in a loop, with a visible step log, a stop button, optional review-before-apply, and an undo on every change.
- **Providers:** Gemini (default, `generateContent` with `gemini-3-flash-preview`; `gemini-3.8-flash` is stronger and also free), Anthropic, any OpenAI-compatible endpoint. Same loop, so a stronger model makes the tool stronger.
- **Demo mode:** a scripted fake model so the whole loop can be tried with no key at all.
