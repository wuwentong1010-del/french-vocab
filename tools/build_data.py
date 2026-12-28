"""Build app data from the 4 word-book CSVs.
Usage: python3 -I build_data.py <zh.csv> <ex.csv> <rel.csv> <en.csv> <outdir>
"""
import csv, json, re, sys, os, random, logging
logging.disable(50)

zh_p, ex_p, rel_p, en_p, out = sys.argv[1:6]
os.makedirs(out, exist_ok=True)

def load(p):
    return {int(r[0]): r for r in list(csv.reader(open(p, encoding='utf-8-sig')))[1:]}
ZH, EX, REL, EN = load(zh_p), load(ex_p), load(rel_p), load(en_p)

CJK = r'一-鿿㐀-䶿'
NOISE = [
    r'w\s*w\s*w\s*\.[\s\S]{0,40}?版\s*权\s*所\s*有',
    r'法\s*语\s*助\s*手(\s*版\s*权\s*所\s*有)?',
    r'版\s*权\s*所\s*有',
    r'动词变位提示：\S+可能是动词\S+的变位形式',
    r'声明：以上例句[\s\S]*$',
    r'&nbsp;?',
]
def clean(s):
    for n in NOISE:
        s = re.sub(n, ' ', s)
    s = s.replace('　', ' ')
    return re.sub(r'\s+', ' ', s).strip()

def cjk_tight(s):
    # remove spaces between CJK chars / CJK punctuation ("通 风" -> "通风")
    s = re.sub(r'(?<=[%s，。；：、！？）》」』])\s+(?=[%s（《「『])' % (CJK, CJK), '', s)
    s = re.sub(r'(?<=[%s])\s+(?=[，。；：、！？）])' % CJK, '', s)
    s = re.sub(r'(?<=[，。；：、（])\s+', '', s)
    return s.strip()

# ---------- POS parsing ----------
POS_RE = re.compile(
    r'(?:(?<=\s)|^|(?<=—))'
    r'((?:se |s\'|s’)[a-zàâçéèêëîïôûùüÿœ]+\s)?'
    r'((?:a|adj|pron|art|n|v|num)\.(?:\s?(?:indéf|déf|num|card|ord|inv|poss|dém|pers|rel|interr|pr|pl|sing|qualif|aux|dir|indir|ind|impers|m|f|t|i|p)\.){1,4}(?=\s)|'
    r'v\.\s?t\.\s?indir\.?|v\.\s?pr\.\s?impers\.?|v\.\s?t\.?|v\.\s?i\.?|v\.\s?pr\.?|v\.\s?impers\.?|v\.'
    r'|n\.\s?m\.?\s?,\s?n\.\s?f\.?|n\.\s?m\.?\s?pl\.?|n\.\s?f\.?\s?pl\.?|n\.\s?m\.?\s?inv\.?|n\.\s?f\.?\s?inv\.?|n\.\s?m\.?|n\.\s?f\.?|n\.'
    r'|a\.\s?inv\.?|adj\.\s?inv\.?|a\.|adj\.|adv\.|prép\.|conj\.|interj\.|pron\.|num\.|art\.)'
    r'(?=\s*(?:\d|[%s（(\[〈【①-⑳⑴-⒇《［]|$))' % CJK)

POS2 = re.compile(r"(?<=\s)()(n\.\s?[mf]\.|v\.\s?pr\.|v\.\s?i\.|v\.\s?t\.)(?=\s+[a-zà-ÿœ'])")

def norm_pos(p):
    p = re.sub(r'\s', '', p)
    if not p.endswith('.'):
        p += '.'
    p = p.replace('adj.', 'a.') if p.startswith('adj.') else p
    p = {'v.t.dir.': 'v.t.', 'v.t.ind.': 'v.t.indir.', 'n.m.sing.': 'n.m.', 'v.rp.': 'v.pr.'}.get(p, p)
    if re.match(r'n\.m\.?,n\.f\.?', p):
        p = 'n.m., n.f.'
    return p

POS_LABEL = {
    'v.t.': '及物动词', 'v.i.': '不及物动词', 'v.pr.': '代词式动词', 'v.t.indir.': '间接及物动词',
    'v.impers.': '无人称动词', 'v.': '动词', 'n.m.': '阳性名词', 'n.f.': '阴性名词', 'n.': '名词',
    'n.m.pl.': '阳性复数名词', 'n.f.pl.': '阴性复数名词', 'n.m.inv.': '阳性名词（不变）', 'n.f.inv.': '阴性名词（不变）',
    'n.m., n.f.': '阳性 / 阴性名词', 'a.': '形容词', 'a.inv.': '不变形容词', 'adv.': '副词', 'prép.': '介词',
    'conj.': '连词', 'interj.': '感叹词', 'pron.': '代词', 'num.': '数词', 'art.': '冠词', 'v.pr.impers.': '代词式无人称动词',
}

POS_PART = {'loc': '短语', 'indéf': '泛指', 'déf': '定', 'num': '数', 'card': '基数', 'ord': '序数', 'poss': '主有',
            'dém': '指示', 'pers': '人称', 'rel': '关系', 'interr': '疑问', 'pr': '专有', 'qualif': '品质', 'aux': '助'}
POS_HEAD = {'a': '形容词', 'adj': '形容词', 'pron': '代词', 'art': '冠词', 'n': '名词', 'v': '动词', 'num': '数词', 'adv': '副词',
            'prép': '介词', 'conj': '连词', 'interj': '感叹词', 'impers': '无人称'}
def pos_label(pos):
    if pos in POS_LABEL:
        return POS_LABEL[pos]
    parts = [x for x in pos.split('.') if x]
    if parts and parts[0] == 'loc' and len(parts) > 1:
        return POS_HEAD.get(parts[1], '') + '短语' + ''.join(POS_PART.get(x, '') for x in parts[2:] if x in ('indéf',))
    if not parts or parts[0] not in POS_HEAD:
        return ''
    mods = ''.join(POS_PART.get(x, '') for x in parts[1:])
    tail = '（不变）' if 'inv' in parts else ''
    g = '阳性' if 'm' in parts[1:] else '阴性' if 'f' in parts[1:] else ''
    if parts[0] == 'a' and 'num' in parts and ('card' in parts or 'ord' in parts):
        return ('基数' if 'card' in parts else '序数') + '形容词' + tail
    return g + mods + POS_HEAD[parts[0]] + ('（复数）' if 'pl' in parts else '') + tail

