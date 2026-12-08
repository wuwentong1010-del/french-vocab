---
name: french-vocab-data
description: Rebuild or fix the Mots French vocab app's word data from the word-book CSVs (cleaning, sense/example parsing, AI examples, forms, conjugation) and release it. Use when a word's card shows mixed-up meanings, examples or translations, or when the word book CSVs change.
---

# Mots: word book CSV → app data

The app is a vanilla-JS PWA. The repo is `wuwentong1010-del/french-vocab` (branch `main`) and it is served by GitHub Pages at https://wuwentong1010-del.github.io/french-vocab/. A copy of the source lives in `/mnt/project-files/french-vocab-app/`. All data is built by **`tools/build_data.py`** and nothing is edited by hand.

## Inputs: 4 CSVs, 5,452 rows each

Every CSV has the columns `#,单词,音标,释义`. The `#` value is the **word ID**, and it must never change because the progress sync is keyed by it. The uploaded copies are in `/mnt/project-files/uploads/hearth/`:

| role | file id prefix | 释义 column holds |
|---|---|---|
| zh (main definitions) | `9df2aea6…` (_1923) | POS + numbered Chinese senses + inline `fr 中文` examples + `常见用法` |
| ex (example sentences) | `ddd232c5…` (_1924) | `- French sentence. 中文翻译。` items |
| rel (related words) | `5ad15d9f…` (_1925) | 助记 / 词根 / 派生 / 近义词 / 反义词 / 联想词 … |
| en (English) | `fdd826d7…` (_1926) | English glosses |

## Run

```bash
cd tools
python3 -I build_data.py <zh.csv> <ex.csv> <rel.csv> <en.csv> /tmp/nd   # needs: pip install verbecc
```

Writes `index.json` (id, word, pos, short meaning), `meta.json` (id order, chunk size 500) and `w00…w10.json` (full cards). At the end it runs `merge_ai_examples.run(out)` and `forms.run(out)`.

Before copying anything into `data/`, check that `meta.json` `ids` are identical to the old ones.

## Cleaning rules (all live in build_data.py; keep them)

1. **Noise**: strip site watermarks (`法语助手 版权所有`, `www.…`), `动词变位提示：…`, `&nbsp;`, full-width spaces. `cjk_tight` removes spaces between Chinese characters.
2. **POS markers**: `POS_RE` reads v.t. / v.i. / v.pr. / v.t.indir. / n.m. / n.f. / n. / a. / adv. … with or without spaces ("v. t.").
   - A bare leading `m.` / `f.` becomes `n.m.` / `n.f.`, also after `pl.~x`.
   - `vt.` / `vi.` become `v.t.` / `v.i.`.
   - Compound tags (a.indéf., pron.indéf., v.t.dir., a.num.card.inv., n.pr. …) match the generic first alternative of `POS_RE`; `pos_label()` composes their Chinese label.
   - `LOC`: "<phrase> loc.adv./loc.prép./loc.conj./loc.adj. 中文" becomes its own block with `lead` = the phrase (e.g. même → "à même loc.adv. 直接"). An untranslated example glued before the phrase is cut off.
   - Junk-note filter (〈英语〉, [助动词用être], [人名]…) drops a sense only if it has no lead and no examples.
   - Regression check after any parser change: compare per-word sense counts with the previous data/ (0 words may lose senses).
   - `POS2`: an inline switch followed directly by French (e.g. `n. f. grosse légume 大人物`) starts its own POS block.
3. **Senses**:
   - Split on sequential numbers `1.` `2.` (also `1、`, an undotted `1` before Chinese).
   - The meaning is the Chinese text up to the first French word outside brackets.
   - A chunk that starts with French becomes a `lead` sense (`s'amuser de qn 捉弄某人`).
4. **Meaning glued after an example** (`split_glued`): "…弯路 床壁或两张床之间的空隙" is split into a new sense only if all of these hold:
   - an example came before it;
   - the translation before it has 2 or more Chinese characters once brackets are removed;
   - the new part is a list (has ， or ；) or has 8 or more Chinese characters;
   - it does not end with 。, does not start with 的 / 式 / 用法, and is not a bracketed note.

   A bracket at the start is allowed only for domain tags (地质, 建, 医…). Short tails such as "[寒冷] 引起的颤抖" stay part of the translation.
5. **Junk senses are dropped**: no Chinese left outside brackets, starts with 的, `[人名]…`, `类似的有`, `感叹词`. A leading `性数不变` is stripped. A word never ends up with zero senses.
6. **"~" stands for the headword** (`expand_tilde`, run on the zh CSV text):
   - `~` alone becomes the word; `~` + an ending in `TILDE_SUF` (s, x, e, es, aux, ée, ment …) becomes the inflected form (`~aux` → nasal → nasaux).
   - Any other glued text keeps the word plus a space (`~ de qch`).
   - Cases the rule gets wrong go in `TILDE_FIX` as `(word, '~text'): 'full text'`, e.g. licencier `~sec` → `licenciement sec`.
   - Check after a build: no example or lead may still contain `~`.
