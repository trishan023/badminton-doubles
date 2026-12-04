const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../rules.js');

const ids = ['p1', 'p2', 'p3', 'p4']; // A1 A2 | B1 B2
function match() { return R.newMatch(['p1', 'p2'], ['p3', 'p4']); }
function play(m, seq) { const out = []; for (const s of seq) out.push(R.addPoint(m, s)); return out; }
function rep(side, n) { return Array(n).fill(side); }
function state(m) { return R.replayGame(m.games[m.games.length - 1]); }

test('a game is won at 21 with a two-point lead', () => {
  const m = match();
  play(m, rep('a', 20));
  assert.equal(state(m).winner, null);
  R.addPoint(m, 'a');
  assert.deepEqual(state(m).score, { a: 21, b: 0 });
  assert.equal(state(m).winner, 'a');
});

test('deuce: 20-20 continues until one side leads by 2', () => {
  const m = match();
  play(m, [...rep('a', 20), ...rep('b', 20)]);
  assert.deepEqual(state(m).score, { a: 20, b: 20 });
  assert.equal(state(m).winner, null);
  R.addPoint(m, 'a'); // 21-20
  assert.equal(state(m).winner, null);
  R.addPoint(m, 'b'); // 21-21
  assert.equal(state(m).winner, null);
  R.addPoint(m, 'b'); // 21-22
  assert.equal(state(m).winner, null);
  R.addPoint(m, 'b'); // 21-23
  assert.equal(state(m).winner, 'b');
});

test('cap: 29-29 is won by the next point, 30-29', () => {
  const m = match();
  play(m, [...rep('a', 20), ...rep('b', 20)]);
  for (let i = 0; i < 9; i++) { R.addPoint(m, 'a'); R.addPoint(m, 'b'); }
  assert.deepEqual(state(m).score, { a: 29, b: 29 });
  assert.equal(state(m).winner, null);
  const res = R.addPoint(m, 'b');
  assert.deepEqual(state(m).score, { a: 29, b: 30 });
  assert.equal(state(m).winner, 'b');
  assert.equal(res, 'game');
});

test('30-28 also ends the game (two-point lead before the cap)', () => {
  const m = match();
  for (let i = 0; i < 28; i++) { R.addPoint(m, 'a'); R.addPoint(m, 'b'); }
  R.addPoint(m, 'a'); R.addPoint(m, 'a');
  assert.deepEqual(state(m).score, { a: 30, b: 28 });
  assert.equal(state(m).winner, 'a');
});

test('no points are added after a game is decided', () => {
  const m = match();
  play(m, rep('a', 21));
  assert.equal(R.addPoint(m, 'b'), null);
  assert.deepEqual(state(m).score, { a: 21, b: 0 });
});

test('service court follows the serving side score: even = right, odd = left', () => {
  const m = match();
  let s = state(m);
  assert.equal(s.servingSide, 'a');
  assert.equal(s.serviceCourt, 'right');
  assert.equal(s.server, 'p1');
  assert.equal(s.receiver, 'p3'); // diagonally opposite = same-named court on the other side
  R.addPoint(m, 'a'); // serving side scores, 1-0, server moves to left
  s = state(m);
  assert.equal(s.serviceCourt, 'left');
  assert.equal(s.server, 'p1'); // same server
  assert.equal(s.receiver, 'p4');
  R.addPoint(m, 'a'); // 2-0
  s = state(m);
  assert.equal(s.serviceCourt, 'right');
  assert.equal(s.server, 'p1');
  assert.equal(s.receiver, 'p3');
});

test('receiving side wins a rally: it serves next, nobody changes courts', () => {
  const m = match();
  R.addPoint(m, 'b'); // 0-1, B serves, B score odd -> left court
  const s = state(m);
  assert.equal(s.servingSide, 'b');
  assert.equal(s.serviceCourt, 'left');
  assert.equal(s.server, 'p4'); // partner of the initial receiver
  assert.equal(s.receiver, 'p2');
  assert.deepEqual(s.courts.a, { right: 'p1', left: 'p2' });
  assert.deepEqual(s.courts.b, { right: 'p3', left: 'p4' });
});

