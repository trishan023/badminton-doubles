# Badminton

A scorekeeper for four friends playing badminton doubles. One shared phone keeps score. It works offline, needs no login, and saves everything on the phone.

**Open it:** https://trishan023.github.io/badminton-doubles/

## How it works

1. **Setup.** Type the four names. To choose pairs, tap one player and then tap someone on the other side to make them partners, or tap **Shuffle**.
2. **Live score.** Two big halves, one per pair. Tap a half to add a point. **Undo** takes back the last point, as many times as you like, even back across the end of a game.
3. **Serve.** The small court at the top shows where everyone stands for serving. Even score (or 0) means the serve is from the right service court, odd means the left. At 0-0 you can tap a player to choose who serves or receives; in game 1, **Other side serves first** swaps the serving side.
4. **Game won.** Regular rally scoring: first to 21, win by 2, capped at 30 (30-29 wins). The app announces the game winner and reminds you to change ends. The side that won the game serves first in the next game. In the deciding game, the app also reminds you to change ends when a side reaches 11.
5. **Match result.** Best of 3. Then **Rematch with same teams**, **Switch teams**, or **End session and see standings**.
6. **Standings.** By person, because teams change: most match wins, then most games won, then points difference. Players who tie on all three share the place.
7. **History.** The clock icon shows tonight's matches and earlier sessions. **Start a new session** moves tonight into History and keeps the four names.

## Add to Home Screen (iPhone)

1. Open the link in Safari.
2. Tap the Share button.
3. Tap **Add to Home Screen**, then **Add**.

## Built with

Plain HTML, CSS and JavaScript. Styling uses [Warm Editorial](https://github.com/trishan023/warm-editorial) v0.2.1, copied into `we/` so it works offline. Scores are stored in `localStorage`. A service worker (`sw.js`) caches the app for offline use. The screen stays awake during play where the browser supports the Wake Lock API.

## Tests

```
npm install
npm test          # rules: scoring, deuce, 30-29 cap, serve rotation, undo across games, standings tie-breaks
npm run e2e       # Playwright playthrough at iPhone 16 Pro size (402x874)
```
