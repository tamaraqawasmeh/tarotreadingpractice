"""Parse the Cyclopedia (Ch. 9) of Holistic Tarot into structured JSON.
Usage: python3 parse_book.py raw.txt out.json   (raw.txt = `pdftotext book.pdf raw.txt`)"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from keywords import MAJOR, MINOR, RANKS

lines = open(sys.argv[1], encoding='utf-8').read().replace('\f', '\n').split('\n')
START = next(i for i,l in enumerate(lines) if l.strip()=='KEY 0—THE FOOL')
END = next(i for i,l in enumerate(lines) if i>START and l.strip()=='CHAPTER 10')
NUMWORD = {r.upper(): r for r in RANKS}

heads = []
for i in range(START, END):
    s = lines[i].strip()
    m = re.match(r'^KEY (\d+)—(.+)$', s)
    if m: heads.append((i, 'major', int(m.group(1)))); continue
    m = re.match(r'^(ACE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|PAGE|KNIGHT|QUEEN|KING) OF (WANDS|CUPS|SWORDS|PENTACLES)$', s)
    if m: heads.append((i, 'minor', (NUMWORD[m.group(1)], m.group(2).title()))); continue
    m = re.match(r'^SUIT OF (WANDS|CUPS|SWORDS|PENTACLES)$', s)
    if m: heads.append((i, 'suit', m.group(1).title()))
heads.append((END, 'end', None))

TERM = re.compile(r'[\.\?!”"’\)]$')

def clean(t):
    t = re.sub(r'(?<=[a-z])-\n(?=[a-z])', '', t)
    t = re.sub(r'\s*\n\s*', ' ', t)
    t = re.sub(r'(?<=[A-Za-z\.,;:”’"\)\?!])\d{1,3}(?=[\s,\.;:”]|$)', '', t)
    return re.sub(r'\s+', ' ', t).strip()

def blocks(seg):
    out, cur = [], []
    for l in seg:
        if not l.strip():
            if cur: out.append(cur); cur = []
        else: cur.append(l)
    if cur: out.append(cur)
    return ['\n'.join(b) for b in out]

def merge_pagebreaks(bl):
    out = []
    for b in bl:
        if out and not TERM.search(out[-1].strip()):
            out[-1] += '\n' + b
        else: out.append(b)
    return out

segs = []
for k in range(len(heads) - 1):
    i, kind, payload = heads[k]
    segs.append((kind, payload, blocks(lines[i + 1:heads[k + 1][0]])))

desc_for = {}
_f = next(i for i,l in enumerate(lines) if 'Red feather in cap' in l)
desc_for[0] = '\n'.join(blocks(lines[_f:START])[0:1])
bodies = []
for k, (kind, payload, bl) in enumerate(segs):
    if k + 1 < len(segs) and segs[k + 1][0] != 'suit' and bl:
        d = [bl.pop()]
        while kind != 'suit' and bl and not TERM.search(bl[-1].strip()):  # description split across a page
            d.insert(0, bl.pop())
        desc_for[k + 1] = '\n'.join(d)
    bodies.append(bl)

cards, suits = [], {}
for k, (kind, payload, _) in enumerate(segs):
    bl = merge_pagebreaks(bodies[k])
    if kind == 'suit':
        raw = '\n'.join(bodies[k])
        intro, _, table = raw.partition('\nClassical Element')
        table = 'Classical Element' + table
        FIELDS = ['Classical Element','Fundamental Energy','Astrological Signs','Animal Symbolism','Success Factor',
          'Prevailing Character Traits','Personal Issue Attribution','Quality','Season','Cardinal Direction','Moon Phase',
          'Social Hierarchy','Armament','Hebrew Letter','Angel Representative','Gospel','Activating Minerals',
          'Activating Colors','Olfactory Correspondences']
        pat = '(' + '|'.join(re.escape(f).replace('\\ ', r'\s+') for f in FIELDS) + ')'
        pieces = re.split(r'(?:^|\s)' + pat + r'\s', '\n' + table)
        tbl = {re.sub(r'\s+', ' ', pieces[n]): clean(pieces[n+1]) for n in range(1, len(pieces)-1, 2)}
        suits[payload] = dict(intro=clean(intro), table=tbl)
        continue
    txt = '\n\n'.join(bl)
    parts = re.split(r'\n\s*Reversed Meaning\s*\n', '\n' + txt + '\n', maxsplit=1)
    if len(parts) < 2:
        parts = re.split(r'\nReversed Meaning\s*', '\n' + txt + '\n', maxsplit=1)
    up, rev = parts[0], parts[1] if len(parts) > 1 else ''
    if kind == 'major':
        num = payload; name, kup, krev = MAJOR[num]
        card = dict(id=f'major-{num}', arcana='Major', number=num, name=name, suit=None, rank=None)
    else:
        rank, suit = payload
        kup, krev = MINOR[suit][RANKS.index(rank)]
        card = dict(id=f'{suit.lower()}-{rank.lower()}', arcana='Minor', number=RANKS.index(rank) + 1,
                    name=f'{rank} of {suit}', suit=suit, rank=rank)
    para = lambda s: [clean(p) for p in merge_pagebreaks(blocks(s.split('\n'))) if clean(p)]
    img = desc_for.get(k, '')
    card.update(imagery=clean(img), upright=para(up), reversed=para(rev),
                keywords_upright=[x.strip() for x in kup.split(';')],
                keywords_reversed=[x.strip() for x in krev.split(';')])
    cards.append(card)

json.dump(dict(cards=cards, suits=suits), open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(cards), 'cards;', 'suits:', list(suits))
for c in cards:
    print(f"{c['name']:22} img={len(c['imagery']):4} up={sum(map(len,c['upright'])):5} rev={sum(map(len,c['reversed'])):5}")