LAT = r"A-Za-zÀ-ÖØ-öø-ÿœŒæÆ"
def split_pairs(text):
    """Split 'fr zh fr zh' text into (fr, zh) pairs."""
    pairs = []
    # protect brackets that would cut a pair: a French alternative "siège avant [arrière] d'une automobile"
    # and a Chinese note holding French "审判官 [与magistrat debout (检察官)相对]"
    keep = []
    def hold(m):
        keep.append(m.group(0)); return chr(0xF0000 + len(keep) - 1)
    text = re.sub(r"(?<=[%s] )\[[%s' ]+\](?= ?[%s])" % (LAT, LAT, LAT), lambda m: '\u2039' + m.group(0)[1:-1] + '\u203a', text)
    text = re.sub(r"[\[［](?=[%s])[^\]］]*[%s][^\]］]*[\]］]" % (CJK, LAT), hold, text)
    back = lambda t: re.sub('[\U000F0000-\U000FFFFF]', lambda m: keep[ord(m.group(0)) - 0xF0000], t).replace('\u2039', '[').replace('\u203a', ']')
    # tokens: french run starts with latin letter; chinese run starts with CJK or bracketed tag
    pat = re.compile(r"([%s][%s0-9'’\-,;:.!?«»\"()/~…\u2039\u203a\s]*?)\s*((?:[\[〈【（(][^\]〉】）)]{0,12}[\]〉】）)]\s*)*[%s][^%s]*)" % (LAT, LAT, CJK, LAT))
    for m in pat.finditer(text):
        fr = back(m.group(1).strip(' ,;:'))
        zh = back(m.group(2).strip())
        zh = re.split(r'\s\d{1,2}\.\s', ' ' + zh)[0].strip() if re.search(r'\s\d{1,2}\.\s', zh) else zh
        if len(fr) >= 2 and '~' not in fr:
            pairs.append((fr, cjk_tight(zh).rstrip('：: ')))
    # "面拖的 —" : a "—" that only separates the next part of speech
    pairs = [(f, re.sub(r'\s*—\s*$', '', z)) for f, z in pairs]
    # "又陡又窄的楼梯 [用作appos.]" : a usage label that introduces the NEXT example → move it there
    for i in range(len(pairs) - 1):
        m = re.search(r'\s*(\[用作[^\]]*\])\s*$', pairs[i][1])
        if m and m.start() > 0:
            pairs[i] = (pairs[i][0], pairs[i][1][:m.start()])
            pairs[i + 1] = (pairs[i + 1][0], m.group(1) + ' ' + pairs[i + 1][1])
    return pairs

GAP = re.compile(r'(?<=[%s）\]】〉]) +(?=[%s\[〈【（(])' % (CJK, CJK))
DOMAIN = '地质|建|建筑|乐|音|医|医学|化|化学|数|数学|宗|军|军事|物|物理|法|法律|商|机|机械|电|农|植|植物|动|动物|史|哲|语|语言|海|航海|航空|纺|纺织|印|印刷|体|经|经济|天|天文|计|铁路|冶|矿|建|艺|戏|剧|生|生物|解|动物学|植物学'
def split_glued(c):
    """A sense with no number can follow an example's translation after a bare space
    ("prendre une ruelle … 穿小巷…弯路 床壁或两张床之间的空隙"). Split there, so it becomes
    its own sense, when an example came before and the new part reads like a meaning."""
    out, start = [], 0
    for m in GAP.finditer(c):
        before = c[start:m.start()]
        if not re.search('[%s]{2}' % LAT, before):
            continue
        depth = sum(before.count(o) for o in '[〈【（(') - sum(before.count(o) for o in ']〉】）)')
        tail = re.split('[%s]' % LAT, before)[-1]
        tail = re.sub(r'[\[〈【（(][^\]〉】）)]*[\]〉】）)]', '', tail)   # "[推定] 继承人": the bracket is part of this translation
        if len(re.findall('[%s]' % CJK, tail)) < 2:   # the translation before the gap is too short to be one
            continue
        if depth > 0:
            continue
        nxt = re.split('[%s~]' % LAT, c[m.end():], maxsplit=1)[0].strip()
        if re.fullmatch(r'[\[〈【（(][^\]〉】）)]*[\]〉】）)]', nxt):   # just a note on the translation: "联盟节 [1790年…]"
            continue
        b0 = re.match(r'^[\[〈【（(]([^\]〉】）)]*)[\]〉】）)]', nxt)
        if b0 and not re.fullmatch(DOMAIN, b0.group(1)):   # "[人名]…", "[缩写为…]", "[某事]…": a note, not a new meaning
            continue
        if re.search(r'[（(][^）)]*[）)]$', nxt) and re.search(r'[。.]', nxt) or nxt.startswith(('的', '式', '用法')):
            continue
        # a meaning reads like a list ("非宗教的, 世俗的") or is long; a short phrase is more likely the rest of the translation ("[寒冷] 引起的颤抖")
        if not re.search(r'[，,；;]', nxt) and len(re.findall('[%s]' % CJK, nxt)) < 8:
            continue
        if len(re.findall('[%s]' % CJK, nxt)) < 3 or re.search(r'[。！？!?]$', nxt) or nxt.startswith('常见用法'):
            continue
        out.append(c[start:m.start()].strip()); start = m.end()
    out.append(c[start:].strip())
    return [o for o in out if o]