7. **Examples per sense (several allowed)**:
   - Every sense has `x` (the first, best example) and `xs` (all of them: phrases and sentences, each `[fr, zh]`, AI ones `[fr, zh, 1]`). The card lists them all, each with its own speaker button.
   - `is_sentence(fr)`: 3+ words, ends with . ! ? …, and starts with a capital (or a subject pronoun with 4+ words). Anything else counts as a phrase.
   - Order: the sense's own inline examples first, then deduplicated borrowed ones.
   - Borrowing from the ex CSV (`src:'ex'`) has 2 phases. Phase 0 gives a pool sentence to senses with no example; phase 1 gives one to senses that only have phrases. A borrowed sentence must have 2+ words, must not start with a POS label, must contain the word's stem, and is used once per word.
   - A POS-label prefix on an example's French part is stripped.
8. **AI examples**: `tools/ai_examples.tsv` has the columns `key(id.block.sense) \t fr \t zh \t meaning`.
   - Only senses with **no full sentence** get one. A sense with a sentence from the CSVs is never touched.
   - No example at all: the AI sentence becomes `x` with `ai:1`. Phrases only: the phrases stay and the AI sentence is appended to `xs` as `[fr, zh, 1]`.
   - The card shows a small **「AI生成」** tag on each AI example (never "Claude生成"), and the example has TTS.
   - The TSV is read as a list (two rows can share a key after a parser change). Matching order: exact Chinese meaning, then prefix match, then key for rows without a meaning. So a re-parse doesn't misplace them.
   - To fill gaps: list senses with no sentence after a build, write one short DELF-level sentence that contains the word plus its Chinese for each (in batches of ~300 rows; check each batch's keys), append rows with the meaning in column 4, then re-run. After merging, the count of senses without a sentence should be near 0, and no sense that had an example may lose it.
9. **Gender/number forms** (`tools/forms.py` → `W.fx`):
   - Built from the CSV note ("nasal, ale; pl.~aux"). Irregular cases are in `MANUAL` (beau/bel, vieux/vieil, mou/mol, …).
   - The card shows its own section 「阴阳性 · 单复数」 after the English line in compact form: `orphelin, e` · `bon, bonne` · `beau (bel), belle; pl. beaux`. The plural is shown only when irregular.
10. **Verbs**:
   - verbecc builds the présent table, with the group, the stem-change highlight and `note` (e.g. `aèr- → aér-`).
   - `pp` / `ppr` are past and present participles, flagged when irregular. gésir has no pp.
   - Constructions are in `cx`; Claude-added ones are marked * (`tools/constr_extra.py`).
11. **Quiz and spelling never show the French word**: `quizZh` strips French and brackets from the 4-choice meanings, and spelling shows only IPA + Chinese + TTS. TTS expands `qn`/`qqn` to quelqu'un and `qch` to quelque chose.

## Audit before release

Run quick checks over the new data:
- senses with empty `pos`;
- example French starting with `n.` / `v.` / `a.`;
- translations containing French phrases;
- meanings containing sense numbers;
- words with 0 senses;
- examples or leads still containing `~`;
- senses without a full sentence (should be near 0);
- spot-check ruelle, légume, prendre, orge, amour.

Compare old vs new blocks and look at a random sample of diffs.

## Release

1. `cp /tmp/nd/*.json data/`
2. Bump `?v=N` in `index.html` and `const V = 'mots-vN'` in `sw.js`.
3. Test in a copy: `cp -r . /tmp/app && cd /tmp/app && (python3 -m http.server 8765 &) ; python3 tools/e2e.py 390 844 1 ip`. The test must print `ERRORS []`.
4. Commit and push to `main`. Verify with `gh api repos/wuwentong1010-del/french-vocab/commits/<sha>/check-runs` (the cloud can't reach github.io).
5. Copy the repo to `/mnt/project-files/french-vocab-app/`.
6. Tell the user to refresh twice.

## Word books (in-app, no rebuild needed)

User books live in the synced settings (`SET.books`, custom words in `SET.cw` with ids ≥ 1,000,000). Imports are parsed in the browser (SheetJS `vendor/xlsx.mini.min.js`).

- Columns: **单词** (required), **释义** (required unless the word is in the built-in dictionary), 音标, 词性, 英文, 例句, 例句翻译.
- Words already in the built-in 5,452 reuse their full card.
- Duplicates are skipped.
