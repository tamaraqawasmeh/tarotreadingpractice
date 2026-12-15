# Holistic Tarot trainer

A study simulator for memorizing all 78 tarot cards (22 Major Arcana and 56 Minor Arcana), upright **and** reversed. It uses the meanings in *Holistic Tarot: An Integrative Approach to Using Tarot for Personal Growth* by Benebell Wen (North Atlantic Books, 2015), alongside three public-domain classics:

- A. E. Waite, *The Pictorial Key to the Tarot* (1910): card descriptions, divinatory and reversed meanings, and his "additional meanings" for the Minor Arcana
- S. L. MacGregor Mathers, *The Tarot* (1888): meanings and reversed meanings, Major Arcana symbolism, and the Italian, French and Hebrew-letter names
- P. D. Ouspensky, *The Symbolism of the Tarot* (1913): his visions of the 22 Major Arcana

Two other public-domain books were checked and left out. L. W. de Laurence's *Illustrated Key to the Tarot* (1918) is a near word-for-word copy of Waite's *Pictorial Key*. Waite's *Handbook of Cartomancy* (1891) covers playing-card fortune-telling and has no tarot card meanings.

> **Keep this repository private.** `app/data.js` contains large excerpts of the book's Cyclopedia (chapter 9). It is meant for your personal study only.

## What's inside

| Mode | What it does |
|---|---|
| **Practice** | Untimed quizzes with feedback after every answer. Filter by Major/Minor, by suit, pips or court cards, and by upright/reversed. Adaptive mode gives you more of the cards you miss. Keyboard: A–D to answer, Enter for the next question. |
| **Exam** | 60 questions in 75 minutes: 12 Major, 11 from each suit, and 4 on suit correspondences. Includes a navigator, flags, and autosave, plus a score report by area, orientation and question type, with a full review. |
| **Flashcards** | Leitner spaced repetition (5 boxes: 0/1/3/7/16 days) for every card in each orientation. Space to flip, 1 = missed, 2 = knew it. |
| **Library** | Wen's text for every card (imagery, upright and reversed meanings, keywords) plus collapsible Waite, Mathers and Ouspensky sections, all searchable. Also the full correspondence table for each suit. |
| **Progress** | Mastery grid of all 156 card + orientation pairs, accuracy by area, and upright vs reversed accuracy. |

### Question types (16)

From *Holistic Tarot*:


1. Keywords → card
2. Card → keywords (the card's opposite orientation is always one of the wrong answers)
3. Keywords → card + orientation
4. Single keyword: upright or reversed?
5. "What does it mean?" Pick the book's interpretation for a card in a given orientation.
6. Book passage → card
7. Book passage → upright or reversed?
8. Imagery → card
9. Major Arcana element
10. Suit correspondences (element, season, direction, astrological signs, angel, gospel, minerals…)
11. Picture → card (the Rider-Waite-Smith scan with the name and number cropped off)
12. Picture → keywords (the cropped scan shown upright or upside-down; pick the keywords for that orientation)

From the classic texts:

13. Waite & Mathers meaning → card (upright, reversed, or Waite's additional meanings)
14. Card → Waite & Mathers meaning (the card's opposite orientation is a trap answer)
15. Classic passage → card (Waite's and Mathers' card descriptions, Ouspensky's visions)
16. Old names & Hebrew letters (Mathers' Italian and French names and Hebrew letters for the Majors)

Feedback after every question also shows Waite's and Mathers' meaning for that card and orientation, and so do the flashcards.

Wrong answers come from similar cards (same suit, same rank in other suits, or neighbouring Major keys), so you have to tell close cards apart. There are 1,667 quotable lines from the book (1,097 upright, 570 reversed), so questions rarely repeat. The classics add 366 passages and 300+ short meanings.

Progress is saved in your browser's localStorage.

### Card images

`app/cards/` holds scans of the original 1909 Rider-Waite-Smith deck illustrated by Pamela Colman Smith. The art is public domain in the US. The scans come from the MIT-licensed [tarot-json](https://github.com/metabismuth/tarot-json) dataset, which got them from data.totl.net. Each file is named after its card id (e.g. `swords-four.jpg`, `major-0.jpg`).

## Run it

**Docker**

```bash
docker compose up -d --build
```

Then open http://localhost:8080.

**Prebuilt image from GitHub:** every push to `main` runs `.github/workflows/docker.yml`, which builds the image and publishes it to GitHub Container Registry. The image is private while the repository is private.

```bash
docker run -d -p 8080:8080 ghcr.io/OWNER/REPO:latest
```

Replace `OWNER/REPO` with your repository. Run `docker login ghcr.io` first, using a GitHub token with `read:packages`.

**Without Docker:** open `app/index.html` in a browser, or serve the folder:

```bash
python3 -m http.server -d app 8080
```

## Rebuilding the data from the book

`build/` holds the extraction pipeline. The PDF itself is not committed.

```bash
pdftotext path/to/Holistic_Tarot.pdf build/raw.txt
python3 build/parse_book.py build/raw.txt build/cards_raw.json
python3 build/build_data.py          # writes app/data.js
```

- `build/keywords.py`: the chapter 8 keyword tables (they are images in the PDF, so they were transcribed by hand).
- `build/parse_book.py`: splits chapter 9 into imagery, upright and reversed sections for each card, and parses each suit's correspondence table.
- `build/parse_pd.py`: parses the public-domain books into `build/pd_sources.json`: `python3 build/parse_pd.py pkt.txt mathers.txt ouspensky.txt build/pd_sources.json`. A few lines that pdftotext scrambled are fixed by hand at the end of the script. Two gaps are genuine: Waite gives no reversed meaning for the Two of Cups, and the Mathers text has a blank Three of Swords reversed.
- `build/build_data.py`: merges `pd_sources.json` and adds elements and polarity (chapter 5), summaries, and the sentence banks used for questions, with card names masked.
