"""Fill senses that have no example with AI-written ones from ai_examples.tsv.
Each filled sense gets x=[fr, zh] and ai=1 (shown with an "AI生成" tag).
Run after build_data.py (it calls this at the end), or alone: python3 tools/merge_ai_examples.py data"""
import glob, json, os, sys

def run(out):
    tsv = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ai_examples.tsv')
    ex = {}
    for line in open(tsv, encoding='utf-8'):
        if line.startswith('#') or not line.strip():
            continue
        k, fr, zh = line.rstrip('\n').split('\t')
        ex[k] = [fr, zh]
    n = miss = 0
    for f in sorted(glob.glob(os.path.join(out, 'w*.json'))):
        d = json.load(open(f, encoding='utf-8'))
        for wid, W in d.items():
            for bi, b in enumerate(W['blocks']):
                for si, s in enumerate(b['senses']):
                    k = '%s.%d.%d' % (W['id'], bi, si)
                    if k in ex and not s.get('x'):
                        s['x'] = ex[k]; s['ai'] = 1; n += 1
        json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('AI examples merged', n, 'of', len(ex))
    return n

if __name__ == '__main__':
    run(sys.argv[1] if len(sys.argv) > 1 else 'data')