def parse_senses(body):
    """body after POS marker -> list of senses {zh, ex:[(fr,zh)]}"""
    body = body.strip()
    # sequential numbering 1. 2. ...
    parts, n, pos = [], 1, 0
    idxs = []
    while True:
        m = re.compile(r'(?:(?:^|(?<=\s)|(?<=[%s。；;]))%d(?:\.|、|\s)(?=\s*[^\d])|(?:^|(?<=\s))%d(?=[%s（(〈【\[]))' % (CJK, n, n, CJK)).search(body, pos)
        if not m:
            break
        idxs.append(m)
        pos = m.end(); n += 1
    if not idxs:
        chunks = [body]
    else:
        chunks = []
        if idxs[0].start() > 0 and body[:idxs[0].start()].strip():
            pre = body[:idxs[0].start()].strip()
            chunks.append(pre)
        for i, m in enumerate(idxs):
            end = idxs[i + 1].start() if i + 1 < len(idxs) else len(body)
            chunks.append(body[m.end():end].strip())
    chunks = [p for c in chunks for p in split_glued(c)]
    senses = []
    for c in chunks:
        if not c:
            continue
        # meaning: up to '：' / ':' after CJK, else up to first latin word outside brackets
        mm = re.match(r'^(.*?[%s）\]】〉][^：:]*?)[：:]\s*(.*)$' % CJK, c)
        if mm and re.search('[%s]' % CJK, mm.group(1)) and len(mm.group(1)) < 80:
            mean, rest = mm.group(1), mm.group(2)
        else:
            m2 = re.search(r"(?<![\[〈【（(])\s(?=[%s]{1,}[%s'’ ]*[%s ]*)" % (LAT, LAT, LAT), c)
            # first latin token not inside leading brackets
            k = None
            depth = 0
            for i, ch in enumerate(c):
                if ch in '[〈【（(':
                    depth += 1
                elif ch in ']〉】）)':
                    depth = max(0, depth - 1)
                elif depth == 0 and re.match('[%s]' % LAT, ch) and i > 0 and re.search('[%s]' % CJK, c[:i]):
                    k = i; break
            if k is None:
                mean, rest = c, ''
            else:
                mean, rest = c[:k], c[k:]
        mean = re.sub(r'^\d+\s*', '', cjk_tight(mean.strip(' ;；,，—')).rstrip(' —'))
        if not re.search('[%s]' % CJK, mean) or re.match(r"[%s]" % LAT, c):
            # sense starting with a french phrase, e.g. "se prendre à (+inf.) 开始..."
            pr = split_pairs(c)
            if pr:
                fr, z = pr[0]
                senses.append({'zh': z.split('：')[0].strip(), 'lead': fr, 'ex': [p for p in pr[1:]]})
                continue
            if not re.search('[%s]' % CJK, mean):
                continue
        senses.append({'zh': mean, 'ex': split_pairs(rest) if rest else []})
    # drop fragments that are notes, not meanings: "[缩写为OVNI]", "的特殊利益", "类似的有", "性数不变"
    def junk(z):
        core = re.sub(r'[\[〈【（(][^\]〉】）)]*[\]〉】）)]', '', z).strip(' ;；,，。—')
        return (not re.search('[%s]' % CJK, core) or core.startswith('的')
                or re.search(r'类似的有|类似单词|^感叹词$|^\[人名\]', z)
                or re.match(r'^\s*[\[［]?\s*(?:古变位|仅用第三人称|助动词用)', z))
    for x in senses:
        x['zh'] = re.sub(r'^性数不变\s*', '', x['zh'])
    kept = [x for x in senses if x.get('lead') or x.get('ex') or not junk(x['zh'])]
    return kept or senses

LOC = re.compile(r"(?:(?<=[\s。！？])|^)([%s'’][^。！？%s\d]*?)\s*(loc\.\s?(?:[a-zé]+\.\s?){1,3})(?=\s*(?:\d|[%s（(\[〈【①-⑳]|$))" % (LAT, CJK, CJK))
class Mk:
    def __init__(self, a, b, lead, pos):
        self.a, self.b, self.g = a, b, (None, lead, pos)
    def start(self): return self.a
    def end(self): return self.b
    def group(self, i): return self.g[i]

# "~" stands for the headword in the dictionary text: "~sec", "chasse aux ~s", "se ~"
TILDE_FIX = {('licencier', '~sec'): 'licenciement sec'}
TILDE_SUF = {'s', 'x', 'e', 'es', 'aux', 'ne', 'nes', 'le', 'les', 'te', 'tes', 'se', 'ses', 'ée', 'ées', 'é', 'és', 'ment'}
def expand_tilde(s, w):
    s = s.replace('～', '~')   # full-width tilde too: "le～Blanc"
    for (hw, a), b in TILDE_FIX.items():
        if hw == w:
            s = s.replace(a, b)
    def rep(m):
        pre, tail = s[:m.start()], m.group(1)
        if re.search(r'(?:pl\.\s?|复数\s?|或\s?|\d\s?|[A-ZÀ-Ý])$', pre) or re.match(r'\s?\d', s[m.end():m.end() + 2]) and not tail:
            return m.group(0)
        if tail in TILDE_SUF:
            if tail == 'aux':
                out = w[:-2] + 'aux' if w.endswith('al') else w[:-3] + 'aux' if w.endswith('ail') else w + 'aux'
            elif tail == 'ment' and w.endswith('er'):
                out = w[:-2] + 'ement'
            elif w.endswith('e') and tail.startswith('e'):
                out = w + tail[1:]
            elif w.endswith('é') and tail.startswith('é'):
                out = w + tail[1:]
            else:
                out = w + tail
        elif tail:
            out = w + ' ' + tail
        else:
            out = w
        if pre and re.match('[%s]' % LAT, pre[-1]) and pre[-1] not in "'’":
            out = ' ' + out
        return out
    return re.sub(r"~([%s]*)" % LAT, rep, s)

