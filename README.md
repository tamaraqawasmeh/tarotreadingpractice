# Holistic Tarot trainer

A study simulator for memorizing all 78 tarot cards (22 Major Arcana and 56 Minor Arcana), upright **and** reversed. It uses the meanings in *Holistic Tarot: An Integrative Approach to Using Tarot for Personal Growth* by Benebell Wen (North Atlantic Books, 2015), alongside three public-domain classics:

- A. E. Waite, *The Pictorial Key to the Tarot* (1910): card descriptions, divinatory and reversed meanings, and his "additional meanings" for the Minor Arcana
- S. L. MacGregor Mathers, *The Tarot* (1888): meanings and reversed meanings, Major Arcana symbolism, and the Italian, French and Hebrew-letter names
- P. D. Ouspensky, *The Symbolism of the Tarot* (1913): his visions of the 22 Major Arcana

Two other public-domain books were checked and left out. L. W. de Laurence's *Illustrated Key to the Tarot* (1918) is a near word-for-word copy of Waite's *Pictorial Key*. Waite's *Handbook of Cartomancy* (1891) covers playing-card fortune-telling and has no tarot card meanings.

> **Keep this repository private.** `app/data.js` contains large excerpts of the book's Cyclopedia (chapter 9). It is meant for your personal study only.

## What's inside

First-time visitors get a short **welcome tour** that also sets a starting level (new to tarot, the basics, or everything); it can be replayed from the footer or the More menu. The app opens on a **Home** page with your stats, today's card, suggested next steps and a tile for every mode. Navigation: Home · Today (Today's card, Journal) · Learn (Library, Patterns) · Practice (Quiz, Exam, Flashcards) · Games · Spreads · Progress.

| Mode | What it does |
|---|---|
| **Today** | Daily pull: draw one card a day, write your own reading before you see the book's meaning, reflect in the evening, and note what you learned. Keeps a streak. |
| **Journal** | One timeline of your daily cards, reflections, learnings and saved spread readings, grouped by month. Search, filter by type or by card, edit past notes, delete entries. Shows the cards that keep coming back. |
| **Account** | Optional sign-in with Supabase (see below): your journal and progress sync to your own account and across devices. Also a backup download/upload that works with or without an account. |
| **Practice** | Untimed quizzes with feedback after every answer. Filter by Major/Minor, by suit, pips or court cards, and by upright/reversed. Adaptive mode gives you more of the cards you miss. Keyboard: A–D to answer, Enter for the next question. |
| **Exam** | 60 questions in 75 minutes: 12 Major, 11 from each suit, and 4 on suit correspondences. Includes a navigator, flags, and autosave, plus a score report by area, orientation and question type, with a full review. |
| **Flashcards** | Leitner spaced repetition (5 boxes: 0/1/3/7/16 days) for every card in each orientation. Space to flip, 1 = missed, 2 = knew it. |
| **Games** | Ten-round games with best scores: Story mode (write a story for three cards, then pick the telling that matches), Odd one out (four pictures; three share a suit, number, element or polarity), Look-alikes, Seeker scenarios, Read the spread, Name that picture, Number patterns. |
| **Spreads** | Spread practice with Wen's spreads from chapter 14: one card, three cards (past/present/future or mind/body/spirit), four cards, Simple Cross and Celtic Cross. Deal, turn cards over, write your reading for each position, then reveal the book (with love/career/money/health lines if you set a topic). Write the whole story, then see the spread landscape (suit majority, Major Arcana, repeated numbers, court cards; chapter 15). Readings can be saved. |
| **Patterns** | Wen's number meanings (Aces to Tens), court ranks with their Golden Dawn elements, what three or four of a kind in a spread signals, and all 69 of her compare & contrast notes, each with a "quiz me" button. |
| **Library** | Wen's text for every card (imagery, upright and reversed meanings, keywords) plus collapsible Waite, Mathers and Ouspensky sections, all searchable. Also the full correspondence table for each suit. |
| **Progress** | Mastery grid of all 156 card + orientation pairs, accuracy by area, and upright vs reversed accuracy. |

### Question types (28)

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

Number patterns (Wen, chapters 10 and 12 and Appendix F):

13. What does the number mean?
14. Which number is it? (from a card's keywords)
15. Numbers in a spread (three or four of a kind)
16. Odd one out (three keyword sets share a number)
17. Court card elements (e.g. Knight of Cups = Air of Water)

Compare & contrast (Wen):

18. Compare & contrast notes (Wen's note with one card hidden)
19. Tell the look-alikes apart (two similar cards side by side)

Scenarios & spreads (Wen, chapters 14 and 15):

24. Seeker scenarios (someone asks about love, career, money or health; pick Wen's reading for the card drawn)
25. Read the spread landscape (a dealt spread with a pattern; what does it suggest?)
26. Spread positions (Four-card, Simple Cross, Celtic Cross)
27. Story mode (write your own story for three cards first, then pick the matching telling)
28. Odd one out (pictures)

From the classic texts:

20. Waite & Mathers meaning → card (upright, reversed, or Waite's additional meanings)
21. Card → Waite & Mathers meaning (the card's opposite orientation is a trap answer)
22. Classic passage → card (Waite's and Mathers' card descriptions, Ouspensky's visions)
23. Old names & Hebrew letters (Mathers' Italian and French names and Hebrew letters for the Majors)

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

## Sign-in and sync (optional, Supabase)

Without any setup, everything is saved in the browser (localStorage), as before. To keep your journal and progress in an account and use it on several devices, connect a Supabase project.

1. In the Supabase dashboard, open **SQL Editor**, paste the contents of `supabase/schema.sql` and run it. This creates three tables (`user_state`, `journal_entries`, `readings`) with row-level security, so each account can only read and write its own rows.
2. Go to **Authentication → URL Configuration**. Set **Site URL** to the address you open the app at, for example `http://localhost:8080`, and add it under **Redirect URLs** too. Confirmation and password-reset emails link back there.
3. Optional, for personal use: under **Authentication → Sign In / Providers → Email**, turn off **Confirm email** so new accounts can sign in straight away. The built-in email service on the free plan only sends a few emails per hour.
4. Go to **Project Settings → API** (or **API Keys**). Copy `.env.example` to `.env` next to `docker-compose.yml` and fill in:
   - `SUPABASE_URL`: the Project URL
   - `SUPABASE_ANON_KEY`: the **anon / publishable** key

   Never use the `service_role` / secret key: the anon key is meant to be public in a web page, and row-level security protects the data. `.env` is ignored by git.
5. Rebuild: `docker compose up -d --build`. The container log says `tarot: sign-in enabled for …`. A **Sign in** button now appears in the header.

When you sign in, anything already saved in that browser is added to your account. After that, every change syncs within a couple of seconds, and the app keeps working offline and catches up when you're back online. Signing out removes the data from that browser; it stays in your account.

This copy already has its project URL and publishable key in `app/config.js`, so `.env` is only needed to point at a different project. The start script also accepts the names the Supabase dashboard shows (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

The Supabase JavaScript client is bundled in `app/vendor/supabase.js` (supabase-js 2.120.1, MIT licence, © Supabase) and is only loaded when sign-in is configured.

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
- `build/patterns.py`: Wen's number and court-rank tables (chapter 10, chapter 12, Appendix F), suit and Major Arcana significance (chapter 15) and spread positions (chapter 14), typed in by hand.
- `build/build_data.py`: pulls Wen's Compare/Contrast notes into card pairs, merges `pd_sources.json` and adds elements and polarity (chapter 5), summaries, and the sentence banks used for questions, with card names masked.
