"""Parse the public-domain tarot books into per-card source data.

Usage: python3 parse_pd.py pkt.txt mathers.txt ouspensky.txt out.json
  pkt.txt       Waite, The Pictorial Key to the Tarot (1910), sacred-texts.com edition, via pdftotext
  mathers.txt   S. L. MacGregor Mathers, The Tarot (1888), via pdftotext
  ouspensky.txt P. D. Ouspensky, The Symbolism of the Tarot (1913), via pdftotext
"""
import json, re, sys
RANKS = ['Ace','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Page','Knight','Queen','King']
SUITS = ['Wands','Cups','Swords','Pentacles']
MAJORS = ['The Fool','The Magician','The High Priestess','The Empress','The Emperor','The Hierophant','The Lovers',
          'The Chariot','Strength','The Hermit','Wheel of Fortune','Justice','The Hanged Man','Death','Temperance',
          'The Devil','The Tower','The Star','The Moon','The Sun','Judgement','The World']

def cid_minor(rank, suit): return f'{suit.lower()}-{rank.lower()}'
def clean(t):
    t = t.replace('\f', '\n')
    t = re.sub(r'(?<=[a-z])-\n(?=[a-z])', '', t)
    t = re.sub(r'\s*\n\s*', ' ', t)
    t = t.replace('{infinity symbol}', '∞').replace('--', '—')
    return re.sub(r'\s+', ' ', t).strip()

out = {}
def put(cid, src, **kw):
    out.setdefault(cid, {}).setdefault(src, {}).update({k: v for k, v in kw.items() if v})

# ---------- Waite, Pictorial Key ----------
pkt = open(sys.argv[1], encoding='utf-8').read().replace('\f', '\n')
pkt = re.sub(r'Div[ia]natory\s+Meanings:', 'Divinatory Meanings:', pkt)
pkt = re.sub(r'Re-?\s*versed:', 'Reversed:', pkt)
pages = {}
for m in re.finditer(r'sacred-texts Waite Index Previous Next\n(.*?)\nhttp://www\.sacred-texts\.com/tarot/(pkt[a-z0-9]+)\.htm[^\n]*', pkt, re.S):
    body, code = m.group(1), m.group(2)
    body = re.sub(r'\nhttp://www\.sacred-texts\.com[^\n]*\n.*?sacred-texts Waite Index Previous Next\n', '\n', body, flags=re.S)
    pages[code] = pages.get(code, '') + '\n' + body
SU = {'wa': 'Wands', 'cu': 'Cups', 'sw': 'Swords', 'pe': 'Pentacles'}
RK = {'ac': 'Ace', '02': 'Two', '03': 'Three', '04': 'Four', '05': 'Five', '06': 'Six', '07': 'Seven', '08': 'Eight',
      '09': 'Nine', '10': 'Ten', 'pa': 'Page', 'kn': 'Knight', 'qu': 'Queen', 'ki': 'King'}
for code, body in pages.items():
    m = re.match(r'pkt(wa|cu|sw|pe)(ac|\d\d|pa|kn|qu|ki)$', code)
    if m:
        suit, rank = SU[m.group(1)], RK[m.group(2)]
        b = re.sub(r'^\s*(THE SUIT OF [A-Z]+\s*\n)?\s*(' + rank + r'|[A-Z][a-z]+)\s*\n', '', body.strip() + '\n', count=1)
        desc, _, rest = b.partition('Divinatory Meanings:')
        up, _, rev = rest.partition('Reversed:')
        put(cid_minor(rank, suit), 'waite', desc=clean(desc), up=clean(up), rev=clean(rev))
    m = re.match(r'pktar(\d\d)$', code)
    if m:
        n = int(m.group(1))
        b = re.sub(r'^\s*(Zero|[IVXL]+)\s*\n[^\n]*\n', '', body.strip() + '\n', count=1)
        put(f'major-{n}', 'waite', desc=clean(b))
# Greater Arcana divinatory meanings
def section(start, end):
    t = pkt.split(start, 1)[1].split(end, 1)[0]
    t = re.sub(r'\nhttp://www\.sacred-texts\.com[^\n]*', '\n', t)
    t = re.sub(r'\n3\.[34] [^\n]*\n', '\n', t)
    return re.sub(r'\nsacred-texts Waite Index Previous Next\n', '\n', t)