# whole-entry rewrites for layouts the parser can't read, e.g. convenir's "(1) + à … 1. 2. (2) + de … 1. 2." sub-groups
RAW_FIX = {'mat': [(r'亚光的', '哑光的')],
    'valet': [(r'\(纸牌中的\) J valet de pique', '(纸牌中的)J，杰克： valet de pique')],
    'as': [(r'\(扑克的\)A un as de carreau', '(扑克的)A，幺点： un as de carreau')],
    'tee-shirt': [(r'\(复数~s\) n\. m T恤衫', 'n. m. 圆领衫，体恤衫')],
    'mars': [(r'M～n\. pr\. m\. ', 'n. pr. m. Mars ')],
    'lors': [(r'adv．', 'adv.')],
    'transaction': [(r'meil-leur', 'meilleur'), (r'2\. \[多用 pl\.\] ', '2. [多用 pl.] 交易 ')],
    'octobre': [(r'eg : Nous sommes en novembre\. .*?1er janvier ', '')],
    'torrent': [(r'〈英〉BT资源', '〈英〉（网络下载的）种子资源，BT资源')],
    'diabète': [(r'【医学】diabète \(sucré\) 糖尿病', '【医学】糖尿病： diabète sucré 糖尿病')],
    'fissure': [(r'n\. f\. 裂缝，', 'n. f. 1. 裂缝，'), (r'攀援而上 \(推论的\)缺点， 弱点， 缺陷， 墨 ', '攀援而上 2. (推论的)缺点， 弱点， 缺陷： '),
                (r'在您的示范中有缺陷', '您的论证中有缺陷')],
    'carrière': [(r'2\. donner carrière à un cheval 纵马奔驰 / donner carrière 〈转义〉放任, 听任, 任其自由 donner carrière à son imagination 任意想象, se donner carrière',
                  '2. donner carrière 〈转义〉放任, 听任, 任其自由： donner carrière à un cheval 纵马奔驰 donner carrière à son imagination 任意想象 se donner carrière')], 'convenir': [
    (r'\(1\)\s*\+\s*à，\s*助动词用\s*avoir\s*1\.', '1. [+ à]'),
    (r'2\.\s*适宜', '2. [+ à] 适宜'),
    (r'\(2\)\s*\+\s*de,\s*助动词用\s*avoir\s*或\s*être\s*1\.\s*同意', '3. [+ de] 同意'),
    (r'2\.\s*约定', '4. [+ de] 约定'),
    (r'v\.\s*impers\.\s*il convient de \(\+ inf\. \), il convient que \(\+ subj\. \)\s*', 'v.impers. 1. [il convient de + inf. / que + subj.] '),
]}
# month and weekday lists written Chinese first ("二月février 三月mars", "星期二Mardi"): turn them into "février 二月"
CAL_LIST = re.compile(r'((?:[一二三四五六七八九十]{1,3}月)|(?:星期[一二三四五六日天]))\s*(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?=[\s，,。]|$)', re.I)
def parse_zh(raw, word):
    for a, b in RAW_FIX.get(word, []):
        raw = re.sub(a, b, raw, count=1)
    # a Chinese note opened with "[" and never closed ("[意即…不会来的。 J'attends…"): close it before the next French sentence
    raw = re.sub(r'\[([^\]\[()（）]*?[\u4e00-\u9fff][^\]\[()（）]*?[。！？])(?=\s+[A-ZÀ-Ý])', r'[\1]', raw)
    raw = raw.replace('星期日Dimanche 前面不用冠词', '星期日Dimanche ')
    raw = CAL_LIST.sub(lambda m: ' %s %s ' % (m.group(2), m.group(1)), raw)
    s = expand_tilde(clean(raw), word)
    usage = []
    if '常见用法' in s:
        s, u = s.split('常见用法', 1)
        usage = split_pairs(u)
    forms = ''
    blocks = []
    s = re.sub(r'^((?:pl\.\s?~?\w*\s+)?)([mf])\.(?:sing\.)?(?=\s)', r'\1n.\2.', s)
    s = re.sub(r'(?:(?<=\s)|^)v([ti])\.(?=\s)', r'v.\1.', s)
    # circled sense numbers "①有用的 ②可用的" / "⑴单一性" → "1. 2."
    if not re.search(r'(?<![\d.])1\.\s', s):   # only when they are the entry's own numbering
        s = re.sub('[①-⑳]', lambda m: ' %d. ' % (ord(m.group(0)) - 0x245F), s)
        s = re.sub('[⑴-⒇]', lambda m: ' %d. ' % (ord(m.group(0)) - 0x2473), s)
    # "a., n." / "a. n." / "adj. et n." / "n. m / adj.": an adjective also used as a noun → one adjective block
    s = re.sub(r'(?:(?<=\s)|^)(a|adj)\.\s*(?:,|et)?\s*n\.(?:\s?[mf]\.?)?(?=\s)', r'\1.', s)
    s = re.sub(r'^n\.\s?m\s?/\s?adj\.', 'a.', s)
    # "pour lors adv. [短语] 当时" / "lors que [连词短语] 当…时": a phrase entry → locution block led by the phrase
    LOCMAP = {'[连词短语]': 'loc.conj.', '[感叹词短语]': 'loc.interj.', '[无人称短语]': 'loc.impers.'}
    def _loc(m):   # leave numbered phrase senses ("14. si ~ que [连词短语]") as they are
        if re.search(r'(?:^|\s)\d+\.\s+[^%s\d]{1,40}$' % CJK, s[:m.start()]):
            return m.group(0)
        return 'loc.%s.' % m.group(1) if m.group(1) else LOCMAP[m.group(0)]
    s = re.sub(r'(?<=\s)(?:(adv|prép|a|conj)\.\s*\[短语\]|\[(?:连词|感叹词|无人称)短语\])', _loc, s)
    ms = list(POS_RE.finditer(s))
    # a gender / verb-type switch followed straight by a French phrase: "n. f. grosse légume 大人物"
    for m2 in POS2.finditer(s):
        if all(m2.start() >= m.end() or m2.end() <= m.start() for m in ms):
            ms.append(m2)
    # locutions: "à même loc.adv. 直接" -> own block led by the phrase
    for m3 in LOC.finditer(s):
        if all(m3.start() >= m.end() or m3.end() <= m.start() for m in ms):
            a, lead = m3.start(), m3.group(1)
            cut = list(re.finditer(r'[.!?»]\s+(?=[%s])' % LAT, lead))
            if cut:  # an untranslated example sentence sits before the phrase
                a += cut[-1].end(); lead = lead[cut[-1].end():]
            ms.append(Mk(a, m3.end(), lead.strip(' ,;'), m3.group(2)))
    ms = [m for m in ms if not any(isinstance(o, Mk) and o.start() < m.start() < o.end() for o in ms)]
    ms.sort(key=lambda m: m.start())
    # keep only markers that are followed by CJK/number quickly (already in lookahead)
    if not ms:
        return {'forms': '', 'blocks': [{'pos': '', 'label': '', 'senses': parse_senses(s)}], 'usage': usage}
    head = s[:ms[0].start()].strip()
    if head and len(head) < 60 and not re.search('[%s]' % CJK, head):
        forms = head.strip(' ,;')
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(s)
        pos = norm_pos(m.group(2))
        lead = (m.group(1) or '').strip()
        body = s[m.end():end]
        senses = parse_senses(body)
        if not senses:
            continue
        b = {'pos': pos, 'label': pos_label(pos), 'senses': senses}
        if isinstance(m, Mk) and lead:
            b['lead'] = lead
        elif lead and lead != word and (lead.startswith('se ') or lead.startswith("s'")):
            b['lead'] = lead
        # merge consecutive identical pos
        blocks.append(b)
    return {'forms': forms, 'blocks': blocks, 'usage': usage}

