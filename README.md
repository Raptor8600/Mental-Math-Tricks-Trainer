# 🧠 Mental Math Tricks Trainer

A sibling of **EV Math Trainer** and **The Trading Game**: fast mental-math practice built around *tricks*.
Every problem has a hint right under it that shows how to do it quickly, **in numbers only**, using the
problem's real numbers (no `a`, `b`, `c`).

## Run it

Open `index.html` in any browser. No install, no internet needed.

## What the hints look like

```
17.5% × 64.8 = ?
⚡ 17.5% = 17.5 ÷ 100 = 0.175 ⟵⟵
 1  10% = 64.8 ÷ 10 = 6.48 ⟵
 2  20% = 6.48 × 2 = (6 + 0.4 + 0.08) × 2 = 12 + 0.8 + 0.16 = 12.96
 3  1% = 64.8 ÷ 100 = 0.648 ⟵⟵
 4  3% = 0.648 × 3 → 648 × 3 = (600 + 40 + 8) × 3 = 1800 + 120 + 24 = 1944 → 1.944 ⟵⟵⟵
 5  0.5% = 0.648 ÷ 2 = 0.324
 6  12.96 − 1.944 + 0.324 = 11.34
```

Colours in the app:

| Mark | Meaning |
|---|---|
| **yellow** | the new / changed number in this step |
| **blue `.`** + `⟵ ⟶` | the decimal point moved (1 arrow = 1 place) |
| ~~red~~ | zeros removed (`4800 ÷ 100 → 48~~00~~`) |
| `→` | becomes |
| `①②③` | stages of a multi-step (Extreme) problem |

The last step stays blurred until you answer (click it to peek).

## Topics (37 tricks + 6 multi-step types)

- **% of**: multiply, then remove 2 zeros (30% × 400 → 3 × 4 = 12 → 12000 → 120); chunking 10% / 5% / 1% / 0.5% / 0.1%, friendly fractions (12.5% = 1/8), the swap (36% of 25 = 25% of 36)
- **What %**: add 2 zeros, then divide (3 ÷ 4 → 300 ÷ 4 = 75%); reverse % (15% of ? = 9.6)
- **% change**: + / − a % (also as a multiplier: +15% = × 1.15)
- **Fractions**: fraction of a number, fraction ↔ %, add/subtract with the butterfly method, × straight across, ÷ = flip then ×, cross-cancelling
- **Decimals**: decimal × decimal (count the places), ÷ a decimal, decimal → fraction
- **Multiply**: near 100 / 1000 crosswise (97 × 96 → 97 − 4 = 93 | 3 × 4 = 12 → 9312), × 5, × 25, × 125, × 9 / 99 / 999, × 11, doubling, squares ending in 5, (n − d)(n + d),
  squares near round numbers, round and fix, split by place, halve and double
- **Divide**: ÷ 5 (× 2, then move the point 1 left), ÷ 25, ÷ 125, halving, chunking, split the divisor (÷ 24 = ÷ 8 ÷ 3)
- **Add / Subtract**: round and take back, left to right, 1000 − n, counting up

## Difficulty

- **Easy / Medium / Hard**: same tricks, bigger and messier numbers (Hard uses decimals like 37.25% × 64.84, 0.087, etc.)
- **Extreme**: multi-step chains, e.g. `12.5% × (1/5 × 0.087)`, `(3/8 × 0.4) ÷ 0.12 = ?%`, `(718.4 − 30%) + 21%`

## Built for repetition

- Numbers come from the browser's crypto random generator and the last 80 questions are not repeated.
- **R**: same trick, new numbers. The end screen lists your weakest tricks with a **Drill 10** button.
- Hint modes: *Always show*, *One step at a time* (**H**), or *After I answer* (once you're getting fast).
- A wrong first try opens all the steps and gives you a second go (half points).
- All-time accuracy per trick is saved in your browser (localStorage).

Answers can be typed as `0.375`, `37.5%`, `3/8` or `.0174`; commas are ignored.

## Files

- `tricks.js`: all the trick generators and their step-by-step hints (pure logic, also runs in Node)
- `game.js`: the UI
- `index.html`, `style.css`, `click.mp3`, `success.mp3`

## Progress

The main menu shows how far you've got, Quizlet-style: each trick is **Not started**, **Still learning**, **Almost there** or **Mastered**, grouped by topic, with your last 8 tries (bar height = difficulty, dark green = right but slow), accuracy, average time, how many were fast, the hardest level you've beaten, and a **Practice ▶** button. Each trick gets a **skill score** from its last 5–8 tries, not just how many you've done: a first-try right answer earns full points on that trick's hardest difficulty (55% on its easiest) and within the target time (Easy 10s · Medium 20s · Hard 35s · Extreme 60s), sliding to half points at 3× slower; wrong answers earn 0. **Mastered** = skill 80%+ with the last 3 right, so it takes the harder levels *and* speed. **Almost there** = 50%+.

Progress is saved in the browser's `localStorage` (no account, nothing sent anywhere). It stays until you press **↺ Reset progress** or clear the site's data; private windows don't keep it.
