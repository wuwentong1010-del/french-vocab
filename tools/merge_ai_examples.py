"""Fill senses that have no example with AI-written ones from ai_examples.tsv.
Each filled sense gets x=[fr, zh] and ai=1 (shown with an "AI生成" tag).
Run after build_data.py (it calls this at the end), or alone: python3 tools/merge_ai_examples.py data"""
import glob, json, os, re, sys

def norm(z):
    # compare meanings by their Chinese characters only
    return ''.join(re.findall('[\u4e00-\u9fff]', z or ''))

def same(a, b):
    a, b = norm(a), norm(b)
    return bool(a) and bool(b) and (a == b or (min(len(a), len(b)) >= 3 and (a.startswith(b) or b.startswith(a))))


def run(out):
    tsv = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ai_examples.tsv')
    ex = {}
    for line in open(tsv, encoding='utf-8'):
        if line.startswith('#') or not line.strip():
            continue
        k, fr, zh, mean = (line.rstrip('\n').split('\t') + [''])[:4]
        ex[k] = [fr, zh, mean]
    byid = {}
    for k, v in ex.items():
        byid.setdefault(k.split('.')[0], {})[k] = v
    n = miss = 0
    for f in sorted(glob.glob(os.path.join(out, 'w*.json'))):
        d = json.load(open(f, encoding='utf-8'))
        for wid, W in d.items():
            mine = {k: v for k, v in byid.get(str(W['id']), {}).items()}
            used = set()
            for bi, b in enumerate(W['blocks']):
                for si, s in enumerate(b['senses']):
                    if s.get('x'):
                        continue
                    # match by meaning text first (indices can move when the parser changes), then by position
                    k = next((k for k, v in mine.items() if same(v[2], s['zh']) and k not in used), None)
                    if k is None:
                        k0 = '%s.%d.%d' % (W['id'], bi, si)
                        if k0 in mine and k0 not in used and not mine[k0][2]:
                            k = k0
                    if k:
                        used.add(k); s['x'] = mine[k][:2]; s['ai'] = 1; n += 1
        json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('AI examples merged', n, 'of', len(ex))
    return n

if __name__ == '__main__':
    run(sys.argv[1] if len(sys.argv) > 1 else 'data')