# ---------- examples (_1924) ----------
def parse_ex(raw):
    s = clean(raw)
    out = []
    for item in re.split(r'(?:^|\s)-\s', s):
        item = item.strip()
        if not item:
            continue
        m = re.match(r'^(.*?[.!?…»"]|[^%s]*?)\s*([〈（(\[]?[%s].*)$' % (CJK, CJK), item)
        if not m:
            continue
        fr, z = m.group(1).strip(), cjk_tight(m.group(2))
        if re.search('[%s]' % CJK, fr) or len(fr) < 4:
            continue
        out.append((fr, z))
    return out

# ---------- related (_1925) ----------
LABELS = ['助记', '词根', '词源', '派生', '联想词', '联想', '用法', '名词变化', '形容词变化', '动词变化', '副词变化', '近义词', '反义词', '记忆', '其他']
def parse_rel(raw):
    s = clean(raw)
    pat = re.compile('(%s)' % '|'.join(sorted(LABELS, key=len, reverse=True)))
    parts = pat.split(s)
    d = {}
    for i in range(1, len(parts), 2):
        k, v = parts[i], parts[i + 1].strip()
        d.setdefault(k, '')
        d[k] = (d[k] + ' ' + v).strip()
    r = {}
    if d.get('助记') or d.get('记忆'):
        r['mn'] = cjk_tight((d.get('助记') or d.get('记忆')).strip())
    if d.get('词根'):
        r['root'] = cjk_tight(d['词根'])
    if d.get('词源'):
        r['ety'] = cjk_tight(d['词源'])
    fam = []
    if d.get('派生'):
        for it in re.split(r'\s-\s|^-\s', ' ' + d['派生']):
            it = it.strip()
            m = re.match(r"^([%s'’\- ,]+?)\s+([a-z]+\.[\s\S]*)$" % LAT, it)
            if m:
                fam.append([m.group(1).strip(' ,'), cjk_tight(m.group(2))[:40]])
    for k in ['名词变化', '形容词变化', '动词变化', '副词变化']:
        if d.get(k):
            for w in re.split(r'[,，;；]\s*', d[k]):
                w = w.strip()
                if w and not any(w == f[0] for f in fam) and len(w) < 30:
                    fam.append([w, {'名词变化': 'n.', '形容词变化': 'a.', '动词变化': 'v.', '副词变化': 'adv.'}[k]])
    if fam:
        r['fam'] = fam[:8]
    def wl(t, n=8):
        t = re.sub(r"\b(se|s')\s*\w+\s*:", ',', t)  # drop "se prendre:" sub labels
        ws = [w.strip(' .:') for w in re.split(r'[,，;；]', t)]
        return [w for w in ws if w and len(w) < 30 and not re.search('[%s]' % CJK, w)][:n]
    if d.get('近义词'):
        r['syn'] = wl(d['近义词'])
    if d.get('反义词'):
        r['ant'] = wl(d['反义词'])
    if d.get('联想词'):
        assoc = []
        for it in d['联想词'].split(';'):
            it = it.strip()
            m = re.match(r"^([%s'’\- ]+?)\s+(.+)$" % LAT, it)
            if m:
                assoc.append([m.group(1).strip(), cjk_tight(m.group(2))[:20]])
        if assoc:
            r['assoc'] = assoc[:6]
    return r

# ---------- english (_1926) ----------
def parse_en(raw):
    s = clean(raw)
    s = re.sub(r'\b(masculine|feminine|nautical term|figuratively|familiar|Americanism)\b', ' ', s)
    s = re.sub(r'(?<![A-Za-z])[fm](?![A-Za-z])', ' ', s)
    s = re.sub(r'[.,]?\s+-(?:e|ère|euse|rice|ive|ienne|enne|onne|ne|le|te|se|sse|ée)\b\.?', ' ', s)   # "miller. -ère": leftover feminine ending
    s = re.sub(r'\s+', ' ', s)
    s = re.sub(r'\b(\w+)(?:\s+\1\b)+', r'\1', s)
    s = re.split(r'\s(?:1\.?\s|1 |transitive|intransitive|masculine|feminine|adjective|noun|adverb|verb|plural)', s)[0]
    items = []
    for w in s.split(','):
        w = w.strip(' .;')
        if re.search(r'[A-Za-z]{2,}', w) and w.lower() not in [i.lower() for i in items] and len(w) < 40:
            items.append(w)
    return ', '.join(items[:6])

