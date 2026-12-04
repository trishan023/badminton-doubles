/* ===== Badminton rules: doubles scoring, serve rotation, standings (pure logic, no DOM) =====
   BWF Laws of Badminton, rally scoring to 21 (win by 2, capped at 30), best of 3.
   Works as a browser global (BadmintonRules) and as a Node module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BadmintonRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const POINTS = 21, CAP = 30, GAMES_TO_WIN = 2, INTERVAL_AT = 11;
  const other = s => (s === 'a' ? 'b' : 'a');
  const clone = o => JSON.parse(JSON.stringify(o));
  const sameSet = (x, y) => x.length === y.length && x.every(v => y.includes(v));

  /* ---------- one game ----------
     game = {
       rallies: ['a','b',...],          // who won each rally, in order
       open: {
         servingSide: 'a'|'b',         // side serving at 0-0
         courts: { a: { right, left }, b: { right, left } }  // player ids in each service court at 0-0
       }
     }
     Service-court positions are tracked per side (right/left from that side's own view).
     Law 11.3.1: serving side wins -> scores, server serves again from the alternate court (partners swap courts).
     Law 11.3.2: receiving side wins -> scores and becomes the serving side; nobody changes courts.
  */
  function replayGame(game) {
    const courts = clone(game.open.courts);
    let servingSide = game.open.servingSide;
    const score = { a: 0, b: 0 };
    for (const r of game.rallies) {
      score[r]++;
      if (r === servingSide) {
        const c = courts[servingSide];
        [c.right, c.left] = [c.left, c.right];
      } else {
        servingSide = r;
      }
    }
    const serviceCourt = score[servingSide] % 2 === 0 ? 'right' : 'left';
    const receivingSide = other(servingSide);
    return {
      score,
      servingSide,
      receivingSide,
      serviceCourt,
      server: courts[servingSide][serviceCourt],
      receiver: courts[receivingSide][serviceCourt],
      courts,
      winner: gameWinner(score.a, score.b),
    };
  }

  function gameWinner(a, b) {
    const hi = Math.max(a, b), lo = Math.min(a, b);
    if (hi < POINTS) return null;
    if (hi - lo >= 2) return a > b ? 'a' : 'b';
    if (hi >= CAP) return a > b ? 'a' : 'b';
    return null;
  }

  /* ---------- one match (best of 3) ----------
     match = { teams: { a: [id, id], b: [id, id] }, games: [game, ...], winnerSide: null|'a'|'b' } */
  function gamesWon(match) {
    const g = { a: 0, b: 0 };
    match.games.forEach(game => { const w = replayGame(game).winner; if (w) g[w]++; });
    return g;
  }
  function matchWinner(match) {
    const g = gamesWon(match);
    if (g.a >= GAMES_TO_WIN) return 'a';
    if (g.b >= GAMES_TO_WIN) return 'b';
    return null;
  }
  function currentGameIndex(match) { return match.games.length - 1; }

  function newGame(match, opts) {
    const t = match.teams;
    const open = {
      servingSide: (opts && opts.servingSide) || 'a',
      courts: {
        a: { right: t.a[0], left: t.a[1] },
        b: { right: t.b[0], left: t.b[1] },
      },
    };
    return { rallies: [], open };
  }

  function newMatch(teamA, teamB) {
    const m = { teams: { a: teamA.slice(), b: teamB.slice() }, games: [], winnerSide: null };
    m.games.push(newGame(m, { servingSide: 'a' }));
    return m;
  }

  // Result of adding a point: null, 'game' (game over, match continues) or 'match'.
  function addPoint(match, side) {
    const gi = currentGameIndex(match);
    const game = match.games[gi];
    if (replayGame(game).winner) return null; // game already decided; start the next game first
    game.rallies.push(side);
    if (!replayGame(game).winner) return null;
    const mw = matchWinner(match);
    if (mw) { match.winnerSide = mw; return 'match'; }
    return 'game';
  }

  function canUndo(match) {
    return match.games.some(g => g.rallies.length > 0);
  }

  // Unlimited undo, including back across the end of a game.
  // Returns 'point' if a rally was removed, 'game' if an unplayed next game was dropped, null if nothing to undo.
  function undo(match) {
    while (match.games.length) {
      const game = match.games[match.games.length - 1];
      if (game.rallies.length) {
        game.rallies.pop();
        match.winnerSide = matchWinner(match);
        return 'point';
      }
      if (match.games.length > 1) {
        match.games.pop();
        match.winnerSide = matchWinner(match);
        // fall through and remove the rally that ended the previous game
        continue;
      }
      return null;
    }
    return null;
  }

  // Start the next game after a game ended. The side that won the previous game serves first (Law 7.6).
  function startNextGame(match) {
    const last = match.games[match.games.length - 1];
    const w = replayGame(last).winner;
    if (!w || matchWinner(match)) return false;
    match.games.push(newGame(match, { servingSide: w }));
    return true;
  }

  // At 0-0 of a game, pick who serves. Game 1: either side. Later games: only the previous game's winner.
  function allowedServingSides(match) {
    const gi = currentGameIndex(match);
    if (gi === 0) return ['a', 'b'];
    const w = replayGame(match.games[gi - 1]).winner;
    return w ? [w] : ['a', 'b'];
  }
  function sideOf(match, playerId) {
    if (match.teams.a.includes(playerId)) return 'a';
    if (match.teams.b.includes(playerId)) return 'b';
    return null;
  }
  function setServer(match, playerId) {
    const game = match.games[currentGameIndex(match)];
    if (game.rallies.length) return false;
    const side = sideOf(match, playerId);
    if (!side || !allowedServingSides(match).includes(side)) return false;
    game.open.servingSide = side;
    putIn(game.open.courts, side, playerId, 'right');
    return true;
  }
  // At 0-0, pick who receives (either player of the receiving side, Law 11.6).
  function setReceiver(match, playerId) {
    const game = match.games[currentGameIndex(match)];
    if (game.rallies.length) return false;
    const side = sideOf(match, playerId);
    if (!side || side === game.open.servingSide) return false;
    putIn(game.open.courts, side, playerId, 'right');
    return true;
  }
  function putIn(courts, side, playerId, court) {
    const c = courts[side];
    if (c[court] === playerId) return;
    [c.right, c.left] = [c.left, c.right];
  }

  /* ---------- ends of the court ----------
     Change ends after each game, and in the third game when a side first reaches 11 (Law 8.1). */
  function endsSwapped(match) {
    const gi = currentGameIndex(match);
    let swaps = gi;
    if (gi === 2) {
      const s = replayGame(match.games[2]).score;
      if (s.a >= INTERVAL_AT || s.b >= INTERVAL_AT) swaps++;
    }
    return swaps % 2 === 1;
  }
  // True when the current rally count has just passed the 11-point change of ends in game 3 and the game goes on.
  function intervalChangeDue(match) {
    const gi = currentGameIndex(match);
    if (gi !== 2) return false;
    const r = replayGame(match.games[2]);
    return !r.winner && (r.score.a >= INTERVAL_AT || r.score.b >= INTERVAL_AT);
  }

  /* ---------- pairings ----------
     Four players, three distinct ways to split them into two pairs. */
  function allPairings(ids) {
    const [p, q, r, s] = ids;
    return [
      { a: [p, q], b: [r, s] },
      { a: [p, r], b: [q, s] },
      { a: [p, s], b: [q, r] },
    ];
  }
  function pairingIndex(ids, teams) {
    return allPairings(ids).findIndex(x => (sameSet(x.a, teams.a) && sameSet(x.b, teams.b)) || (sameSet(x.a, teams.b) && sameSet(x.b, teams.a)));
  }
  function shufflePairing(ids, teams, rand) {
    const all = allPairings(ids);
    const cur = pairingIndex(ids, teams);
    const options = all.map((_, i) => i).filter(i => i !== cur);
    const pick = options[Math.floor((rand || Math.random)() * options.length)];
    return clone(all[pick]);
  }
  // Tapping a selected player and another player: if they are opponents, swap so they become partners.
  function pairUp(teams, selected, tapped) {
    const t = clone(teams);
    const sideOfP = p => (t.a.includes(p) ? 'a' : t.b.includes(p) ? 'b' : null);
    const s1 = sideOfP(selected), s2 = sideOfP(tapped);
    if (!s1 || !s2 || s1 === s2) return t;
    // swap the selected player's partner with the tapped opponent, so the two tapped players end up together
    const partnerIdx = 1 - t[s1].indexOf(selected), i2 = t[s2].indexOf(tapped);
    [t[s1][partnerIdx], t[s2][i2]] = [t[s2][i2], t[s1][partnerIdx]];
    return t;
  }

  /* ---------- standings by person ----------
     Ranked by match wins, then games won, then points difference (points for minus points against). */
  function standings(session) {
    const rows = session.players.map((p, i) => ({ id: p.id, name: p.name, order: i, played: 0, matchWins: 0, matchLosses: 0, gamesWon: 0, gamesLost: 0, pointsFor: 0, pointsAgainst: 0 }));
    const byId = Object.fromEntries(rows.map(r => [r.id, r]));
    for (const m of session.matches) {
      const mw = m.winnerSide || matchWinner(m);
      if (!mw) continue; // only finished matches count
      const per = { a: { gw: 0, gl: 0, pf: 0, pa: 0 }, b: { gw: 0, gl: 0, pf: 0, pa: 0 } };
      for (const g of m.games) {
        const r = replayGame(g);
        per.a.pf += r.score.a; per.a.pa += r.score.b;
        per.b.pf += r.score.b; per.b.pa += r.score.a;
        if (r.winner === 'a') { per.a.gw++; per.b.gl++; }
        if (r.winner === 'b') { per.b.gw++; per.a.gl++; }
      }
      for (const side of ['a', 'b']) {
        for (const id of m.teams[side]) {
          const row = byId[id]; if (!row) continue;
          row.played++;
          if (mw === side) row.matchWins++; else row.matchLosses++;
          row.gamesWon += per[side].gw; row.gamesLost += per[side].gl;
          row.pointsFor += per[side].pf; row.pointsAgainst += per[side].pa;
        }
      }
    }
    rows.forEach(r => { r.diff = r.pointsFor - r.pointsAgainst; });
    rows.sort((x, y) => (y.matchWins - x.matchWins) || (y.gamesWon - x.gamesWon) || (y.diff - x.diff) || (x.order - y.order));
    // competition ranking: tied players share a rank
    let rank = 0;
    rows.forEach((r, i) => {
      if (i === 0) rank = 1;
      else {
        const p = rows[i - 1];
        if (!(p.matchWins === r.matchWins && p.gamesWon === r.gamesWon && p.diff === r.diff)) rank = i + 1;
      }
      r.rank = rank;
    });
    return rows;
  }

  function finishedMatches(session) { return session.matches.filter(m => m.winnerSide || matchWinner(m)); }

  return {
    POINTS, CAP, GAMES_TO_WIN, INTERVAL_AT,
    other, replayGame, gameWinner, gamesWon, matchWinner, currentGameIndex,
    newGame, newMatch, addPoint, undo, canUndo, startNextGame,
    allowedServingSides, sideOf, setServer, setReceiver,
    endsSwapped, intervalChangeDue,
    allPairings, pairingIndex, shufflePairing, pairUp,
    standings, finishedMatches,
  };
});