g = section('§ 3 THE GREATER ARCANA AND THEIR DIVINATORY', '§ 4 SOME ADDITIONAL')
names = {'THE MAGICIAN':1,'THE HIGH PRIESTESS':2,'THE EMPRESS':3,'THE EMPEROR':4,'THE HIEROPHANT':5,'THE LOVERS':6,'THE CHARIOT':7,
         'FORTITUDE':8,'THE HERMIT':9,'WHEEL OF FORTUNE':10,'JUSTICE':11,'THE HANGED MAN':12,'DEATH':13,'TEMPERANCE':14,'THE DEVIL':15,
         'THE TOWER':16,'THE STAR':17,'THE MOON':18,'THE SUN':19,'THE LAST JUDGMENT':20,'THE FOOL':0,'THE WORLD':21}
parts = re.split(r'(?:\n|^)(?:\d+|ZERO)\. (' + '|'.join(map(re.escape, names)) + r')\.\s*[—-]+', g)
for i in range(1, len(parts) - 1, 2):
    txt = parts[i + 1].split('It will be seen that')[0]
    up, _, rev = txt.partition('Reversed:')
    put(f'major-{names[parts[i]]}', 'waite', up=clean(up), rev=clean(rev))
# Additional meanings of the Lesser Arcana
a = section('§ 4 SOME ADDITIONAL MEANINGS OF THE LESSER ARCANA', '§ 5')
suit = None
RKW = {'King':'King','Queen':'Queen','Knight':'Knight','Page':'Page','Ten':'Ten','Nine':'Nine','Eight':'Eight','Seven':'Seven',
       'Six':'Six','Five':'Five','Four':'Four','Three':'Three','Two':'Two','Ace':'Ace'}
for m in re.finditer(r'(?:(WANDS|Wands|CUPS|Cups|SWORDS|Swords|PENTACLES|Pentacles)\.\s*)?\b(King|Queen|Knight|Page|Ten|Nine|Eight|Seven|Six|Five|Four|Three|Two|Ace)\.\s*[—-]+(.*?)(?=(?:\b(?:WANDS|Wands|CUPS|Cups|SWORDS|Swords|PENTACLES|Pentacles)\.\s*)?\b(?:King|Queen|Knight|Page|Ten|Nine|Eight|Seven|Six|Five|Four|Three|Two|Ace)\.\s*[—-]|$)', a, re.S):
    if m.group(1): suit = m.group(1).title()
    if not suit: continue
    txt = m.group(3)
    up, _, rev = txt.partition('Reversed:')
    put(cid_minor(m.group(2), suit), 'waite', extra_up=clean(up), extra_rev=clean(rev))

# ---------- Mathers, The Tarot (1888) ----------
mt = open(sys.argv[2], encoding='utf-8').read().replace('\f', '\n')
body = mt.split('\nMEANINGS OF THE CARDS\n', 1)[1]
body = re.sub(r'\n\s*(MEANINGS OF THE CARDS|THE TAROT \(MACGREGOR MATHERS\)|\d+)\s*\n', '\n', body)
MRANK = {'King':'King','Queen':'Queen','Knight':'Knight','Knave':'Page','Ten':'Ten','Nine':'Nine','Eight':'Eight','Seven':'Seven',
         'Six':'Six','Five':'Five','Four':'Four','Three':'Three','Deuce':'Two','Two':'Two','Ace':'Ace'}
