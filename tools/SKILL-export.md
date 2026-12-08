---
name: french-vocab-export
description: Export the Mots app's cleaned French word book (data/*.json) to one CSV or Excel file, one row per word. Use when the user asks to export, download or back up the word book data.
---

# Export the cleaned word book to one file

The script is **`tools/export_book.py`** in the repo `wuwentong1010-del/french-vocab`. A copy of the repo is in `/mnt/project-files/french-vocab-app/`. It reads the cleaned data in `data/` (built by `tools/build_data.py`) and writes **one** file.

## Steps

1. Ask which format the user wants (Excel `.xlsx` or `.csv`) unless they already said. Default to `.xlsx`.
2. Use the latest data. Run from the repo root: `git pull` in `/home/user/french-vocab`, or work from `/mnt/project-files/french-vocab-app/`.
3. Run:
   ```bash
   python3 tools/export_book.py "/mnt/project-files/french-vocab-app/export/法语词书.xlsx"   # needs openpyxl
   python3 tools/export_book.py "/mnt/project-files/french-vocab-app/export/法语词书.csv"    # UTF-8 with BOM, opens in Excel
   ```
   The script prints `5452 words → <file>`.
4. Spot-check one row (e.g. ruelle, prendre) and attach the file to the reply. Only send the format the user asked for.

## Layout: one row per word, in word-ID order

- `id`: the word ID from the original CSV.
- `单词`, `音标`, `词性` (all parts of speech of the word).
- `阴阳性·单复数`: e.g. `orphelin, e` or `beau (bel), belle; pl. beaux`.
- `英文`.
- `释义`: numbered meanings grouped under part-of-speech lines, e.g. `n.f.` / `1. 小街，小巷，胡同` / `2. 床壁或两张床之间的空隙`.
- `释义例句`: the example of each meaning, `N. French — 中文`. AI-written ones end with `[AI生成]`.
- `例句` / `例句翻译`: the first example from the word book, kept for re-import.
- `常见用法`, `更多例句`, `固定搭配` (* = added by Claude).
- `直陈式现在时`, `动词变化` (stem change), `过去分词`, `现在分词`.
- `同根词`, `近义词`, `反义词`, `联想`, `助记`, `词根`.

Cells with several items use line breaks. The xlsx has wrapped text, a frozen header and the word column.

## Re-import

The column names `单词 / 音标 / 词性 / 释义 / 英文 / 例句 / 例句翻译` match the app's 词书管理 → 导入 Excel / CSV. The exported file can be imported into a new book, and words already in the built-in dictionary keep their full cards.

## Notes

- Words the user added inside the app (custom books) live in the synced settings, not in `data/`. This export covers the built-in 5,452-word book.
- Don't edit `data/` by hand to change the export. Fix the parser (`french-vocab-data` skill), rebuild, then export again.
