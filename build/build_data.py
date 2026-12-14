"""Turn cards_raw.json into app/data.js used by the simulator."""
import json, re, sys, os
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
    out_cards.append(oc)

data = dict(source='Benebell Wen, Holistic Tarot: An Integrative Approach to Using Tarot for Personal Growth (North Atlantic Books, 2015) — Ch. 5, 8 & 9',
            cards=out_cards, suits=suits)
os.makedirs(os.path.join(here, '..', 'app'), exist_ok=True)
with open(os.path.join(here, '..', 'app', 'data.js'), 'w', encoding='utf-8') as f:
    f.write('window.TAROT_DATA = ' + json.dumps(data, ensure_ascii=False) + ';\n')
tot_u = sum(len(c['bank_upright']) for c in out_cards); tot_r = sum(len(c['bank_reversed']) for c in out_cards)
print('sentences: upright', tot_u, 'reversed', tot_r)
thin = [(c['name'], len(c['bank_upright']), len(c['bank_reversed'])) for c in out_cards if len(c['bank_reversed']) < 3 or len(c['bank_upright']) < 3]
print('thin banks:', thin)
