"""Turn the CSV 'forms' note (e.g. "orphelin, e", "nasal, ale; pl.~aux") into a full
gender/number table W.fx = [[label, form], ...] shown as its own section on the card.
Labels: 阳性单数 / 阴性单数 / 阳性复数 / 阴性复数, or 单数 / 复数 for plural-only notes.
Run after build_data.py (it calls this at the end), or alone: python3 tools/forms.py data"""
import glob, json, os, re, sys

MANUAL = {
    'mou': [['阳性单数', 'mou'], ['阳性单数（元音前）', 'mol'], ['阴性单数', 'molle'], ['阳性复数', 'mous'], ['阴性复数', 'molles']],
    'vieux': [['阳性单数', 'vieux'], ['阳性单数（元音前）', 'vieil'], ['阴性单数', 'vieille'], ['阳性复数', 'vieux'], ['阴性复数', 'vieilles']],
    'nouveau': [['阳性单数', 'nouveau'], ['阳性单数（元音前）', 'nouvel'], ['阴性单数', 'nouvelle'], ['阳性复数', 'nouveaux'], ['阴性复数', 'nouvelles']],
    'beau': [['阳性单数', 'beau'], ['阳性单数（元音前）', 'bel'], ['阴性单数', 'belle'], ['阳性复数', 'beaux'], ['阴性复数', 'belles']],
    'fou': [['阳性单数', 'fou'], ['阳性单数（元音前）', 'fol'], ['阴性单数', 'folle'], ['阳性复数', 'fous'], ['阴性复数', 'folles']],
    'laïque': [['阳性单数', 'laïque / laïc'], ['阴性单数', 'laïque'], ['阳性复数', 'laïques / laïcs'], ['阴性复数', 'laïques']],
    'médecin': [['阳性单数', 'médecin'], ['阴性单数', 'médecin / femme médecin'], ['阳性复数', 'médecins']],
    'sec': [['阳性单数', 'sec'], ['阴性单数', 'sèche'], ['阳性复数', 'secs'], ['阴性复数', 'sèches']],
    'cathédrale': None, 'au-dessous': None,
}
FEM_ENDINGS = [  # (word ending, note ending, cut, add)
    ('teur', 'trice', 4, 'trice'), ('deur', 'drice', 4, 'drice'), ('eur', 'euse', 3, 'euse'), ('eur', 'se', 1, 'se'),
    ('eux', 'se', 1, 'se'), ('eux', 'euse', 3, 'euse'), ('x', 'sse', 1, 'sse'), ('x', 'se', 1, 'se'),
    ('ier', 'ière', 3, 'ière'), ('er', 'ère', 2, 'ère'), ('ier', 'ère', 2, 'ère'), ('et', 'ète', 2, 'ète'),
    ('f', 've', 1, 've'), ('f', 'ive', 1, 've'), ('if', 'ive', 2, 'ive'), ('et', 'ette', 2, 'ette'), ('en', 'enne', 2, 'enne'), ('s', 'se', 0, 'se'), ('x', 'ce', 1, 'ce'),
    ('eau', 'elle', 3, 'elle'), ('el', 'elle', 2, 'elle'), ('on', 'onne', 2, 'onne'), ('s', 'ce', 1, 'ce'),
    ('gu', 'uë', 1, 'uë'), ('in', 'gne', 1, 'gne'), ('c', 'che', 0, 'he'), ('ès', 'esse', 2, 'esse'), ('al', 'ale', 0, 'e'),
]

def fem(w, e):
    e = e.strip().lstrip('-').strip()
    if not e:
        return None
    if len(e) > 3 and e[:2].lower() == w[:2].lower():   # whole word given: basse, copine, brève…
        return e
    if e == 'phétesse':
        return 'prophétesse'
    for we, ne, cut, add in FEM_ENDINGS:
        if w.endswith(we) and e == ne:
            return (w[:-cut] if cut else w) + add
    if e in ('e', 'le', 'ne', 'te', 'sse', 'que', 'ue', 'ine', 'ë'):
        return w + e
    return None

def pl(x):
    if not x or x.endswith(('s', 'x', 'z')):
        return x
    if x.endswith(('eau', 'eu')):
        return x + 'x'
    return x + 's'

def table(W):
    w, f = W['w'], (W.get('forms') or '').strip()
    if w in MANUAL:
        return MANUAL[w]
    if not f or f == w:
        return None
    if f.startswith('pl.'):
        p = f[3:].strip()
        return [['单数', w], ['复数', p]] if p and p != w else None
    head, _, rest = f.partition(',')
    if not rest:
        return None
    rest = re.sub(r'\b(a|adj|loc)\.( et)?$', '', rest.strip()).strip()
    rest = re.sub(r'\s+' + re.escape(head.strip()) + r'.*$', '', rest, flags=re.I).strip()  # "e intact, e"
    mpl = None
    m = re.search(r'(?:;|\()\s*pl\.\s*(.+?)\)?$', rest)
    if m:
        p = m.group(1).strip()
        rest = rest[:m.start()].strip()
        if p.startswith('~'):
            p = p[1:]
            mpl = w[:-2] + 'aux' if p == 'aux' else (w + 'x' if p == 'eaux' else w + p)
        else:
            mpl = p
    parts = [p.strip() for p in rest.split(',') if p.strip()]
    if len(parts) == 1 and '(' in parts[0]:       # "-e(aux)"
        a, b = parts[0].split('(', 1); parts = [a, b.rstrip(')')]
    if not parts:
        return None
    if len(parts) == 1 and (parts[0] == 'x' or parts[0] == w + 'x'):   # plural only: lieu, x / chou, choux
        return [['单数', w], ['复数', w + 'x']]
    f1 = fem(w, parts[0])
    if not f1:
        return None
    for p in parts[1:]:
        p = p.lstrip('-')
        if p == 'aux':
            mpl = w[:-2] + 'aux'
    if not mpl and w.endswith('al'):
        mpl = w[:-2] + 'aux'
    mpl = mpl or pl(w)
    return [['阳性单数', w], ['阴性单数', f1], ['阳性复数', mpl], ['阴性复数', pl(f1)]]

def run(out):
    n = 0
    for fn in sorted(glob.glob(os.path.join(out, 'w*.json'))):
        d = json.load(open(fn, encoding='utf-8'))
        for W in d.values():
            t = table(W)
            if t:
                W['fx'] = t; n += 1
            else:
                W.pop('fx', None)
        json.dump(d, open(fn, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('gender/number tables', n)

if __name__ == '__main__':
    run(sys.argv[1] if len(sys.argv) > 1 else 'data')
