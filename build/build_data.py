"""Turn cards_raw.json into app/data.js used by the simulator."""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
here = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(here, 'cards_raw.json'), encoding='utf-8'))
cards, suits = d['cards'], d['suits']

# Chapter 5 elemental table for the Major Arcana (Judgement: Fire per Case, or Water per the Scorpio school)
MAJOR_ELEMENT = {0:'Air',1:'Earth',2:'Water',3:'Earth',4:'Fire',5:'Earth',6:'Air',7:'Water',8:'Fire',9:'Earth',
  10:'Fire',11:'Air',12:'Water',13:'Water',14:'Fire',15:'Earth',16:'Fire',17:'Air',18:'Water',19:'Fire',20:'Fire or Water',21:'Earth'}
SUIT_ELEMENT = {'Wands':'Fire','Cups':'Water','Swords':'Air','Pentacles':'Earth'}
POLARITY = {'Fire':'Yang','Air':'Yang','Water':'Yin','Earth':'Yin'}
MAJOR_NUMBERS = {0:'eight',1:'one or four',2:'two',3:'three or six'}

ALL_NAMES = []
for c in cards:
    ALL_NAMES.append(c['name'])
MAJOR_CORE = {  # how the figure is referred to in running text
 'The Fool':['Fool'],'The Magician':['Magician','magician','magus'],'The High Priestess':['High Priestess','Priestess','priestess'],
 'The Empress':['Empress','empress'],'The Emperor':['Emperor','emperor'],'The Hierophant':['Hierophant','hierophant'],
 'The Lovers':['Lovers'],'The Chariot':['Chariot','charioteer'],'Strength':['Strength'],'The Hermit':['Hermit','hermit'],
 'Wheel of Fortune':['Wheel of Fortune','Wheel'],'Justice':['Justice'],'The Hanged Man':['Hanged Man','hanged man'],
 'Death':['Death'],'Temperance':['Temperance'],'The Devil':['Devil'],'The Tower':['Tower'],'The Star':['Star'],
 'The Moon':['Moon'],'The Sun':['Sun'],'Judgement':['Judgement','Judgment'],'The World':['World'],
}

def split_sentences(text):
    text = re.sub(r'\b(e\.g|i\.e|eg|etc|vs|St|Mr|Mrs|Dr)\.', lambda m: m.group(0).replace('.', '§'), text)
    parts = re.split(r'(?<=[\.\?!])[”"’]?\s+(?=[A-Z“"])', text)
    return [p.replace('§', '.').strip() for p in parts if p.strip()]

def mask(sentence, card):
    s = sentence
    s = re.sub(r'Key \d+:?\s*', '', s)
    s = s.replace(card['name'], '[this card]')
    if card['arcana'] == 'Major':
        for alias in sorted(MAJOR_CORE[card['name']], key=len, reverse=True):
            s = re.sub(r'\b[Tt]he ' + re.escape(alias) + r'\b', '[this card]', s)
            s = re.sub(r'\b' + re.escape(alias) + r'\b', '[this card]', s)
    s = re.sub(r'\[this card\](?: card)+', '[this card]', s)
    s = re.sub(r'\bThe \[this card\]', '[This card]', s)
    s = re.sub(r'\bthe \[this card\]', '[this card]', s)
    s = re.sub(r'(^|[\.\?!]\s+)\[this card\]', lambda m: m.group(1) + '[This card]', s)
    return s

OTHER_REF = re.compile(r'\b(Ace|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Page|Knight|Queen|King)s? of (Wands|Cups|Swords|Pentacles)\b|\bKey \d+|\b(The )?(Fool|Magician|High Priestess|Empress|Emperor|Hierophant|Lovers|Chariot|Hermit|Wheel of Fortune|Hanged Man|Devil|Tower|Temperance|Judgement)\b')
MEANING = re.compile(r'Seeker|indicat|suggest|signif|represent|\\bmean|warn|omen|advis|caution|denote|reflect|refer', re.I)
ORIENT = re.compile(r'revers|upright|invert|upside', re.I)

def sentence_bank(card, section):
    out = []
    for p in card[section]:
        for i, s in enumerate(split_sentences(p)):
            out.append(s)
    bank = []
    for i, s in enumerate(out):
        if not (45 <= len(s) <= 420): continue
        if re.match(r'^(Compare|Contrast|Note|See|Recall|Also,? compare)', s): continue
        m = mask(s, card)
        if OTHER_REF.search(m): continue          # mentions some other card → ambiguous
        if 'Seeker' not in s and 'card' not in s.lower() and i > 3 and len(s) < 70: continue
        bank.append(dict(t=m, core=i < 3, orient=bool(ORIENT.search(s)), m=bool(MEANING.search(s))))
    return bank

