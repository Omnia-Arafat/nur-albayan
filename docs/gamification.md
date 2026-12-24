# Gamification

How points, games and rewards work now (checked against the code on 2026-12-24). The ideas began in
`nur-albayan-pages`, the first site; the study of that site is in this file's git history (`gamification-concept.md`).

The numbers below are the shipped defaults. Points live in the scoring profile (`seed/scoring-profile.default.json`) and
settings in `seed/settings.json`, so the live site may differ where the admin or a teacher changed one.

## 1. What must stay true

- **The adult is the judge.** Games are practice after reading, not a replacement for the teacher's ear.
- **One set of words, many games.** Word games replay the lesson's own cards, so play is still reading.
- **Loss without humiliation.** Penalties are small, the score never goes below zero, and points can be hidden.
- **Mistakes become practice.** A missed word goes to the practice box and stays until it is read right enough times.
- **Colour never speaks alone.** Right and wrong are also said in words and, where sound is on, by a tone.

## 2. The challenge

The page's words come card by card; the child reads and the teacher marks each. A card's kind is drawn at random in each
session, not stored with the word.

| Kind | Right | Wrong |
|---|---|---|
| Normal | +2 | −2 |
| Golden | +10 | −2 |
| Speed | +5 in time, +2 late (10 seconds) | −2 |
| Focus (`danger` in the code) | +2 | −5 |

With "no points off" (`lesson.noPenalty`), a wrong read costs nothing.

**Stars** come from the share of cards read right: three from 90%, two from 70%, one below. A page's stars never go down,
and its best score is the one that counts.

**Leaving halfway** keeps the place by default (`lesson.leaveMode`), and the challenge goes on from any device.

## 3. The practice box

- A word missed in a challenge or a game goes in (`mistake_bank`; "mistakes" in the code).
- It leaves after **three right reads in a row** (`lesson.masteryCount`); a miss starts the count again.
- Review runs as a loop until every word is right (the default), a single pass, or an instant repeat.
- Review earns no points; mastering words counts towards a badge. (The scoring profile has values for it that no screen uses.)
- A teacher can clear a student's words by hand. That does not count towards badges.

## 4. Lasting rewards

- **Levels are skill, not points:** the level is the furthest unit of the book whose pages have all been read, counted from the
  reader's starting level (`modules/progress/skill.ts`).
- **Badges:** first lesson, ten lessons, five pages with three stars, twenty words mastered, the ladder's peak.
- **Certificates:** one for each completed stage, to print.
- **Word album:** every word read right, by page.
- **Effort:** minutes, words and pages by day, and the number of days read.
- **Class leaderboard:** off by default, and only with classes.

## 5. Word games

They use a page's words, the practice box, or the page's mistakes. A right word is worth 5 points, except on the ladder.

| Game | Key |
|---|---|
| Boxes, Curtain, Wheel, Cards, Honeycomb | `boxes`, `curtain`, `wheel`, `cards`, `honeycomb` |
| Ascension Ladder: 2 points a rung, 5 more at the top | `ladder` |
| Treasure Chests and Fishing: rewards on top, best round kept | `treasure`, `fishing` |
| Cop and Robber | `chase` |
| Tiles: shipped switched off | `tiles` |

## 6. Break games

Light games with no lesson points: Tic-Tac-Toe, Connect 4, Memory Match, Dots and Boxes, Word Search, Mancala, Teacher
Says, and Rock Paper Scissors.

- They come after a third, two thirds and all of the cards (`games.breakPositions`), and are on by default.
- Tic-Tac-Toe, Connect 4, Dots and Boxes and Mancala are played against the computer (easy or smart) or a person.
  Rock Paper Scissors is too, without the two strengths.
- In those four, a teacher can ask for a word to be read before a move (`games.questionMode`).

## 7. Letter shapes

An extra activity on pages 2 and 6: each letter at the start, middle and end of a word, with a quiz after every five
letters. Quizzes use the card kinds and points above. The letters and pages are in `seed/letter-shapes.json`.

## 8. Adding a game

1. Add it to `seed/games.json` and its texts to both files of `seed/ui-messages`.
2. Build its screen in `src/components/screens`, on the shared stage (`stage.tsx`).
3. List it in `src/modules/games/screens.ts`.
4. Add it to the teacher guide in both languages.

A game missing from the database still shows after publishing; the admin can switch any game off.
