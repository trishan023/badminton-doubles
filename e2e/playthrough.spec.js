const { test, expect } = require('@playwright/test');

const SHOTS = process.env.SHOTS_DIR;
async function shot(page, name) { if (SHOTS) { await page.waitForTimeout(200); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } }

const NAMES = ['Player A', 'Player B', 'Player C', 'Player D'];

async function fillNames(page) {
  for (let i = 0; i < 4; i++) await page.locator('[data-name]').nth(i).fill(NAMES[i]);
}
async function halfFor(page, name) {
  const texts = await page.locator('.half .half__team').allTextContents();
  const i = texts.findIndex(t => t.split(' and ').includes(name));
  if (i < 0) throw new Error(`no score half for ${name}: ${texts}`);
  return page.locator('.half').nth(i);
}
async function points(page, name, n) {
  for (let k = 0; k < n; k++) await (await halfFor(page, name)).click();
}
async function scoreOf(page, name) {
  const half = await halfFor(page, name);
  return Number(await half.locator('.half__score').textContent());
}
async function reset(page) {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

test.beforeEach(async ({ page }) => { await reset(page); });

test('setup: empty inputs, validation, tap to pair, shuffle', async ({ page }) => {
  await expect(page.locator('.we-wordmark')).toHaveText('badminton');
  for (let i = 0; i < 4; i++) await expect(page.locator('[data-name]').nth(i)).toHaveValue('');
  await page.locator('[data-act=start-match]').click();
  await expect(page.locator('#form-error')).toHaveText('Add all four names to start.');
  await fillNames(page);
  // default pairs: A+B vs C+D. Select B, tap C -> B+C vs A+D
  await page.locator('.person[data-id=p2]').click();
  await expect(page.locator('.person.is-selected')).toContainText('Player B');
  await page.locator('.person[data-id=p3]').click();
  const side1 = await page.locator('.pair').nth(0).locator('.nm').allTextContents();
  expect(side1.sort()).toEqual(['Player B', 'Player C']);
  const before = JSON.stringify(side1);
  await page.locator('[data-act=shuffle]').click();
  const after = JSON.stringify((await page.locator('.pair').nth(0).locator('.nm').allTextContents()).sort());
  expect(after).not.toEqual(before);
});

test('full session: scoring, serve, undo across games, best of 3, switch teams, standings, history, reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await fillNames(page);
  await shot(page, '01-setup');
  await page.locator('[data-act=start-match]').click();
  await points(page, 'Player A', 14);
  await points(page, 'Player C', 12);
  await page.waitForTimeout(250);
  await shot(page, '02-scoreboard');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(250);
  await shot(page, '02-scoreboard-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.locator('[data-act=undo]').click();
  for (let i = 0; i < 25; i++) { if (await page.locator('[data-act=undo]').isDisabled()) break; await page.locator('[data-act=undo]').click(); }

  // Game 1 at 0-0: default server is Player A (this side, right court)
  await expect(page.locator('.we-topbar__title')).toHaveText('Game 1 of 3');
  await expect(page.locator('.half.is-serving')).toContainText('Player A serving, right court');
  // choose Player B as server by tapping them on the court
  await page.locator('.cell[data-id=p2]').click();
  await expect(page.locator('.half.is-serving')).toContainText('Player B serving, right court');
  await page.locator('.cell[data-id=p1]').click();
  await expect(page.locator('.half.is-serving')).toContainText('Player A serving, right court');

  // A scores: same server, moves to the left court (odd)
  await points(page, 'Player A', 1);
  await expect(page.locator('.half.is-serving')).toContainText('Player A serving, left court');
  await expect(page.locator('.court-caption')).toContainText('Odd score, so the serve is from the left.');
  // C's side wins a rally: serve changes hands, nobody swaps; C side score 1 -> odd -> left court
  await points(page, 'Player C', 1);
  await expect(page.locator('.half.is-serving')).toContainText('serving, left court');
  await expect(page.locator('.half.is-serving .half__team')).toContainText('Player C');

  // finish game 1 for A: A 1, C 1 -> A needs 20 more
  await points(page, 'Player A', 20);
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#game h1')).toHaveText('Twenty-one, one');
  await expect(page.locator('#game .note')).toContainText('Change ends, then play game 2');
  await shot(page, '03-game-won');

  // undo across the game end reopens game 1 at 20-1
  await page.locator('[data-act=undo]').click();
  await expect(page.locator('#score')).toBeVisible();
  expect(await scoreOf(page, 'Player A')).toBe(20);
  await points(page, 'Player A', 1);
  await expect(page.locator('#game')).toBeVisible();

  // game 2: winner of game 1 serves first; ends changed so A's side is now on the bottom row
  await page.locator('[data-act=next-game]').click();
  await expect(page.locator('.we-topbar__title')).toHaveText('Game 2 of 3');
  await expect(page.locator('.court-caption')).toContainText('won the last game and serve first');
  const rows = page.locator('.court__row');
  await expect(rows.nth(1)).toContainText('Player A');

  // undo at 0-0 of game 2 goes back into game 1
  await page.locator('[data-act=undo]').click();
  await expect(page.locator('.we-topbar__title')).toHaveText('Game 1 of 3');
  expect(await scoreOf(page, 'Player A')).toBe(20);
  await points(page, 'Player A', 1);
  await page.locator('[data-act=next-game]').click();

  // deuce in game 2: C wins 23-21
  await points(page, 'Player A', 20);
  await points(page, 'Player C', 20);
  await points(page, 'Player A', 1); // 21-20
  await expect(page.locator('#score')).toBeVisible();
  await points(page, 'Player C', 1); // 21-21
  await expect(page.locator('#score')).toBeVisible();
  await points(page, 'Player C', 2); // 21-23
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#game h1')).toHaveText('Twenty-three, twenty-one');
  await expect(page.locator('#game .we-lead')).toContainText('one game each');

  // reload keeps the state
  await page.reload();
  await expect(page.locator('#game')).toBeVisible();

  // game 3 (deciding): change ends at 11
  await page.locator('[data-act=next-game]').click();
  await expect(page.locator('.we-topbar__title')).toHaveText('Game 3 of 3');
  await points(page, 'Player A', 11);
  await expect(page.locator('.ends-note')).toContainText('Change ends: 11 points');
  await points(page, 'Player A', 10);
  await expect(page.locator('#match')).toBeVisible();
  await expect(page.locator('#match h1')).toContainText('Player A and Player B win, two games to one');
  const gameRows = await page.locator('#match .games-list .val').allTextContents();
  expect(gameRows).toEqual(['21–1', '21–23', '21–0']);

  await shot(page, '04-match-result');
  // switch teams -> A with C
  await page.locator('[data-act=switch]').click();
  await expect(page.locator('#setup h1')).toHaveText('Who plays with whom?');
  await page.locator('.person[data-id=p1]').click();
  await page.locator('.person[data-id=p3]').click();
  const side = (await page.locator('.pair').nth(0).locator('.nm').allTextContents()).sort();
  expect(side).toEqual(['Player A', 'Player C']);
  await page.locator('[data-act=start-match]').click();
  await expect(page.locator('.half').nth(0)).toContainText('Player A and Player C');

  // match 2: A+C win 2-0
  await points(page, 'Player A', 21);
  await page.locator('[data-act=next-game]').click();
  await points(page, 'Player A', 21);
  await expect(page.locator('#match h1')).toContainText('two games to zero');

  // rematch same teams; B+D win 2-0
  await page.locator('[data-act=rematch]').click();
  await expect(page.locator('.half').nth(0)).toContainText('Player A and Player C');
  await points(page, 'Player B', 21);
  await page.locator('[data-act=next-game]').click();
  await points(page, 'Player B', 21);
  await expect(page.locator('#match')).toBeVisible();

  // standings by person
  await page.locator('[data-act=end-session]').click();
  await expect(page.locator('#standings')).toBeVisible();
  const ranks = await page.locator('.rank-row').evaluateAll(rows => rows.map(r => [
    r.querySelector('.rank-n').textContent.trim(),
    r.querySelector('.rank-name').textContent.trim(),
    r.querySelector('.rank-wins').childNodes[0].textContent.trim(),
  ]));
  // M1 A&B beat C&D 2-1; M2 A&C beat B&D 2-0; M3 B&D beat A&C 2-0
  // A: wins 2 (M1, M2), games 2+2=4
  // B: wins 2 (M1, M3), games 2+2=4
  // C: wins 1 (M2), games 1+2+0=3
  // D: wins 1 (M3), games 1+0+2=3
  expect(ranks.map(r => r[1])).toEqual(['Player A', 'Player B', 'Player C', 'Player D']);
  expect(ranks.map(r => r[2])).toEqual(['2', '2', '1', '1']);
  expect(ranks.map(r => r[0])).toEqual(['1', '1', '3', '3']);
  await expect(page.locator('.hero h2')).toContainText('share the night');
  await shot(page, '05-standings');

  // history
  await page.locator('#standings').getByRole('button', { name: 'See tonight’s matches' }).click();
  await expect(page.locator('#history .hist-card')).toHaveCount(3);
  await shot(page, '06-history');
  await page.locator('[data-act=history-back]').click();
  await expect(page.locator('#standings')).toBeVisible();

  // new session archives tonight into history, keeps names
  await page.locator('[data-act=new-session]').click();
  await page.locator('#sheet').getByRole('button', { name: 'Start a new session' }).click();
  await expect(page.locator('#setup')).toBeVisible();
  await expect(page.locator('[data-name]').nth(0)).toHaveValue('Player A');
  await page.locator('[data-act=history]').click();
  await expect(page.locator('#history .session-block')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('dark mode follows the phone', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(27, 26, 23)');
  await page.emulateMedia({ colorScheme: 'light' });
  const bg2 = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg2).toBe('rgb(250, 248, 243)');
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#setup')).toBeVisible();
  const fontOk = await page.evaluate(() => document.fonts.check('16px "DM Sans"'));
  expect(fontOk).toBe(true);
  await context.setOffline(false);
});