# ---------- public-domain classics (parse_pd.py → pd_sources.json) ----------
PD = json.load(open(os.path.join(here, 'pd_sources.json'), encoding='utf-8'))
ALIASES = {  # other names the classic authors use for the Majors
 'The Fool': ['Foolish Man', 'Fool', 'Il Matto', 'Le Fou'], 'The Magician': ['Magician', 'Magus', 'Juggler', 'Bateleur', 'Bagatto'],
 'The High Priestess': ['High Priestess', 'Priestess', 'Female Pope', 'Pope Joan', 'Papesse', 'Papessa'],
 'The Empress': ['Empress', 'Impératrice', 'Imperatrice'], 'The Emperor': ['Emperor', 'Empereur', 'Imperatore'],
 'The Hierophant': ['Hierophant', 'High Priest', 'Pope', 'Le Pape', 'Il Papa'], 'The Lovers': ['Lovers', 'Amoureux', 'Amanti'],
 'The Chariot': ['Chariot', 'Charioteer', 'Carro'], 'Strength': ['Strength', 'Fortitude', 'Power', 'La Force', 'La Forza'],
 'The Hermit': ['Hermit', 'Ermite', 'Eremita'], 'Wheel of Fortune': ['Wheel of Fortune', 'Wheel of Chance', 'Wheel', 'Roue de Fortune', 'Rota di Fortuna'],
 'Justice': ['Justice', 'Themis', 'Giustizia'], 'The Hanged Man': ['Hanged Man', 'Pendu', 'Penduto'], 'Death': ['Death', 'La Mort', 'Il Morte'],
 'Temperance': ['Temperance', 'Time', 'Temperanza', 'Tempérance'], 'The Devil': ['Devil', 'Diable', 'Diavolo'],
 'The Tower': ['Lightning-struck Tower', 'Tower', 'Maison-Dieu', 'Torre'], 'The Star': ['Star', "L'Étoile", 'Stelle'],
 'The Moon': ['Moon', 'La Lune', 'La Luna'], 'The Sun': ['Sun', 'Soleil', 'Il Sole'],
 'Judgement': ['Last Judgment', 'Last Judgement', 'Judgment', 'Judgement', 'Jugement', 'Angelo'], 'The World': ['World', 'Universe', 'Monde', 'Mondo'],
}
RANK_ALIAS = {'Page': ['Page', 'Knave'], 'Two': ['Two', 'Deuce']}
SUIT_ALIAS = {'Wands': ['Wands', 'Sceptres', 'Staves'], 'Pentacles': ['Pentacles', 'Coins']}

def mask_classic(t, c):
    if c['arcana'] == 'Major':
        for a in sorted(ALIASES[c['name']], key=len, reverse=True):
            t = re.sub(r"\b(?:[Tt]he |[Tt]his )?(?:Great )?" + re.escape(a) + r"\b", '[this card]', t)
    else:
        for r in RANK_ALIAS.get(c['rank'], [c['rank']]):
            for su in SUIT_ALIAS.get(c['suit'], [c['suit']]):
                t = re.sub(r'\b(?:[Tt]he )?' + r + r's? of ' + su + r'\b', '[this card]', t)
    t = re.sub(r'\[this card\](?:\s+card)+', '[this card]', t)
    return re.sub(r'(^|[\.\?!“"]\s*)\[this card\]', lambda m: m.group(1) + '[This card]', t)

def trim(t, limit=260):
    if len(t) <= limit: return t
    cut = t[:limit]
    for sep in ['. ', '; ']:
        i = cut.rfind(sep)
        if i > limit * 0.45: return cut[:i + 1].rstrip(';') + ('' if sep == '. ' else '…')
    return cut[:cut.rfind(' ')] + '…'

CLASSIC_OTHER = re.compile(OTHER_REF.pattern + r'|\b(Justice|Strength|Fortitude|Death|Star|Moon|Sun|World|Juggler|Magus|Priestess|Pope|Last Judgment|Universe|Knave|Sceptres|Deuce)\b|\bcard (?:No\.? ?)?\d+|\bnumbered \w+')

def clean_list(t):
    # drop list items that were only the card's own name (e.g. Mathers: "Strength, Might, Force, Power")
    parts = [p.strip() for p in re.split(r',\s*', t)]
    keep = [p for p in parts if not re.fullmatch(r'\[[Tt]his card\]\.?', p)]
    out = ', '.join(keep).strip()
    if out and out[0].islower(): out = out[0].upper() + out[1:]
    return re.sub(r'\[[Tt]his card\]', '____', out)

def windows(text, c, minlen=110, maxlen=420):
    out = []
    sents = split_sentences(text)
    i = 0
    while i < len(sents):
        w = sents[i]; j = i + 1
        while len(w) < minlen and j < len(sents): w += ' ' + sents[j]; j += 1
        if minlen <= len(w) <= maxlen:
            m = mask_classic(w, c)
            if not CLASSIC_OTHER.search(m): out.append(m)  # skip passages naming another card
        i = j
    return out

