# Arabic

A personal flashcard app for learning Modern Standard Arabic, starting with 100 core words (no particles or conjunctions yet)
a module of 40 **words you already know** (Arabic words that live on in English, French and Spanish),
and the 22 **Arabic-speaking countries** with their nationality adjective and capital.
Every word comes with full diacritics, transliteration, gender/plural or present-tense form, its root, and a sample sentence with a word-by-word breakdown.

## Use it

Open **https://antoinesjc.github.io/arabic/** and install it on your home screen:

- **iPhone / iPad (Safari):** Share button → *Add to Home Screen*.
- **Android / desktop (Chrome, Edge):** *Install app* in the browser menu, or the button under Settings → Install the app.

The installed app opens full screen, works offline (manifest + service worker), and keeps your progress in sync
when you sign in under Settings → Account & sync. You can also still open `index.html` directly from a copy of the repo.

Settings (gear icon): diacritics on/off and colour, card direction, new words per day, bead colour,
account & sync, backup, and install help.

- **Home**: your progress: the city, words learned / encountered, day streak (and best), all-time reviews,
  your vocabulary by mastery level, a 12-week activity grid, trickiest words and lesson progress.
- **Flashcards**: spaced-repetition flashcards that mix Arabic → English and English → Arabic.
  A new word is first shown Arabic → English; once you pass it, the English → Arabic card joins the deck.
  Rate each card *Again / Hard / Good / Easy* and the app schedules the next review.
  New words come in at 2 a day by default (change it under Settings).
- **Words**: every word in the app, met or not (words from lessons you haven’t reached yet have dashed tiles, and their page says which lesson brings them into the flashcards); category tiles (words in the category, how many you have encountered, and a bar of how well you know them).
  Open one for a 3-column grid of Arabic-only tiles, shaded from white (never seen) through light olive to dark olive (mastered, 30+ days);
  tap a tile for the word's own page. The search box (English, French, Spanish, Arabic or transliteration) searches across all categories.
- **Lessons**: a beginner conversation course of 9 short dialogues in Modern Standard Arabic, starring Antoine
  (greetings, introductions, where you live, languages, work, at the café, numbers, directions, prices and counting at a souk in Amman). Each line has transliteration,
  English, audio and a word-by-word breakdown; “Play my part” hides your lines so you say them first.
  A lesson’s new words join their themes on the Words page and your flashcards as soon as you open the lesson,
  and they are introduced before other new words.
- **Lessons → Streak lessons**: a Duolingo-style path of 20 bite-sized beginner lessons (`js/streak.js` for 1–10, `js/streak2.js` for 11–20, one JSON-style object per lesson:
  target vocabulary + 10 exercises of four types: multiple choice, word bank, fill in the blank, translate into Arabic).
  Each answer gets instant feedback with a short explanation; missed exercises come back at the end. A lesson unlocks the next one,
  earns 10 XP (+5 for no mistakes), and one lesson a day keeps the streak going. Typed answers ignore vowels and alif/hamza spelling;
  without an Arabic keyboard, “Use word tiles” turns a translation into tiles. Finishing a lesson adds its words to the Words page and the
  flashcards: the words that weren’t in the database yet (defined next to the lessons, with `streak: <lesson id>`) and the existing ones it teaches. The original dialogues are under the Dialogues tab.
- **Lessons → Stories**: short stories (`js/stories.js`), read one sentence at a time with audio; tap a sentence for its word-by-word
  breakdown, toggle transliteration and English, and answer comprehension questions along the way. Finishing a story earns XP for the
  streak and adds its words to Words and flashcards.
- **Lessons → Grammar**: one rule per lesson (`js/grammar.js`): an explanation page with tables and tap-to-hear examples, then a practice
  round in the same player as the streak lessons. Six so far: al- and sun letters, masculine/feminine, sentences without “is” and adjectives,
  attached pronouns, present tense, past tense. Finishing one earns XP for the streak.
- **Lessons → Focus**: the questions people ask you, with your own answers to learn by heart (`js/focus.js`), in four circles
  that widen out from you: 1 Me, 2 My day, 3 What I like, 4 Everything else (only circle 1 is built so far). Each question
  has a short and a long answer with audio, transliteration and a word-by-word breakdown. Practice: hear the question,
  answer aloud, reveal, rate yourself (Not yet / Almost / I knew it); questions come back on a 0-1-3-7-14-30-60-day schedule.
  Opening a circle adds its new words to Words and flashcards.
