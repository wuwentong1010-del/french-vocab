"""Export the cleaned word data (data/w*.json) to ONE file: .xlsx or .csv, one row per word.
Usage: python3 tools/export_book.py <out.xlsx|out.csv> [data_dir]
Columns are named so the file can be re-imported in the app (单词 / 音标 / 词性 / 释义 / 英文 / 例句 / 例句翻译);
the other columns are for reading."""
import csv, glob, json, os, sys

def fx_line(W):
    fx = W.get('fx')
    if not fx:
        return ''
    g = {k: v for k, v in fx}
    w = W['w']
    if '复数' in g:
        return f"{w}; pl. {g['复数']}"
    fs = g.get('阴性单数')
    if not fs:
        return ''
    t = g.get('阳性单数', w) + (f" ({g['阳性单数（元音前）']})" if '阳性单数（元音前）' in g else '') + ', ' + ('e' if fs == w + 'e' else fs)
    mp = g.get('阳性复数')
    reg = w if w[-1:] in 'sxz' else w + 's'
    if mp and mp != reg:
        t += f'; pl. {mp}'
    return t

def row(W):
    meanings, examples, ex1 = [], [], None
    n = 0
    for b in W['blocks']:
        head = b['pos'] + (f" ({b['lead']})" if b.get('lead') else '')
        meanings.append(head) if head else None
        for s in b['senses']:
            n += 1
            z = (s.get('lead') + ' ' if s.get('lead') else '') + s['zh']
            meanings.append(f'{n}. {z}')
            exs = s.get('xs') or ([s['x'] + ([1] if s.get('ai') else [])] if s.get('x') else [])
            for e in exs:
                fr, zh = e[0], e[1]
                examples.append(f"{n}. {fr} — {zh}" + (' [AI生成]' if len(e) > 2 else ''))
                if ex1 is None and len(e) < 3:
                    ex1 = (fr, zh)
    ex1 = ex1 or (W['blocks'][0]['senses'][0].get('x') if W['blocks'] and W['blocks'][0]['senses'] else None) or ('', '')
    rel = W.get('rel') or {}
    c = W.get('conj')
    conj = ' / '.join(f"{r[0]} {r[1]}{r[2]}" for r in c['rows']) if c else ''
    return {
        'id': W['id'], '单词': W['w'], '音标': W.get('ipa', ''),
        '词性': ' '.join(dict.fromkeys(b['pos'] for b in W['blocks'] if b['pos'])),
        '阴阳性·单复数': fx_line(W), '英文': W.get('en', ''),
        '释义': '\n'.join(meanings),
        '释义例句': '\n'.join(examples),
        '例句': ex1[0], '例句翻译': ex1[1],
        '常见用法': '\n'.join(f'{a} — {b}' for a, b in W.get('usage') or []),
        '更多例句': '\n'.join(f'{a} — {b}' for a, b in W.get('exs') or []),
        '固定搭配': '\n'.join(f"{x[0]} — {x[1]}" + (' *' if len(x) > 2 and x[2] else '') for x in W.get('cx') or []),
        '直陈式现在时': conj, '动词变化': ('词干变化：' + c['note']) if c and c.get('note') else '',
        '过去分词': (c.get('pp') or [''])[0] if c else '', '现在分词': (c.get('ppr') or [''])[0] if c else '',
        '同根词': '; '.join(f'{a} {b}' for a, b in rel.get('fam', [])),
        '近义词': ', '.join(rel.get('syn', [])), '反义词': ', '.join(rel.get('ant', [])),
        '联想': '; '.join(f'{a} {b}' for a, b in rel.get('assoc', [])),
        '助记': rel.get('mn', ''), '词根': rel.get('root', ''),
    }

def main(out, data='data'):
    words = {}
    for f in glob.glob(os.path.join(data, 'w*.json')):
        words.update(json.load(open(f, encoding='utf-8')))
    meta = json.load(open(os.path.join(data, 'meta.json')))
    rows = [row(words[str(i)]) for i in meta['ids'] if str(i) in words]
    cols = list(rows[0])
    if out.lower().endswith('.csv'):
        with open(out, 'w', encoding='utf-8-sig', newline='') as fh:   # BOM so Excel opens Chinese correctly
            w = csv.DictWriter(fh, cols); w.writeheader(); w.writerows(rows)
    else:
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font
        wb = Workbook(); ws = wb.active; ws.title = '词书'
        ws.append(cols)
        for r in rows:
            ws.append([r[c] for c in cols])
        width = {'id': 7, '单词': 16, '音标': 14, '词性': 10, '阴阳性·单复数': 18, '英文': 24, '释义': 40, '释义例句': 60, '例句': 36, '例句翻译': 26}
        for i, c in enumerate(cols, 1):
            L = ws.cell(1, i).column_letter
            ws.column_dimensions[L].width = width.get(c, 28)
            ws.cell(1, i).font = Font(bold=True)
        for line in ws.iter_rows(min_row=2):
            for cell in line:
                cell.alignment = Alignment(wrap_text=True, vertical='top')
        ws.freeze_panes = 'C2'
        wb.save(out)
    print(len(rows), 'words →', out)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'data')