# ---------- conjugation ----------
from verbecc import CompleteConjugator
CONJ = CompleteConjugator('fr')
ENDINGS = {
    'er': ['e', 'es', 'e', 'ons', 'ez', 'ent'],
    'ir2': ['is', 'is', 'it', 'issons', 'issez', 'issent'],
    're': ['s', 's', '', 'ons', 'ez', 'ent'],
}
PRON = ['je', 'tu', 'il / elle', 'nous', 'vous', 'ils / elles']
def conjugate(word, is_pr_only=False):
    inf = word
    try:
        j = json.loads(CONJ.conjugate(inf).to_json())
    except Exception:
        return None
    tmpl = j['verb'].get('template', '')
    pres = j['moods']['indicatif']['présent']
    want = [('1', 's'), ('2', 's'), ('3', 's'), ('1', 'p'), ('2', 'p'), ('3', 'p')]
    forms = []
    for p, n in want:
        f = next((x['c'][0] for x in pres if x.get('p') == p and x.get('n') == n), None)
        if not f:
            return None
        # strip pronoun
        f = re.sub(r"^(je |j'|tu |il |nous |vous |ils )", '', f)
        forms.append(f)
    group = 3
    if inf.endswith('er') and inf != 'aller':
        group = 1
    elif tmpl == 'fin:ir':
        group = 2
    if inf.endswith('er'):
        base, ends = inf[:-2], ENDINGS['er']
    elif group == 2:
        base, ends = inf[:-2], ENDINGS['ir2']
    elif inf.endswith('re'):
        base, ends = inf[:-2], ENDINGS['re']
    else:
        base, ends = inf[:-2], ENDINGS['re']
    rows, changed = [], False
    plain = lambda x: x.replace('î', 'i').replace('û', 'u')
    for i, f in enumerate(forms):
        e = ends[i]
        # il/elle of -ir/-re/-oir verbs: same stem as je + "t"/"d" (obtien|t, par|t, naî|t, meu|t), or the je stem alone (prend, assied)
        if i == 2 and not e and rows:
            js = rows[0][1]
            if f == js or (f[-1:] in 'td' and len(f) > 1 and plain(f[:-1]) == plain(js)):
                stem, end = (f, '') if f == js else (f[:-1], f[-1])
                hl = 1 if stem != base else 0
                changed = changed or bool(hl)
                rows.append([PRON[i], stem, end, hl]); continue
        if e and f.endswith(e):
            stem, end = f[:-len(e)], e
        else:
            # irregular ending: split at common prefix with base
            k = 0
            while k < min(len(f), len(base)) and f[k] == base[k]:
                k += 1
            stem, end = f[:k] if k else '', f[k:]
            if not stem:
                stem, end = f, ''
            if end:
                changed = True
                rows.append([PRON[i], stem, end, 1]); continue
        hl = 1 if stem != base else 0
        changed = changed or bool(hl)
        rows.append([PRON[i], stem, end, hl])
    part = j['moods'].get('participe', {})
    pp = next((x['c'][0] for x in part.get('participe-passé', []) if x.get('g') == 'm' and x.get('n') == 's'), None)
    ppr = next((x['c'][0] for x in part.get('participe-présent', [])), None)
    out = {'g': group, 'irr': group == 3 or changed, 'rows': rows, 'note': stem_note(base, rows)}
    if inf == 'gésir':   # no real past participle (verbecc returns the il form)
        pp = None
    if pp:
        reg = base + {1: 'é', 2: 'i'}.get(group, 'u')
        out['pp'] = [pp, 0 if pp == reg else 1]
    if ppr:
        nous = forms[3]
        reg = (nous[:-3] if nous.endswith('ons') else base) + 'ant'
        out['ppr'] = [ppr, 0 if ppr == reg else 1]
    return out

def stem_note(base, rows):
    stems = []
    for r in rows:
        if r[1] not in stems:
            stems.append(r[1])
    if len(stems) <= 1:
        return ''
    return ' → '.join(s + '-' for s in stems)

# ---------- assemble ----------
ids = sorted(ZH)
words = []
for i in ids:
    r = ZH[i]
    w, ipa = r[1].strip(), r[2].strip()
    z = parse_zh(r[3], w)
    words.append({'id': i, 'w': w, 'ipa': ipa, **z,
                  'exs': parse_ex(EX[i][3]) if i in EX else [],
                  'rel': parse_rel(REL[i][3]) if i in REL else {},
                  'en': parse_en(EN[i][3]) if i in EN else ''})

# example per sense: inline (shortest <= 70 chars) else best _1924 match by CJK overlap
def terms(zh):
    t = re.sub(r'[\[〈【（(][^\]〉】）)]*[\]〉】）)]', '', zh)
    return [x for x in re.split(r'[，,；;、。\s的]', t) if x]
def is_sentence(fr):
    """a full sentence (not a phrase): capital start or 4+ words, ending with . ! ? …"""
    fr = fr.strip()
    return len(fr.split()) >= 3 and bool(re.search(r'[.!?…]\s*[»"”)]?$', fr)) and (
        bool(re.match(r'^[«"“(—\-\s]*[A-ZÀ-ÝÉÈÊÔÎÇŒ]', fr)) or len(fr.split()) >= 4) or bool(
        re.match(r"^(?:je|j'|tu|il|elle|on|nous|vous|ils|elles|c'|ce|ça|cela) ", fr, re.I) and len(fr.split()) >= 4)