MSUIT = {'Sceptres':'Wands','Cups':'Cups','Swords':'Swords','Pentacles':'Pentacles'}
head = re.compile(r'\n\s*(?:Key (\d+) [–-] [^\n]*(?:\n(?!\s*\n)[^\n]*)?|(' + '|'.join(MRANK) + r') of (Sceptres|Cups|Swords|Pentacles))\s*\n')
hs = list(head.finditer(body))
for i, h in enumerate(hs):
    seg = body[h.end(): hs[i + 1].start() if i + 1 < len(hs) else len(body)]
    seg = seg.split('\nTHE ')[0] if i + 1 == len(hs) else seg
    seg = re.sub(r'\n\s*(Reversed|Meaning:)\s*\n', '\n', seg)
    seg = clean(seg)
    if 'Reversed Meaning:' in seg:
        up, rev = seg.split('Reversed Meaning:', 1)
    else:
        up, _, rev = seg.rpartition(';') if ';' in seg else (seg, '', '')
    up = up.strip().rstrip(';').strip(); rev = rev.strip()
    rev = rev.replace('Reversed Meaning:', '').strip()
    if h.group(1):
        n = int(h.group(1)); cid = f'major-{ {8: 11, 11: 8}.get(n, n)}'
    else:
        cid = cid_minor(MRANK[h.group(2)], MSUIT[h.group(3)])
    if out.get(cid, {}).get('mathers', {}).get('up'):
        continue  # later chapter = notes on card combinations, not the meanings list
    if 'Meaning:' in up and not rev:  # 'Reversed' label displaced by a page break
        up, _, rev = up.partition('Meaning:')
    put(cid, 'mathers', up=up.strip().rstrip(';,').strip(), rev=rev.strip())
# Mathers' symbolism of each key (Majors) + names table
sym = mt.split('\nSYMBOLISM OF EACH OF THE KEYS\n', 1)[1].split('\nMEANINGS OF THE CARDS\n', 1)[0]
sym = re.sub(r'\n\s*(SYMBOLISM OF EACH OF THE KEYS|THE TAROT \(MACGREGOR MATHERS\)|\d+)\s*\n', '\n', sym)
SYMN = [(1,'The Juggler or Magician'),(2,'The High Priestess, or Female Pope'),(3,'The Empress'),(4,'The Emperor'),(5,'The Hierophant or Pope'),
        (6,'The Lovers'),(7,'The Chariot'),(8,'Justice'),(9,'The Hermit'),(10,'The Wheel of Fortune'),(11,'Strength or Fortitude'),
        (12,'The Hanged Man'),(13,'Death'),(14,'Temperance'),(15,'The Devil'),(16,'The Lightning-struck Tower'),(17,'The Star'),
        (18,'The Moon'),(19,'The Sun'),(20,'The Last Judgment'),(0,'The Foolish Man'),(21,'The Universe')]
# Mathers numbers Justice 8 and Strength 11; the RWS/book order is Strength 8, Justice 11
RWS = {8: 11, 11: 8}
pat = re.compile(r'\n\s*(\d+)\.\s+(' + '|'.join(re.escape(n) for _, n in SYMN) + r')\.?\s')
hs = list(pat.finditer('\n' + sym))
s2 = '\n' + sym
for i, h in enumerate(hs):
    seg = s2[h.end(): hs[i + 1].start() if i + 1 < len(hs) else len(s2)]
    n = int(h.group(1)); n = RWS.get(n, n)
    put(f'major-{n}', 'mathers', desc=clean(seg).split(' The 22 trumps')[0])
TABLE = {1:('Il Bagatto','Le Bateleur','Aleph'),2:('La Papessa','La Papesse','Beth'),3:("L'Imperatrice","L'Impératrice",'Gimel'),
 4:("L'Imperatore","L'Empereur",'Daleth'),5:('Il Papa','Le Pape','He'),6:('Gli Amanti',"L'Amoureux",'Vau'),7:('Il Carro','Le Chariot','Zain'),
 11:('La Giustizia','La Justice','Cheth'),9:("L'Eremita","L'Ermite",'Teth'),10:('Rota di Fortuna','La Roue de Fortune','Yod'),
 8:('La Forza','La Force','Kaph'),12:('Il Penduto','Le Pendu','Lamed'),13:('Il Morte','La Mort','Mem'),14:('La Temperanza','La Tempérance','Nun'),
 15:('Il Diavolo','Le Diable','Samech'),16:('La Torre','La Maison-Dieu','Ayin'),17:('Le Stelle',"L'Étoile",'Pe'),18:('La Luna','La Lune','Tzaddi'),
 19:('Il Sole','Le Soleil','Qoph'),20:("L'Angelo",'Le Jugement','Resh'),0:('Il Matto','Le Fou','Shin'),21:('Il Mondo','Le Monde','Tau')}