out_cards = []
for c in cards:
    el = MAJOR_ELEMENT[c['number']] if c['arcana'] == 'Major' else SUIT_ELEMENT[c['suit']]
    first = lambda sec: ' '.join(split_sentences(' '.join(c[sec]))[:2])
    oc = dict(c)
    oc['element'] = el
    oc['polarity'] = POLARITY.get(el, 'Yang (Fire) / Yin (Water)')
    if c['arcana'] == 'Major' and c['number'] in MAJOR_NUMBERS: oc['numbers'] = MAJOR_NUMBERS[c['number']]
    oc['summary_upright'] = first('upright')
    oc['summary_reversed'] = first('reversed')
    oc['img_masked'] = mask(c['imagery'], c)
    oc['bank_upright'] = sentence_bank(c, 'upright')
    oc['bank_reversed'] = sentence_bank(c, 'reversed')
    oc['court'] = c['rank'] in ('Page', 'Knight', 'Queen', 'King')
    pd = PD.get(c['id'], {})
    oc['classic'] = pd
    cb = []  # classic passage bank: s = source, k = kind
    w, m, o = pd.get('waite', {}), pd.get('mathers', {}), pd.get('ouspensky', {})
    if w.get('desc'):
        for t in (windows(w['desc'], c)[:4] if c['arcana'] == 'Major' else windows(w['desc'], c, 45, 420)[:2]): cb.append(dict(s='waite', k='desc', t=t))
    if m.get('desc'): cb.append(dict(s='mathers', k='desc', t=trim(mask_classic(m['desc'], c), 420)))
    if o.get('text'):
        for t in windows(o['text'], c, 140, 460): cb.append(dict(s='ouspensky', k='vision', t=t))
    oc['cbank'] = [x for x in cb if not re.search(r'\b(Ace|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Page|Knave|Knight|Queen|King)s? of (Wands|Cups|Swords|Pentacles|Sceptres)\b', x['t'])]
    oc['cmean'] = {src: {k: clean_list(trim(mask_classic(pd[src][k], c))) for k in ('up', 'rev', 'extra_up', 'extra_rev') if pd.get(src, {}).get(k)} for src in ('waite', 'mathers') if src in pd}
    out_cards.append(oc)

# ---------- Wen's Compare / Contrast notes → card pairs ----------
NAME_RE = []
for c in out_cards:
    n = c['name']
    alts = [re.escape(n)]
    if c['arcana'] == 'Major':
        alts += [r'Key %d\b' % c['number']]
        if n.startswith('The '): alts.append(re.escape(n[4:]) + r'\b(?! of)')
    NAME_RE.append((c['id'], re.compile(r'\b(?:' + '|'.join(alts) + r')')))
pairs = []
for c in out_cards:
    for orient, key in (('u', 'upright'), ('r', 'reversed')):
        for p in c[key]:
            for part in re.split(r' (?=(?:Compare|Contrast):)', p):
                mm = re.match(r'(Compare|Contrast):\s*', part)
                if not mm: continue
                body = part[mm.end():]
                sents = split_sentences(body)
                text = ''
                for i, snt in enumerate(sents):
                    if i >= 2 and (len(text) > 260 or not any(r.search(snt) for _, r in NAME_RE)): break
                    text = (text + ' ' + snt).strip()
                    if len(text) > 520: break
                hits = []
                for cid, r in NAME_RE:
                    m2 = r.search(text)
                    if m2 and cid != c['id']: hits.append((m2.start(), cid))
                if not hits: continue
                other = min(hits)[1]
                pairs.append(dict(a=c['id'], b=other, kind=mm.group(1), o=orient, t=text))
print('compare pairs', len(pairs))
import patterns as PT
patterns_data = dict(suit_sig=PT.SUIT_SIG, major_sig=PT.MAJOR_SIG, spreads=PT.SPREADS, general=PT.GENERAL, numbers=PT.NUMBERS, court_general=PT.COURT_GENERAL, courts=PT.COURTS)

data = dict(pairs=pairs, patterns=patterns_data, books={
  'wen': 'Benebell Wen, Holistic Tarot (2015)',
  'waite': 'A. E. Waite, The Pictorial Key to the Tarot (1910)',
  'mathers': 'S. L. MacGregor Mathers, The Tarot (1888)',
  'ouspensky': 'P. D. Ouspensky, The Symbolism of the Tarot (1913)'},
  source='Benebell Wen, Holistic Tarot: An Integrative Approach to Using Tarot for Personal Growth (North Atlantic Books, 2015) — Ch. 5, 8 & 9',
            cards=out_cards, suits=suits)
os.makedirs(os.path.join(here, '..', 'app'), exist_ok=True)
with open(os.path.join(here, '..', 'app', 'data.js'), 'w', encoding='utf-8') as f:
    f.write('window.TAROT_DATA = ' + json.dumps(data, ensure_ascii=False) + ';\n')
print('classic passages', sum(len(c['cbank']) for c in out_cards), 'by source', {k: sum(1 for c in out_cards for x in c['cbank'] if x['s']==k) for k in ['waite','mathers','ouspensky']})
tot_u = sum(len(c['bank_upright']) for c in out_cards); tot_r = sum(len(c['bank_reversed']) for c in out_cards)
print('sentences: upright', tot_u, 'reversed', tot_r)
thin = [(c['name'], len(c['bank_upright']), len(c['bank_reversed'])) for c in out_cards if len(c['bank_reversed']) < 3 or len(c['bank_upright']) < 3]
print('thin banks:', thin)