test('doubles serving order follows Law 11.4 when service changes hands each rally', () => {
  const m = match();
  const servers = [state(m).server];
  // alternate winners so the serve changes every rally
  for (const s of ['b', 'a', 'b', 'a']) { R.addPoint(m, s); servers.push(state(m).server); }
  // initial server p1 -> partner of initial receiver p4 -> partner of initial server p2 -> initial receiver p3 -> p1
  assert.deepEqual(servers, ['p1', 'p4', 'p2', 'p3', 'p1']);
});

test('same server keeps serving while their side keeps winning, alternating courts', () => {
  const m = match();
  const seen = [];
  for (let i = 0; i < 5; i++) { R.addPoint(m, 'a'); const s = state(m); seen.push([s.server, s.serviceCourt]); }
  assert.deepEqual(seen, [['p1', 'left'], ['p1', 'right'], ['p1', 'left'], ['p1', 'right'], ['p1', 'left']]);
});

test('best of 3: match ends when a side wins two games; the game winner serves first next game', () => {
  const m = match();
  assert.equal(play(m, rep('a', 21)).pop(), 'game');
  assert.equal(R.matchWinner(m), null);
  assert.equal(R.startNextGame(m), true);
  assert.equal(m.games.length, 2);
  assert.equal(state(m).servingSide, 'a');
  assert.deepEqual(R.allowedServingSides(m), ['a']);
  // B wins game 2
  assert.equal(play(m, rep('b', 21)).pop(), 'game');
  assert.deepEqual(R.gamesWon(m), { a: 1, b: 1 });
  R.startNextGame(m);
  assert.equal(state(m).servingSide, 'b');
  assert.equal(play(m, rep('b', 21)).pop(), 'match');
  assert.equal(R.matchWinner(m), 'b');
  assert.equal(R.startNextGame(m), false);
});

test('choosing server and receiver at 0-0', () => {
  const m = match();
  assert.equal(R.setServer(m, 'p2'), true);
  let s = state(m);
  assert.equal(s.server, 'p2');
  assert.equal(s.servingSide, 'a');
  assert.equal(R.setReceiver(m, 'p4'), true);
  s = state(m);
  assert.equal(s.receiver, 'p4');
  // game 2: only the previous winner's players may serve
  play(m, rep('b', 21));
  R.startNextGame(m);
  assert.equal(state(m).servingSide, 'b');
  assert.equal(R.setServer(m, 'p1'), false);
  assert.equal(R.setServer(m, 'p4'), true);
  assert.equal(state(m).server, 'p4');
  // once a rally is played, the opening setup is locked
  R.addPoint(m, 'b');
  assert.equal(R.setServer(m, 'p3'), false);
});

test('undo across a game end reopens the finished game', () => {
  const m = match();
  play(m, rep('a', 21));
  assert.equal(state(m).winner, 'a');
  assert.equal(R.undo(m), 'point');
  assert.deepEqual(state(m).score, { a: 20, b: 0 });
  assert.equal(state(m).winner, null);
});

test('undo from the start of the next game goes back into the previous game', () => {
  const m = match();
  play(m, [...rep('a', 21)]);
  R.startNextGame(m);
  assert.equal(m.games.length, 2);
  assert.equal(R.undo(m), 'point');
  assert.equal(m.games.length, 1);
  assert.deepEqual(state(m).score, { a: 20, b: 0 });
  assert.equal(state(m).winner, null);
});

test('undo restores serve and court positions', () => {
  const m = match();
  const before = state(m);
  R.addPoint(m, 'a');
  R.addPoint(m, 'b');
  R.undo(m);
  R.undo(m);
  const after = state(m);
  assert.deepEqual(after.courts, before.courts);
  assert.equal(after.server, before.server);
  assert.equal(after.servingSide, before.servingSide);
  assert.equal(R.undo(m), null);
});

test('undo of a match-winning point reopens the match', () => {
  const m = match();
  play(m, rep('a', 21)); R.startNextGame(m);
  play(m, rep('a', 21));
  assert.equal(m.winnerSide, 'a');
  R.undo(m);
  assert.equal(m.winnerSide, null);
  assert.deepEqual(R.gamesWon(m), { a: 1, b: 0 });
});

test('ends change between games, and at 11 in the third game', () => {
  const m = match();
  assert.equal(R.endsSwapped(m), false);
  play(m, rep('a', 21)); R.startNextGame(m);
  assert.equal(R.endsSwapped(m), true);
  play(m, rep('b', 21)); R.startNextGame(m);
  assert.equal(R.endsSwapped(m), false); // two changes
  play(m, [...rep('a', 10), ...rep('b', 10)]);
  assert.equal(R.endsSwapped(m), false);
  R.addPoint(m, 'a'); // 11-10
  assert.equal(R.endsSwapped(m), true);
  assert.equal(R.intervalChangeDue(m), true);
  R.undo(m);
  assert.equal(R.endsSwapped(m), false);
});