for n, (it, fr, he) in TABLE.items():
    put(f'major-{n}', 'mathers', italian=it, french=fr, hebrew=he)

# ---------- Ouspensky, Symbolism of the Tarot ----------
ou = open(sys.argv[3], encoding='utf-8').read().replace('\f', '\n')
ON = {'The Magician':1,'The Fool':0,'The High Priestess':2,'The World':21,'The Empress':3,'Judgment':20,'The Emperor':4,'The Sun':19,
      'The Chariot':7,'The Moon':18,'The Lovers':6,'The Star':17,'The Hierophant':5,'The Tower':16,'Power':8,'The Devil':15,
      'The Hermit':9,'Time \\(Temperance\\)':14,'The Wheel Of Chance':10,'Death':13,'Justice':11,'The Hanged Man':12}
start = [m.start() for m in re.finditer(r'\nCard 1\. The Magician\n', ou)][-1]
body = ou[start:]
hs = list(re.finditer(r'\nCard (\d+)\. (' + '|'.join(ON) + r')\s*\n', body))
for i, h in enumerate(hs):
    seg = body[h.end(): hs[i + 1].start() if i + 1 < len(hs) else len(body)]
    seg = re.sub(r'\n\s*\d+\s*\n', '\n', seg)
    name = h.group(2)
    n = next(v for k, v in ON.items() if re.fullmatch(k, name))
    put(f'major-{n}', 'ouspensky', text=clean(seg))

# Manual fixes where pdftotext scrambled line order (checked against the PDF)
FIX = {('major-12', 'mathers'): dict(up='Self-sacrifice, Sacrifice, Devotion, Bound', rev='Selfishness, Unbound, Partial sacrifice.'),
       ('pentacles-four', 'mathers'): dict(up='Pleasure, Gaiety, Enjoyment, Satisfaction', rev='Obstacles, Hindrances.'),
       # the next chapter's opening sentence ran on / the last word wrapped
       ('pentacles-ace', 'mathers'): dict(rev='Purse of Gold, Money, Gain, Help, Profit, Riches.'),
       ('pentacles-three', 'mathers'): dict(rev='Children, Sons, Daughters, Youths, Commencement.')}
for (cid, src), v in FIX.items(): out[cid][src].update(v)
if 'extra_rev' in out.get('pentacles-ace', {}).get('waite', {}):
    out['pentacles-ace']['waite']['extra_rev'] = out['pentacles-ace']['waite']['extra_rev'].split(' It will be observed')[0]
# tidy leftovers from page headers
for cid, srcs in out.items():
    for src, v in srcs.items():
        for k, t in list(v.items()):
            t = re.sub(r'THE TAROT \(MACGREGOR MATHERS\)|SYMBOLISM OF EACH OF THE KEYS|MEANINGS OF THE CARDS', ' ', t)
            t = re.sub(r'[;,]?\s*Meaning:\s*$', '', t.strip())
            if src == 'mathers' and k == 'rev': t = re.sub(r'^(Reversed\s*)?(Meaning:\s*)?', '', t.strip())
            if src == 'waite' and k == 'desc':
                t = re.sub(r'^(WANDS|CUPS|SWORDS|PENTACLES)\s+(Ace|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Page|Knight|Queen|King)\s+', '', t)
                t = re.sub(r'^0 ZERO The Fool\s+', '', t)
            v[k] = re.sub(r'\s+', ' ', t).strip()
json.dump(out, open(sys.argv[4], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
# report
ids = [f'major-{i}' for i in range(22)] + [cid_minor(r, s) for s in SUITS for r in RANKS]
for src, need in [('waite', ['desc', 'up', 'rev']), ('mathers', ['up', 'rev']), ('ouspensky', ['text'])]:
    miss = [(i, k) for i in ids for k in need if (src != 'ouspensky' or i.startswith('major')) and not out.get(i, {}).get(src, {}).get(k)]
    print(src, 'missing:', miss[:12], len(miss))
print('waite extra:', sum(1 for i in ids if out.get(i, {}).get('waite', {}).get('extra_up')), 'mathers desc:', sum(1 for i in ids if out.get(i, {}).get('mathers', {}).get('desc')))
