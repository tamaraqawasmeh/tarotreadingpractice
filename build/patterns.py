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
