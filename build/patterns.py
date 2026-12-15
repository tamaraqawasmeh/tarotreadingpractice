"""Number and court-rank patterns from Holistic Tarot (Wen):
chapter 10 "The Significance of Numbers" / "The Significance of Court Cards",
chapter 12 (court cards and the elements), and Appendix F (numerological tables)."""

GENERAL = [
    "Lower numbers, between aces and fours, indicate that the Seeker’s matter is in its early stages of development.",
    "Higher numbers, between sixes and tens, indicate that the matter has progressed for quite some time in the Seeker’s life, but certain issues or concerns are cropping up, demanding the Seeker’s diligence.",
    "A prevalence of fives indicates uncertainty, possible unexpected changes, and other shifts to come.",
]

# rank: label (App. F2), significance (App. F1), theme (ch. 10), repeat (ch. 10), three / four of them in a spread (App. F1)
NUMBERS = {
 'Ace':   dict(label='Beginning', sig='Beginnings; Power', theme='Beginnings. Creation. Power. Essence.',
              repeat='A repeating pattern of ones or aces in a reading could indicate the need for success in competition for the Seeker to feel fulfilled. Thus, the Seeker’s objective is victory.',
              three='Wealth; Success. The answer is yes.', four='Exceptional Greatness'),
 'Two':   dict(label='Balance', sig='Balance; Dualism', theme='Balance. Relationships. Cooperation. Duality. Choice. Yin and yang. Existence. Experience.',
              repeat='A repeating pattern of twos in a reading could indicate an overriding need for love and harmony. Thus, the Seeker’s objective is to find balance.',
              three='Cliques; Segregation', four='Conference; Dialogue'),
 'Three': dict(label='Fruition; Amplify', sig='Fruition; Expansion; Amplification of State', theme='Trinity. Procreation. Fruition. Expansion. Results will come into being. Amplification of current state. New additions.',
              repeat='A repeating pattern of threes in a reading could indicate that the Seeker’s primary objective at the moment is for a creative endeavor or project to yield fruition.',
              three='Warning of Deceit', four='Definite Plan Implemented'),
 'Four':  dict(label='Stability', sig='Rationality; Stability; Boundaries of the Universe', theme='Reality. Realization. Logic. Rationality. The universe. Stability. Boundaries. Order. The material world; the physical body.',
              repeat='A repeating pattern of fours in a reading could indicate that the Seeker is after financial or professional security.',
              three='Industry; Diligence; Divine Presence; Abundance', four='Order; Peace; Rule of Law Enforced'),
 'Five':  dict(label='Uncertainty', sig='Uncertainty; Shifts; Adversity; Changes', theme='Shifts. Crisis and transformation. Uncertainty. Changes expected. Adversity. Much activity; events in motion. Strong force majeure at play. Matters of health and wellness.',
              repeat='A repeating pattern of fives in a reading could indicate a Seeker with a strong, compelling need to feel in control. The Seeker’s objective is a sense of control, though the Seeker’s present is one that is in transition, filled with uncertainty.',
              three='Competition. Could also suggest the presence of spirits.', four='Unusual Power; Power Where Least Expected'),
 'Six':   dict(label='Harmony', sig='Harmony of Mental, Physical, and Spiritual', theme='Spiritual balance. Expression. Emotion. Harmony. Enlightenment. Compassion.',
              repeat='A repeating pattern of sixes in a reading could indicate a Seeker with a strong desire for acknowledgment. The Seeker just wants to be appreciated.',
              three='Success; Spiritual balance', four='Pleasure; Full Control; Great Power'),
 'Seven': dict(label='Wisdom', sig='Wisdom; Spirituality; Important Developments', theme='Developmental stage. Wisdom. Spirituality. Great importance. A power number of sages.',
              repeat='A repeating pattern of sevens in a reading suggests a theme of spirituality, of acquiring wisdom and knowledge. Thus, the Seeker’s objective is understanding.',
              three='Alliances Formed', four='Disappointments Abound'),
 'Eight': dict(label='Justice', sig='Justice; Judgment; Fortuity; Wealth', theme='Justice. Judgment. Business and wealth. Success. Abundance, harvest. Manifestation. Fortuity.',
              repeat='A repeating pattern of eights in a reading suggests a Seeker who is motivated primarily by material achievement. The Seeker’s objective is material abundance or to be in a position of authority and power.',
              three='Short Journey to Come', four='Gossip; Rumors Spread'),
 'Nine':  dict(label='Change Coming', sig='Change Coming for the Better', theme='Change will be for the better. Idealism. Optimism. Positive change is coming. Longevity.',
              repeat='A repeating pattern of nines in a reading reveals an idealistic Seeker, someone who truly wants to contribute to humanity. The Seeker’s objective is to make a difference, to have an impact.',
              three='Delays; Debates; One Last Hitch in Plan Before Success', four='New Responsibilities to Be Presented'),
 'Ten':   dict(label='Pinnacle', sig='Pinnacle of Success, or Pinnacle of Tribulation', theme='Pinnacle. Depths. Success. Great bliss. Or great tribulation.',
              repeat='A repeating pattern of tens in a reading suggests that climax is coming. The uncertainties, shifts, and desire for control of the number five apply here as well, but with the ten they will soon reach a final conclusion.',
              three='Good Time to Buy/Sell', four='Exhausted and Overwhelmed'),
}