- **Misbaha**: a hanging string of 10 beads around a big centre bead. You get a full sentence built only from words
  you have already studied; say it out loud and swipe one bead down per repetition (or tap, or press Space).
  The screen fits without scrolling; the sentence card folds down to just the Arabic (tap “Transliteration, meaning & words” to open it).
  Only the bead strand catches swipes, so the rest of the page scrolls normally. Bead colour is under Settings.
  The next sentence comes only after the tenth bead. Sentences live in `js/misbaha.js`, each tagged with the words it uses,
  so more unlock as your vocabulary grows.
- **Levantine**: switched off for now (focus on standard Arabic). The sentences stay in `js/levantine.js` and earlier progress is kept.
- **Your city** (dashboard): pixel art, drawn in code on a 128×128 grid and gently animated — a desert that grows into a Dubai-style skyline over 40 levels as your vocabulary grows.
  Skyscrapers start going up under cranes at 600 words; the city is finished at about 5,000 words (fluency, ≈ B2–C1).
  Learned words count fully, words still being learned count half. Levels are defined in `js/city.js`.

Keyboard: `Space` reveal · `1`–`4` rate · `P` listen · `T` transliteration (Arabic → English cards).

Settings: **Show diacritics** hides or shows the vowel marks everywhere; the swatches change their colour.
**Hide vowels on words you know** (default: from “Learned”, 3+ days): a word you know is shown without diacritics on its tile,
on flashcards and inside every sentence, as in real-world Arabic. Tap a word or sentence on its page to see the vowels; the flashcard answer always shows them.
**Grey out endings you don’t pronounce** (on by default): in full sentences, the final short vowel or -un/-in/-an that is dropped before a pause
(end of a sentence, a comma) is shown in grey in the Arabic and crossed out in the transliteration, and the voice reads the paused form.

## Progress

Progress is always saved in the browser you use. To keep it online and use it on several devices,
create an account (email + password) in **Your progress** on the dashboard and sign in.
After that every review is saved to the online database (a Supabase project called `arabic`),
and signing in on another device brings your progress there. Each save first reads the online copy and combines it with
this device’s progress (the most recent review of each card, every lesson/story/streak day from either side), so devices
never overwrite each other. The app also checks for changes every minute while open and whenever you come back to it.
An older copy of the app that finds data from a newer version online updates itself instead of saving over it.
The dot on the settings gear shows the state: green synced, grey not signed in, red failed.

**Export backup** / **Import** on the dashboard still work as a manual safety copy.

The database only lets a signed-in user read and write their own progress. If you want to stop anyone else
from creating an account, turn off new sign-ups in the Supabase dashboard
(Authentication → Sign In / Providers → “Allow new users to sign up”) after creating yours.

## Audio

“Listen” uses the browser’s built-in Arabic voice. macOS and iOS include one; on Windows, add Arabic under
Settings → Time & language → Speech if there is none.

## Files

- `index.html`, `styles.css` — page and look
- `manifest.webmanifest`, `sw.js`, `icons/` — home-screen install and offline support
- `js/words.js` — the 100 core words, sentences and breakdowns
- `js/cognates.js` — the “words you already know” module (same format, plus the related EN/FR/ES words)
- `js/countries.js` — the Arabic-speaking countries theme
- `js/lessons.js` — the conversation lessons and the new words they bring
- `js/focus.js` — the Focus circles, their question cards and the new words they bring
- `js/categories.js` — the Words categories (21) and which words go in the finer ones (family, food, travel, money, free time, colours, question words…)
- `js/numbers.js` — the Numbers theme (0–19, the tens, 100, 200, 1,000, a million, half, ordinals), always in the deck, in counting order
- `js/misbaha.js` — the misbaha sentence bank
- `js/levantine.js` — the Levantine sentences (one per core word, linked by id)
- `js/app.js` — dashboard, study session, scheduling, storage

The diacritics are coloured by drawing two layers: the vowelled text in colour and the bare letters in black on top,
because browsers otherwise paint a mark in the same colour as its letter.
