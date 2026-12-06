import re, csv, json, sys, unicodedata
sys.path.insert(0, '/tmp/build')
CJK = r'一-鿿'
LAT = r"A-Za-zÀ-ÖØ-öø-ÿœŒæÆ"
NOISE = [r'w\s*w\s*w\s*\.[\s\S]{0,40}?版\s*权\s*所\s*有', r'法\s*语\s*助\s*手(\s*版\s*权\s*所\s*有)?', r'版\s*权\s*所\s*有', r'动词变位提示：\S+可能是动词\S+的变位形式']
def clean(s):
    for n in NOISE: s = re.sub(n, ' ', s)
    return re.sub(r'\s+', ' ', s).strip()
def tight(s):
    s = re.sub(r'(?<=[%s，。；：、）])\s+(?=[%s（])' % (CJK, CJK), '', s)
    return re.sub(r'(?<=[，；、（])\s+', '', s).strip()
PH = r"(?:qn|qch|qqn|qqch|quelqu'un|quelque chose|\(\s*\+\s*inf\.?\s*\)|\+\s*inf\.?|\(\s*\+\s*subj\.?\s*\)|faire(?: qch)?|inf\.)"
PREP = r"(?:à|de|d'|sur|pour|avec|contre|en|par|dans|chez|vers|entre|que)"
def meaning_after(t):
    t = t.lstrip(' ：:，,')
    t = re.sub(r'^\[[^\]]{1,6}\]', '', t)
    t = re.sub(r'^[（(][0-9０-９]+[)）]\s*', '', t)
    m = re.match(r'^((?:[\[〈【（(][^\]〉】）)]{0,10}[\]〉】）)])?[%s][^：:%s]*)' % (CJK, LAT), t)
    if not m: return None
    z = tight(m.group(1)).rstrip('；;，, ')
    z = re.split(r'\s\d+\.|[（(]\d|[（(][０-９]', z)[0].rstrip('；;，, [')
    return z[:24] if z else None
def extract(w, raw):
    s = clean(raw)
    s = s.split('常见用法')[0]
    out = []
    def add(c, z):
        c = re.sub(r'\s+', ' ', c).strip(' ,;:')
        c = c.replace('qqch', 'qch').replace('qqn', 'qn')
        c = re.sub(r'\(\s*\+\s*inf\.?\s*\)|\+\s*inf\.?', '+ inf.', c)
        c = re.sub(r'\(\s*\+\s*subj\.?\s*\)', '+ subj.', c)
        if z and not any(o[0] == c for o in out):
            out.append([c, z])
    stem = re.escape(w)
    # A) explicit phrases: (se|s') w prep placeholder ... meaning
    pat = re.compile(r"((?:(?:s'en|s'y|se|s')\s?)?%s\s+(?:%s\s+)?%s\s?%s(?:\s+(?:%s\s?)?%s)?)\s*((?:\[[^\]]{1,8}\]\s*)?[%s（(〈【][^%s]{0,40})" % (stem, PH, PREP, PH, PREP, PH, CJK, LAT))
    for m in pat.finditer(s):
        add(m.group(1), meaning_after(m.group(2)))
    # B) markers like "v. t. indir. (+ de)" / "(2)+ de," / "manquer à （1）"
    for m in re.finditer(r'(?:v\.\s?t\.\s?indir\.|\(\d\))\s*\(?\s*\+\s*(à|de|sur|pour|avec|contre|en)\s*\)?[,，]?[^0-9]{0,30}?1\.\s*([^：:]{1,40})', s):
        z = meaning_after(m.group(2))
        if z: add('%s %s…' % (w, m.group(1)), z)
    for m in re.finditer(r'(?<![%s])%s\s+(à|de|sur|pour|avec|contre)\s*[（(]1[)）]\s*([^：:]{1,40})' % (LAT, stem), s):
        z = meaning_after(m.group(2))
        if z: add('%s %s…' % (w, m.group(1)), z)
    return out[:6]
if __name__ == '__main__':
    rows = {r[1]: r for r in list(csv.reader(open('/tmp/data/zh.csv', encoding='utf-8-sig')))[1:]}
    for w in sys.argv[1:]:
        print(w, extract(w, rows[w][3]))