used_total = 0
for W in words:
    stem0 = W['w'][:max(3, len(W['w']) - 3)].lower()
    # a real sentence: 2+ words, not a part-of-speech label, and it uses the word
    pool = [e for e in W['exs'] if len(e[0]) <= 90 and len(e[0].split()) >= 2
            and not re.match(r'^(v|n|a|adj|adv|prép|conj|interj|pron)\.', e[0]) and stem0 in e[0].lower()]
    pool.sort(key=lambda e: len(e[0]))
    used = set()
    stem = W['w'][:max(3, len(W['w']) - 3)].lower()
    def score(e):
        fr = e[0]
        return (0 if is_sentence(fr) else 1, 0 if stem in fr.lower() else 1, 0 if '[' not in e[1] else 1, 0 if len(fr.split()) >= 3 else 1, abs(len(fr) - 35))
    # an "example" whose French side is only a grammar label is a meaning of its own: "pl. 滚球戏" → a sense led by "pl."
    LABEL_ONLY = re.compile(r'^\(?(?:pl|sing|loc\.\s?(?:adv|adj|prép|conj|verb)|adj|adv|a|n|v\.\s?(?:t|i|pr)|au pl|vt|vi)\.?\)?$', re.I)
    for b in W['blocks']:
        newsenses = []
        for s in b['senses']:
            keep, extra = [], []
            for e in s['ex']:
                if LABEL_ONLY.match(e[0].strip()) and re.search('[%s]' % CJK, e[1]):
                    extra.append({'zh': cjk_tight(e[1]).strip(' ;；,，'), 'lead': e[0].strip(), 'ex': []})
                else:
                    keep.append(e)
            s['ex'] = keep
            newsenses.append(s); newsenses.extend(extra)
        b['senses'] = newsenses
    # a writer's name left at the start of a translation: "(Aragon) 战前…（阿拉贡）" → dropped when the translation
    # already names him at the end, otherwise moved there; an abbreviation in capitals ("(OMS)") goes back to the French
    def fix_src(e):
        fr, zh = e
        m = re.match(r"^\s*[(（]([A-ZÀ-Ý][%s .'’\-]{1,30})[)）]\s*(.+)$" % LAT, zh)
        if not m:
            return e
        name, rest = m.group(1).strip(), m.group(2)
        if name.isupper():
            return (fr.rstrip() + ' (' + name + ')', rest)
        return (fr, rest if re.search(r'[（(][^)）]*[)）]\s*[。.!！]?\s*$', rest) else rest + '（' + name + '）')
    for b in W['blocks']:
        for s in b['senses']:
            s['ex'] = [fix_src(tuple(e)) for e in s['ex']]
    senses = [s for b in W['blocks'] for s in b['senses']]
    for s in senses:
        cands, seen = [], set()
        for e in s['ex']:
            fr0 = re.sub(r'^(?:(?:v|n|a|adj|adv|t|i|pr|m|f|dir|ind|indir)\.\s?)+\)?\s*', '', e[0]).strip()
            if 3 <= len(fr0) <= 120 and fr0.lower() not in seen:
                seen.add(fr0.lower()); cands.append((fr0, e[1]))
        s['ex'] = cands
    # a meaning that is only a label ("【医学】", "[喻]") whose real meaning sits in the first example,
    # written as the bare headword: "tirer" / "(la boule) 击中另一球", "Évangile" / "福音…"
    for s in senses:
        if s.get('lead') or not s['ex'] or re.search('[%s]' % CJK, re.sub(r'[\[〈【（(<［][^\]〉】）)>］]*[\]〉】）)>］]', '', s['zh'])):
            continue
        fr, zh = s['ex'][0]
        if fr.lower() != W['w'].lower():
            continue
        m = re.match(r'^\s*[(（]([^)）]*[%s][^)）]*)[)）]\s*(.+)$' % LAT, zh)
        if m:
            s['zh'] = (s['zh'].strip() + m.group(2)).strip(); s['ex'][0] = (fr + ' ' + m.group(1), m.group(2))
        elif re.search('[%s]' % CJK, zh):
            s['zh'] = (s['zh'].strip() + zh).strip(); s['ex'].pop(0)
    # borrow sentences from the ex CSV whose translation shares words with the meaning:
    # first for senses with no example at all, then for senses that only have phrases
    for phase in (0, 1):
        for s in senses:
            if (phase == 0 and s['ex']) or (phase == 1 and (not s['ex'] or any(is_sentence(e[0]) for e in s['ex']))):
                continue
            ts = terms(s['zh'])
            scored = []
            for k, e in enumerate(pool):
                if k in used or (phase == 1 and not is_sentence(e[0])):
                    continue
                sc = sum(1 for t in ts if t and t in e[1])
                if sc:
                    scored.append((-sc, len(e[0]), k))
            if scored:
                scored.sort(); k = scored[0][2]; used.add(k); s['ex'].append(tuple(pool[k])); s['src'] = 'ex'
    for s in senses:
        cands = s.pop('ex')
        best = min(cands, key=score) if cands else None
        s['x'] = list(best) if best else None
        if len(cands) > 1:
            s['xs'] = [list(e) for e in cands]
    W['exs'] = [list(e) for e in pool[:3]]

# near-form words (Levenshtein <= 2, length diff <= 2)
def lev(a, b, mx=2):
    if abs(len(a) - len(b)) > mx:
        return mx + 1
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i] + [0] * len(b)
        lo = cur[0]
        for j, cb in enumerate(b, 1):
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb))
            lo = min(lo, cur[j])
        if lo > mx:
            return mx + 1
        prev = cur
    return prev[-1]
by_len = {}
for W in words:
    by_len.setdefault(len(W['w']), []).append(W)
def first_zh(W):
    for b in W['blocks']:
        for s in b['senses']:
            return s['zh']
    return ''
for W in words:
    near = []
    L = len(W['w'])
    for l in range(L - 1, L + 2):
        for V in by_len.get(l, []):
            if V is W or V['w'].lower() == W['w'].lower():
                continue
            if lev(W['w'].lower(), V['w'].lower(), 2) <= (1 if L <= 5 else 2):
                near.append([V['w'], first_zh(V)[:12], V['id']])
    W['near'] = near[:5]

# conjugation for verbs
nverb = 0
for W in words:
    poss = [b['pos'] for b in W['blocks']]
    if any(p.startswith('v.') for p in poss) and re.search(r'(er|ir|re|oir)$', W['w']) and ' ' not in W['w']:
        c = conjugate(W['w'])
        if c:
            W['conj'] = c; nverb += 1

# ---------- output ----------
CH = 500
index = []
for W in words:
    poss = []
    for b in W['blocks']:
        if b['pos'] and b['pos'] not in poss:
            poss.append(b['pos'])
    index.append([W['id'], W['w'], poss[0] if poss else '', first_zh(W)[:24]])