COURT_GENERAL = 'In general, a dominance of court cards indicates that strong personalities in the Seeker’s life are of influence.'
# element: Golden Dawn attribution (ch. 12); story: "the pages are a universal representation of our aspirations..."
COURTS = {
 'Page':   dict(element='Earth', story='aspirations', role='Young, noble-born attendants and messengers of the court. In contemporary tarot, girlhood and the energy of youth.',
               three='Youth Support', four='New Ideas', many='Multiple pages may suggest positive social gatherings.'),
 'Knight': dict(element='Air', story='quests', role='Figures of action and facilitators of energy; the coming of age into manhood.',
               three='Unexpected News/Events', four='Fast Change Is Coming', many='Multiple knights may suggest interpersonal conflicts.'),
 'Queen':  dict(element='Water', story='nurture', role='Womanhood and nurture.',
               three='Strong Allies', four='Female Influence', many='Two or more queens: for a man, a conference or networking opportunity; for a woman, competition or confrontations.'),
 'King':   dict(element='Fire', story='domains', role='Manhood, masculinity, and authority.',
               three='High Honor', four='Important Meeting', many='Two or more kings: for a man, competition or confrontations; for a woman, a conference or networking opportunity.'),
}

# ---- chapter 15: the spread landscape ----
SUIT_SIG = {
 'Wands': dict(short='Focus on work, career, and motivations', text='Motivations. Growth. Energy. Entrepreneurship. Career or work. The element of Fire is pertinent. Reflect on the symbolic representations of the lion in the matter at hand.'),
 'Cups': dict(short='Focus on emotions and relationships', text='Sensitivity. Emotions. Love. Sentimentality. Interpersonal relationships. The element of Water is pertinent. Emotions are intensified in the Seeker’s situation.'),
 'Swords': dict(short='The intellectual realm, with a warning of destruction or loss', text='Intellectualism. Ambition. Destructive forces. Aggression. Ferocity. Loss. Disappointment. The element of Air is pertinent. There may be trouble and losses ahead.'),
 'Pentacles': dict(short='Material matters and finances', text='Material matters. Finances. Wealth. Business. Money. Material gains. Material pleasures. Hard work and industriousness. The element of Earth is pertinent. The Seeker’s focus right now is on business, wealth, or material matters.'),
}
MAJOR_SIG = dict(short='The matter is of great significance: decisions now have a profound effect, or powerful external forces are at play',
 text='There are two main interpretations when Major Arcana cards dominate a spread. The first: be cautious, the decisions the Seeker makes now will have a profound and permanent effect on the future. The second: powerful natural or external forces are at play and the Seeker may have little control over what happens, though there is always full control over how the problems are handled. Which Major Arcana cards appear will determine which interpretation to use.')