/* Standings: the example session from the mockups.
   Match 1: T&P beat L&A 21-16, 19-21, 21-19
   Match 2: P&A beat T&L 21-16, 21-18
   Match 3: P&L beat T&A 19-21, 21-18, 21-19  (listed winner first) */
function gameFromScores(m, a, b) {
  // build rallies that end a-b with the winner reaching the target legally
  const seq = [];
  let sa = 0, sb = 0;
  while (sa < a || sb < b) {
    if (sa < a && (sb >= b || sa <= sb)) { seq.push('a'); sa++; }
    else { seq.push('b'); sb++; }
  }
  m.games[m.games.length - 1].rallies = seq;
}
function addMatch(session, teamA, teamB, games) {
  const m = R.newMatch(teamA, teamB);
  games.forEach(([a, b], i) => {
    if (i > 0) m.games.push(R.newGame(m));
    gameFromScores(m, a, b);
  });
  m.winnerSide = R.matchWinner(m);
  session.matches.push(m);
  return m;
}

test('standings by person: match wins, then games won, then points difference', () => {
  const session = {
    players: [{ id: 'T', name: 'Player 1' }, { id: 'P', name: 'Player 2' }, { id: 'L', name: 'Player 3' }, { id: 'A', name: 'Player 4' }],
    matches: [],
  };
  addMatch(session, ['T', 'P'], ['L', 'A'], [[21, 16], [19, 21], [21, 19]]);
  addMatch(session, ['P', 'A'], ['T', 'L'], [[21, 16], [21, 18]]);
  addMatch(session, ['P', 'L'], ['T', 'A'], [[19, 21], [21, 18], [21, 19]]);
  const rows = R.standings(session);
  assert.deepEqual(rows.map(r => [r.id, r.matchWins, r.gamesWon, r.diff, r.rank]), [
    ['P', 3, 6, 16, 1],
    ['A', 1, 4, 0, 2],
    ['T', 1, 3, -6, 3],
    ['L', 1, 3, -10, 4],
  ]);
});

test('standings tie-break: equal match wins broken by games, then by points difference; full ties share rank', () => {
  const session = {
    players: [{ id: 'T', name: 'P1' }, { id: 'P', name: 'P2' }, { id: 'L', name: 'P3' }, { id: 'A', name: 'P4' }],
    matches: [],
  };
  // One match: T&P beat L&A 2-0. Partners tie on everything.
  addMatch(session, ['T', 'P'], ['L', 'A'], [[21, 10], [21, 15]]);
  const rows = R.standings(session);
  assert.equal(rows[0].rank, 1);
  assert.equal(rows[1].rank, 1);
  assert.equal(rows[2].rank, 3);
  assert.equal(rows[3].rank, 3);
});

test('unfinished matches do not count in standings', () => {
  const session = {
    players: [{ id: 'T', name: 'P1' }, { id: 'P', name: 'P2' }, { id: 'L', name: 'P3' }, { id: 'A', name: 'P4' }],
    matches: [],
  };
  const m = R.newMatch(['T', 'P'], ['L', 'A']);
  play(m, rep('a', 21));
  session.matches.push(m);
  assert.ok(R.standings(session).every(r => r.played === 0));
});

test('pairings: three distinct splits, shuffle changes pairing, tapping an opponent makes partners', () => {
  const all = R.allPairings(ids);
  assert.equal(all.length, 3);
  const teams = { a: ['p1', 'p2'], b: ['p3', 'p4'] };
  for (let i = 0; i < 20; i++) {
    const s = R.shufflePairing(ids, teams);
    assert.notEqual(R.pairingIndex(ids, s), R.pairingIndex(ids, teams));
  }
  // p2 selected on side a, tap p3 on side b -> p2 partners p3, p1 goes to side b
  const t = R.pairUp(teams, 'p2', 'p3');
  assert.ok(t.a.includes('p2') && t.a.includes('p3'));
  assert.ok(t.b.includes('p1') && t.b.includes('p4'));
  // tapping a partner does nothing
  assert.deepEqual(R.pairUp(teams, 'p1', 'p2'), teams);
});