json.dump(index, open(os.path.join(out, 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
for k in range(0, len(words), CH):
    chunk = {W['id']: W for W in words[k:k + CH]}
    json.dump(chunk, open(os.path.join(out, 'w%02d.json' % (k // CH)), 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({'n': len(words), 'chunk': CH, 'ids': [W['id'] for W in words]}, open(os.path.join(out, 'meta.json'), 'w'))
noblk = sum(1 for W in words if not W['blocks'] or not any(b['senses'] for b in W['blocks']))
nox = sum(1 for W in words for b in W['blocks'] for s in b['senses'] if not s.get('x'))
tot = sum(1 for W in words for b in W['blocks'] for s in b['senses'])
print('words', len(words), 'verbs w/ conj', nverb, 'no senses', noblk, 'senses', tot, 'without example', nox)

# ---------- gender / number special forms (appended pass) ----------
import unicodedata
def strip_acc(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
def apply_suffix(w, suf):
    suf = suf.strip().lstrip('-~').strip()
    if not suf:
        return None
    if len(suf) > 3 and strip_acc(suf[:3]) == strip_acc(w[:3]):
        return suf
    for j in range(len(suf) - 1, 1, -1):
        if strip_acc(w).endswith(strip_acc(suf[:j])):
            return w[:-j] + suf
    if w[-1] in 'fx' and suf[0] in 'vs':
        return w[:-1] + suf
    return w + suf
def plural_of(w, spec):
    spec = spec.strip()
    if spec.startswith('~'):
        s = spec[1:]
        if s == 'aux':
            for e in ('ail', 'al'):
                if w.endswith(e):
                    return w[:-len(e)] + 'aux'
        if s in ('s', 'x', 'es'):
            return w + s
        return apply_suffix(w, s)
    return spec if re.match(r"^[%s'’\- ]+$" % LAT, spec) else None
RAW = {i: clean(r[3]) for i, r in ZH.items()}
cnt = 0
for W in words:
    w = W['w']; f = (W['forms'] or '').strip()
    poss = [b['pos'] for b in W['blocks']]
    is_adj = any(p.startswith('a.') for p in poss)
    is_n = any(p.startswith('n.') for p in poss)
    res = []
    raw = RAW[W['id']][:160]
    if re.search(r'f\.\s*sing\.|m\.\s*pl\.', f):
        for lab, frm in re.findall(r'(f\.\s*sing\.|m\.\s*pl\.|f\.\s*pl\.|m\.\s*sing\.)\s*([%s\'’\-]+)' % LAT, f):
            lab = re.sub(r'\s', '', lab)
            res.append([{'f.sing.': '阴性', 'm.pl.': '阳性复数', 'f.pl.': '阴性复数', 'm.sing.': '阳性'}[lab], frm])
    else:
        fem = None
        m = re.match(r"^([%s'’\- ]+?)\s*,\s*([%s\-~]+)\s*(?:;|$)" % (LAT, LAT), f)
        if m and m.group(1).strip() == w:
            suf = m.group(2)
            fem = apply_suffix(w, suf)
            if fem and fem != w + 'e':
                res.append(['阴性', fem])
        pl = None
        pm = re.search(r'pl\.\s*([~%s][^\s;，,或)\[]*)(?:\s*\[[^\]]*\])?(?:\s*或\s*(~\w+))?' % LAT, f + ' ' + raw[:60])
        cm = re.search(r'[（(]复数\s*([^)）]+)[)）]', raw[:80])
        specs = []
        if pm:
            specs.append(pm.group(1)); 
            if pm.group(2): specs.append(pm.group(2))
        elif cm:
            specs += [s.strip() for s in re.split(r'[,，]', cm.group(1))]
        forms_pl = [x for x in (plural_of(w, s) for s in specs) if x]
        if forms_pl:
            special = any(x != w + 's' for x in forms_pl) or re.search(r'(al|ail|au|eu|ou)$', w)
            if special:
                lab = '阳性复数' if (fem and is_adj) else '复数'
                res.append([lab, ' / '.join(dict.fromkeys(forms_pl))])
        # rule-based when CSV gives nothing
        if not res and not f:
            if is_adj and ' ' not in w:
                for e, r_ in (('eux', 'euse'), ('if', 'ive'), ('ien', 'ienne'), ('el', 'elle'), ('er', 'ère')):
                    if w.endswith(e) and len(w) > len(e) + 2:
                        res.append(['阴性', w[:-len(e)] + r_]); break
            if (is_n or is_adj) and w.endswith('eau'):
                res.append(['复数', w + 'x'])
    MAN = {'beau': [['阴性', 'belle'], ['阳性复数', 'beaux'], ['元音前阳性', 'bel']], 'fou': [['阴性', 'folle'], ['元音前阳性', 'fol']], 'mou': [['阴性', 'molle']],
           'blanc': [['阴性', 'blanche']], 'frais': [['阴性', 'fraîche']], 'sec': [['阴性', 'sèche']], 'long': [['阴性', 'longue']], 'doux': [['阴性', 'douce']],
           'faux': [['阴性', 'fausse']], 'roux': [['阴性', 'rousse']], 'gentil': [['阴性', 'gentille']], 'gros': [['阴性', 'grosse']], 'bas': [['阴性', 'basse']],
           'gras': [['阴性', 'grasse']], 'épais': [['阴性', 'épaisse']], 'public': [['阴性', 'publique']], 'grec': [['阴性', 'grecque']], 'favori': [['阴性', 'favorite']],
           'malin': [['阴性', 'maligne']], 'bénin': [['阴性', 'bénigne']], 'œil': [['复数', 'yeux']], 'ciel': [['复数', 'cieux / ciels']], 'aïeul': [['复数', 'aïeux / aïeuls']],
           'franc': [['阴性', 'franche']], 'jumeau': [['阴性', 'jumelle'], ['阳性复数', 'jumeaux']], 'copain': [['阴性', 'copine']], 'turc': [['阴性', 'turque']], 'frais': [['阴性', 'fraîche']]}
    if w in MAN and (is_adj or is_n):
        res = [list(r) for r in MAN[w]]
    if res:
        W['infl'] = res; cnt += 1
for k in range(0, len(words), CH):
    chunk = {W['id']: W for W in words[k:k + CH]}
    json.dump(chunk, open(os.path.join(out, 'w%02d.json' % (k // CH)), 'w'), ensure_ascii=False, separators=(',', ':'))
print('words with special gender/number forms', cnt)

# ---------- verb constructions ----------
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from constr import extract as _cx
from constr_extra import EXTRA
nc = 0
for W in words:
    if not any(b['pos'].startswith('v.') for b in W['blocks']):
        continue
    got = _cx(W['w'], ZH[W['id']][3])
    got = [c for c in got if re.search(r"\b(à|de|d'|sur|pour|avec|contre|en|par|dans|chez|vers|que)\b|\+ inf", c[0])]
    ex = [[c[0], c[1], 1] for c in EXTRA.get(W['w'], [])]
    # extra (curated) first, then CSV-only patterns not already covered by the same preposition
    def key(c):
        m = re.search(r"\b(à|de|sur|pour|avec|contre|en|par|que)\b|\+ inf", c)
        return (c.startswith(('se ', "s'")), m.group(0) if m else '')
    keys = {key(c[0]) for c in ex}
    res = ex + [[c[0], c[1], 0] for c in got if key(c[0]) not in keys]
    if res:
        W['cx'] = res[:6]; nc += 1
for k in range(0, len(words), CH):
    chunk = {W['id']: W for W in words[k:k + CH]}
    json.dump(chunk, open(os.path.join(out, 'w%02d.json' % (k // CH)), 'w'), ensure_ascii=False, separators=(',', ':'))
print('verbs with constructions', nc)

import merge_ai_examples
merge_ai_examples.run(out)
import forms
forms.run(out)
import label_meanings
label_meanings.run(out)