# ---- chapter 14: spreads (Wen’s position meanings). x = column, y = row in half-card steps (a card spans 2) ----
SPREADS = [
 dict(id='one', name='One card', note='Strikes at the heart of the matter. Suited to yes or no questions, but don’t rely only on upright = yes, reversed = no.',
      cols=1, rows=2, pos=[dict(n=1, name='The answer', desc='The heart of the matter: the dominant force or energies in the situation, and what the Seeker should pay attention to.', x=1, y=1)]),
 dict(id='three', name='Three cards: past, present, future', note='Wen draws the present first, so Card 1 is always the present. Read the three like the acts of a play: Card 2 is Act I, Card 1 Act II, Card 3 Act III.',
      cols=3, rows=2, pos=[dict(n=1, name='Present', desc='The present situation.', x=2, y=1),
                          dict(n=2, name='Past', desc='Past influences on the present matter.', x=1, y=1),
                          dict(n=3, name='Future', desc='The most likely future outcome.', x=3, y=1)]),
 dict(id='mbs', name='Three cards: mind, body, spirit', note='The three cards read left to right as mind, body, and spirit.',
      cols=3, rows=2, pos=[dict(n=1, name='Body', desc='Actions and conduct, or the physical world.', x=2, y=1),
                          dict(n=2, name='Mind', desc='The intellectual movement within the Seeker: thoughts and attitudes.', x=1, y=1),
                          dict(n=3, name='Spirit', desc='The cards’ spiritual guidance for the Seeker’s situation.', x=3, y=1)]),
 dict(id='four', name='Four cards', note='Cards 1 and 2 form a cross at the center.',
      cols=3, rows=2, pos=[dict(n=1, name='Heart of the matter', desc='The current state, or the “heart of the matter.”', x=2, y=1),
                          dict(n=2, name='Challenge', desc='The challenge or obstacle that must be faced, or what is immediately ahead as a result of Card 1.', x=2, y=1, cross=True),
                          dict(n=3, name='Past', desc='Past influences on the present situation.', x=1, y=1),
                          dict(n=4, name='Outcome', desc='The most likely future outcome, or the “answer” card.', x=3, y=1)]),
 dict(id='cross', name='Simple Cross', note='A versatile, easy-to-read spread that Wen calls indispensable for novices.',
      cols=3, rows=6, pos=[dict(n=1, name='Heart of the matter', desc='The current state, or the “heart of the matter.”', x=2, y=3),
                          dict(n=2, name='Roots', desc='The roots or foundation, which may include past experiences or events.', x=2, y=5),
                          dict(n=3, name='Past', desc='Past influences on the present situation.', x=1, y=3),
                          dict(n=4, name='Speculative', desc='Objectives, aspirations, or higher issues that need to be considered.', x=2, y=1),
                          dict(n=5, name='Outcome', desc='The most likely future outcome.', x=3, y=3)]),
 dict(id='celtic', name='Celtic Cross', note='Wen’s version follows Eden Gray’s Keltic Cross order: foundation and past first, then on into the future.',
      cols=4, rows=8, pos=[dict(n=1, name='Heart of the matter', desc='The current state, or “heart of the matter”: the current state of mind of the person you are reading for.', x=2, y=3),
                          dict(n=2, name='Obstacles', desc='Obstacles faced, or immediate challenges ahead. It could also indicate reinforcing factors causing the Seeker’s troubles.', x=2, y=3, cross=True),
                          dict(n=3, name='Roots', desc='The roots or foundation: past experiences or events that anchor or hold down the present.', x=2, y=5),
                          dict(n=4, name='Past', desc='Past influences on the present situation.', x=1, y=3),
                          dict(n=5, name='Speculative', desc='Objectives, aspirations, or higher issues that need to be considered. It may represent the ideal.', x=2, y=1),
                          dict(n=6, name='Future', desc='The most likely future outcome.', x=3, y=3),
                          dict(n=7, name='Self', desc='The Seeker’s own attitudes toward the current situation, or the energies the Seeker brings to it.', x=4, y=7),
                          dict(n=8, name='Environment', desc='The Seeker’s position in society, among friends, or the external influences on the matter.', x=4, y=5),
                          dict(n=9, name='Hopes and fears', desc='Hopes and fears, such as internal conflicts affecting the present situation.', x=4, y=3),
                          dict(n=10, name='Final outcome', desc='The result of the combined forces of the other cards: the final outcome based on their energies, forces, and influences.', x=4, y=1)]),
]
