"""Senses that _1923 gives only a label ("[转]", "【宗】", "[用作a.]") get a short Chinese meaning after it,
summarised from their own examples (label_meanings.tsv: word, block lead+pos, label, meaning). Runs after the AI-example merge."""
import json, glob, os
def run(out):
    here = os.path.dirname(os.path.abspath(__file__))
    M = {}
    for l in open(os.path.join(here, 'label_meanings.tsv'), encoding='utf-8'):
        c = l.rstrip('\n').split('\t')
        if len(c) == 4:
            M[(c[0], c[1], c[2])] = c[3]
    n = 0
    for f in sorted(glob.glob(os.path.join(out, 'w*.json'))):
        D = json.load(open(f)); ch = False
        for W in D.values():
            for b in W.get('blocks', []):
                for s in b['senses']:
                    m = M.get((W['w'], b.get('lead', '') + b['pos'], s['zh'].strip()))
                    if m:
                        s['zh'] = s['zh'].strip() + ' ' + m; n += 1; ch = True
        if ch:
            json.dump(D, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('label meanings', n, 'of', len(M))
