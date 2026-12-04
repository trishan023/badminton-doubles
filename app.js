/* ===== Badminton: UI, storage, offline ===== */
(function () {
  'use strict';
  const R = window.BadmintonRules;
  const KEY = 'badminton.v1';
  const root = document.getElementById('root');
  const PIDS = ['p1', 'p2', 'p3', 'p4'];
  const AV = { p1: 'av-0', p2: 'av-1', p3: 'av-2', p4: 'av-3' };

  /* ---------- storage ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function newSession() {
    return {
      id: uid(), createdAt: new Date().toISOString(),
      players: PIDS.map(id => ({ id, name: '' })),
      teams: { a: ['p1', 'p2'], b: ['p3', 'p4'] },
      matches: [], screen: 'setup', setupKind: 'start', selected: null, historyFrom: null,
    };
  }
  let store = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1 && s.current) return s;
    } catch (e) { }
    return { v: 1, current: newSession(), past: [] };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch (e) { toast('Couldn’t save on this phone. Browser storage may be full.', 'error'); }
  }
  const S = () => store.current;

  /* ---------- helpers ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const player = id => S().players.find(p => p.id === id) || { id, name: '' };
  const pname = id => player(id).name.trim() || `Player ${PIDS.indexOf(id) + 1}`;
  const initial = id => { const n = player(id).name.trim(); return n ? n[0].toUpperCase() : String(PIDS.indexOf(id) + 1); };
  const and = ids => ids.map(pname).join(' and ');
  const teamName = (m, side) => and(m.teams[side]);
  const avatar = (id, sm) => `<span class="we-avatar ${sm ? 'we-avatar--sm' : ''} ${AV[id] || ''}" aria-hidden="true">${esc(initial(id))}</span>`;
  const svg = (d, cls) => `<svg class="${cls || 'ico'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    undo: '<path d="M9 7 5 11l4 4"/><path d="M5 11h9.5a5.5 5.5 0 1 1 0 11H11"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    back: '<path d="m14 6-6 6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    shuffle: '<path d="M4 7h5l7 10h5"/><path d="M16 7h5M4 17h5"/><path d="m18 4 3 3-3 3M18 14l3 3-3 3"/>',
  };
  const MINUS = '−';
  function fmtDate(iso, opts) {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('en-AU', opts || { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  }
  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  function words(n) {
    if (n < 20) return ONES[n];
    const tens = n < 30 ? 'twenty' : 'thirty';
    return n % 10 ? `${tens}-${ONES[n % 10]}` : tens;
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);
  function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }
  function diffText(d) { return d === 0 ? 'even points' : `${d > 0 ? '+' : MINUS}${Math.abs(d)} points`; }

  let toastHandle = null;
  function toast(message, variant) {
    if (typeof weToast !== 'function') return;
    weToast.noTabbar = true;
    if (toastHandle) { try { toastHandle.dismiss(); } catch (e) { } }
    toastHandle = weToast({ message, variant: variant || 'default' });
  }

  /* ---------- session / match helpers ---------- */
  function currentMatch() { const s = S(); return s.matches.length ? s.matches[s.matches.length - 1] : null; }
  function matchIsLive(m) { return m && !m.winnerSide; }
  function gameIndex(m) { return R.currentGameIndex(m); }
  function liveState(m) { return R.replayGame(m.games[gameIndex(m)]); }

  function namesProblem() {
    const names = S().players.map(p => p.name.trim());
    if (names.some(n => !n)) return 'Add all four names to start.';
    const lower = names.map(n => n.toLowerCase());
    const dup = lower.find((n, i) => lower.indexOf(n) !== i);
    if (dup) return `“${names[lower.indexOf(dup)]}” is listed twice. Each player needs their own name.`;
    return null;
  }

  /* ---------- court diagram (physical view from above) ----------
     Top row = far end (players face down, so their right-hand court is on the screen's left).
     Bottom row = near end (players face up, so their right-hand court is on the screen's right).
     "This side" from setup starts at the far end, like the mockup. */
  function courtView(m) {
    const st = liveState(m);
    const swapped = R.endsSwapped(m);
    const topSide = swapped ? 'b' : 'a';
    const bottomSide = R.other(topSide);
    const cell = (side, court) => ({ side, court, player: st.courts[side][court] });
    return {
      st, topSide, bottomSide,
      top: [cell(topSide, 'right'), cell(topSide, 'left')],
      bottom: [cell(bottomSide, 'left'), cell(bottomSide, 'right')],
    };
  }

  /* ---------- rendering ---------- */
  function render() {
    const s = S();
    let html = '';
    switch (s.screen) {
      case 'score': html = viewScore(); break;
      case 'gameover': html = viewGameOver(); break;
      case 'matchover': html = viewMatchOver(); break;
      case 'standings': html = viewStandings(); break;
      case 'history': html = viewHistory(); break;
      default: html = viewSetup();
    }
    root.innerHTML = html;
    document.title = 'Badminton';
    updateWakeLock();
  }

  function wordmark() { return '<span class="we-wordmark" style="flex:1">badminton</span>'; }
  function historyBtn() { return `<div class="we-topbar__actions"><button class="we-btn we-btn--ghost we-btn--icon" type="button" data-act="history" aria-label="Past sessions">${svg(I.clock)}</button></div>`; }
  function undoBtn(m) {
    const can = m && R.canUndo(m);
    return `<button class="we-btn we-btn--ghost" type="button" data-act="undo" aria-label="Undo last point" ${can ? '' : 'disabled'}>${svg(I.undo)}Undo</button>`;
  }

  /* ----- setup / switch teams ----- */
  function viewSetup() {
    const s = S();
    const sw = s.setupKind === 'switch';
    const matchNo = s.matches.length + 1;
    const problem = namesProblem();
    const sel = s.selected;
    const nameField = (p, i) => `
      <div class="name-row">${avatar(p.id)}<input class="we-input" data-name="${p.id}" value="${esc(p.name)}" placeholder="Player ${i + 1}" aria-label="Player ${i + 1} name" maxlength="20" autocomplete="off" autocapitalize="words" enterkeyhint="${i === 3 ? 'done' : 'next'}" ${sw ? 'readonly' : ''}></div>`;
    const person = id => `
      <button class="person ${sel === id ? 'is-selected' : ''}" type="button" data-act="pick" data-id="${id}" aria-pressed="${sel === id}">${avatar(id, true)}<span class="nm">${esc(pname(id))}</span></button>`;
    let help;
    if (sel) help = `${esc(pname(sel))} is selected. Tap someone on the other side to make them ${esc(pname(sel))}’s partner.`;
    else help = 'Tap a player, then tap someone on the other side to make them partners.';
    const finished = R.finishedMatches(s).length;
    return `
<div class="app has-dock" id="setup">
  <header class="we-topbar">
    ${sw ? `<button class="we-btn we-btn--ghost we-btn--icon" type="button" data-act="back-match" aria-label="Back to match result">${svg(I.back)}</button><span class="we-topbar__title we-topbar__title--center">Switch teams</span><div style="width:44px"></div>` : `${wordmark()}${historyBtn()}`}
  </header>
  <main>
    <section class="hello">
      <span class="we-eyebrow">${esc(fmtDate(s.createdAt))}</span>
      <h1 class="we-h1">${sw ? 'Who plays with whom?' : 'Tonight’s four'}</h1>
      <p class="we-lead">${sw ? 'Tap two players to put them on the same side, or shuffle.' : 'Add everyone, then tap two names to put them on the same side. Or shuffle.'}</p>
    </section>
    <div class="section">
      <div class="section-head"><h2 class="we-h3">Players</h2></div>
      <div class="names">${s.players.map(nameField).join('')}</div>
    </div>
    <div class="section">
      <div class="section-head">
        <h2 class="we-h3">Pairs</h2>
        <button class="we-btn we-btn--ghost we-btn--sm" type="button" data-act="shuffle">${svg(I.shuffle)}Shuffle</button>
      </div>
      <div class="pairs">
        <div class="pair"><div class="pair__label">This side</div>${s.teams.a.map(person).join('')}</div>
        <div class="vs">vs</div>
        <div class="pair"><div class="pair__label">Other side</div>${s.teams.b.map(person).join('')}</div>
      </div>
      <p class="we-help" style="margin-top:var(--we-space-3)">${help}</p>
      <p class="form-error" id="form-error" ${problem && s.showError ? '' : 'hidden'}>${esc(problem || '')}</p>
    </div>
  </main>
  <div class="dock dock--flush">
    <button class="we-btn we-btn--lg we-btn--block" type="button" data-act="start-match">${sw ? `Start match ${matchNo}` : 'Start first match'}</button>
    ${!sw && finished ? `<button class="ghost-link" type="button" data-act="standings">See standings</button>` : ''}
  </div>
</div>`;
  }

  /* ----- live scoreboard ----- */
  function cellHtml(c, st, pickable) {
    const isServer = c.player === st.server && c.side === st.servingSide;
    const isReceiver = c.player === st.receiver && c.side === st.receivingSide;
    const mark = isServer ? '<span class="mark">serve</span>' : '';
    const tag = `<span class="side-tag">${c.court}</span>`;
    const label = `${pname(c.player)}, ${c.court} service court${isServer ? ', serving' : ''}${isReceiver ? ', receiving' : ''}`;
    return `<button class="cell ${isServer ? 'is-serve' : ''}" type="button" data-act="court" data-id="${c.player}" aria-label="${esc(label)}" ${pickable ? '' : 'tabindex="-1"'}>${avatar(c.player, true)}<span class="who">${esc(pname(c.player))}</span>${mark}${tag}</button>`;
  }

  function halfHtml(m, side, st, pos) {
    const serving = st.servingSide === side;
    const score = st.score[side];
    let foot;
    if (serving) foot = `<span class="half__serve"><span class="dot"></span>${esc(pname(st.server))} serving, ${st.serviceCourt} court</span>`;
    else foot = `<span class="half__idle">Tap to add a point</span>`;
    return `
    <button class="half ${serving ? 'is-serving' : ''}" type="button" data-act="point" data-side="${side}" aria-label="Add a point to ${esc(teamName(m, side))}, now ${score}">
      <span class="plus" aria-hidden="true">${svg(I.plus)}</span>
      <span class="half__team">${esc(teamName(m, side))}</span>
      <span class="half__score we-num">${score}</span>
      ${foot}
    </button>`;
  }

  function viewScore() {
    const m = currentMatch();
    if (!m) { S().screen = 'setup'; return viewSetup(); }
    const cv = courtView(m);
    const st = cv.st;
    const gi = gameIndex(m);
    const gw = R.gamesWon(m);
    const g = m.games[gi];
    const pickable = g.rallies.length === 0;
    const evenOdd = st.score[st.servingSide] % 2 === 0 ? 'Even' : 'Odd';
    let caption;
    if (pickable) {
      const allowed = R.allowedServingSides(m);
      const lead = allowed.length === 2 ? '' : `${esc(teamName(m, allowed[0]))} won the last game and serve first. `;
      caption = `${lead}<b>${esc(pname(st.server))}</b> serves to <b>${esc(pname(st.receiver))}</b>. Tap a player to change.`;
    } else {
      caption = `${evenOdd} score, so the serve is from the ${st.serviceCourt}. ${esc(pname(st.receiver))} receives.`;
    }
    const interval = R.intervalChangeDue(m);
    return `
<div class="app screen--score" id="score">
  <header class="we-topbar score-top">
    ${undoBtn(m)}
    <div class="we-topbar__title">Game ${gi + 1} of 3</div>
    <div class="meta">
      <span class="games-n we-num">${gw[cv.topSide]}–${gw[cv.bottomSide]}</span>
      <span class="games-sub">games</span>
    </div>
  </header>
  <main class="board">
    <div>
      <div class="court ${pickable ? 'is-pickable' : ''}" aria-label="Court positions">
        <div class="court__row">${cv.top.map(c => cellHtml(c, st, pickable)).join('')}</div>
        <div class="net" aria-hidden="true"></div>
        <div class="court__row">${cv.bottom.map(c => cellHtml(c, st, pickable)).join('')}</div>
      </div>
      <p class="court-caption">${caption}</p>
      ${pickable && gi === 0 ? '<div class="serve-swap"><button class="we-btn we-btn--ghost we-btn--sm" type="button" data-act="swap-serve">Other side serves first</button></div>' : ''}
      ${interval ? '<div class="we-alert we-alert--warning ends-note" role="status"><span>Change ends: 11 points in the deciding game.</span></div>' : ''}
    </div>
    ${halfHtml(m, cv.topSide, st, 'top')}
    ${halfHtml(m, cv.bottomSide, st, 'bottom')}
  </main>
</div>`;
  }

  function gameScores(m) {
    return m.games.map(g => R.replayGame(g).score);
  }

  /* ----- game won ----- */
  function viewGameOver() {
    const m = currentMatch();
    if (!m) { S().screen = 'setup'; return viewSetup(); }
    const gi = gameIndex(m);
    const st = R.replayGame(m.games[gi]);
    const w = st.winner;
    if (!w) { S().screen = 'score'; return viewScore(); }
    const l = R.other(w);
    const gw = R.gamesWon(m);
    let matchLine;
    if (gw.a === gw.b) matchLine = `The match is ${words(gw.a)} game${gw.a === 1 ? '' : 's'} each.`;
    else { const lead = gw.a > gw.b ? 'a' : 'b'; matchLine = `${esc(teamName(m, lead))} lead the match ${Math.max(gw.a, gw.b)}–${Math.min(gw.a, gw.b)}.`; }
    const nextNo = gi + 2;
    return `
<div class="app has-dock" id="game">
  <header class="we-topbar">
    ${undoBtn(m)}
    <span class="we-topbar__title we-topbar__title--center">Game ${gi + 1}</span>
    <div style="min-width:84px"></div>
  </header>
  <main>
    <div class="declare">
      <span class="we-eyebrow kicker">${esc(teamName(m, w))} take the game</span>
      <h1 class="we-h1">${cap(words(st.score[w]))}, ${words(st.score[l])}</h1>
      <div class="scoreline" aria-label="${st.score[w]} to ${st.score[l]}">
        <div style="text-align:center"><b class="we-num">${st.score[w]}</b><div class="lab">${esc(teamName(m, w))}</div></div>
        <span class="dash">–</span>
        <div style="text-align:center"><b class="we-num">${st.score[l]}</b><div class="lab">${esc(teamName(m, l))}</div></div>
      </div>
      <p class="we-lead" style="max-width:none">${matchLine}</p>
      <p class="note">Change ends, then play game ${nextNo}. ${esc(teamName(m, w))} serve first.</p>
    </div>
  </main>
  <div class="dock dock--flush">
    <button class="we-btn we-btn--lg we-btn--block" type="button" data-act="next-game">Start game ${nextNo}</button>
  </div>
</div>`;
  }

  /* ----- match result ----- */
  function viewMatchOver() {
    const s = S();
    const m = currentMatch();
    if (!m) { s.screen = 'setup'; return viewSetup(); }
    const w = m.winnerSide || R.matchWinner(m);
    if (!w) { s.screen = 'score'; return viewScore(); }
    const l = R.other(w);
    const gw = R.gamesWon(m);
    const rows = gameScores(m).map((sc, i) => `<div class="row"><span class="lab">Game ${i + 1}</span><span class="val we-num">${sc[w]}–${sc[l]}</span></div>`).join('');
    return `
<div class="app has-dock" id="match">
  <header class="we-topbar">
    ${undoBtn(m)}
    <span class="we-topbar__title we-topbar__title--center">Match ${s.matches.length}</span>
    <div style="min-width:84px"></div>
  </header>
  <main>
    <div class="declare">
      <span class="we-eyebrow kicker">Match over</span>
      <h1 class="we-h1">${esc(teamName(m, w))} win, ${words(gw[w])} games to ${words(gw[l])}</h1>
      <div class="games-list">${rows}</div>
      <p class="note">Scores are shown with the match winners first. Same four stay on court. Keep these pairs, or switch them for the next match.</p>
    </div>
  </main>
  <div class="dock dock--flush">
    <button class="we-btn we-btn--lg we-btn--block" type="button" data-act="rematch">Rematch with same teams</button>
    <button class="we-btn we-btn--secondary we-btn--lg we-btn--block" type="button" data-act="switch">Switch teams</button>
    <button class="ghost-link" type="button" data-act="end-session">End session and see standings</button>
  </div>
</div>`;
  }

  /* ----- standings ----- */
  function heroText(rows, finished) {
    if (!finished) return { title: 'No finished matches yet', sub: 'Play a match to see who is ahead.' };
    const top = rows.filter(r => r.rank === 1);
    const names = top.map(r => `<span class="we-italic-accent">${esc(r.name.trim())}</span>`);
    if (top.length === 1) return { title: `${names[0]} takes the night` };
    if (top.length === 2) return { title: `${names[0]} and ${names[1]} share the night` };
    return { title: 'The night ends level' };
  }
  function viewStandings() {
    const s = S();
    const rows = R.standings(s);
    const finished = R.finishedMatches(s).length;
    const h = heroText(rows, finished);
    const list = rows.map(r => `
      <div class="rank-row ${r.rank === 1 && finished ? 'is-first' : ''}">
        <span class="rank-n we-num">${r.rank}</span>
        ${avatar(r.id)}
        <div><span class="rank-name">${esc(r.name.trim() || 'Player')}</span><span class="rank-meta">${plural(r.gamesWon, 'game', 'games')} · ${diffText(r.diff)}</span></div>
        <div class="rank-wins we-num">${r.matchWins}<small>${r.matchWins === 1 ? 'win' : 'wins'}</small></div>
      </div>`).join('');
    const live = matchIsLive(currentMatch());
    return `
<div class="app has-dock" id="standings">
  <header class="we-topbar">
    ${wordmark()}
    ${historyBtn()}
  </header>
  <main>
    <article class="hero">
      <span class="we-eyebrow">${esc(fmtDate(s.createdAt, { weekday: 'long' }))} session · ${plural(finished, 'match', 'matches')}</span>
      <h2>${h.title}</h2>
      <p>${h.sub || 'Ranked by match wins, then games won, then points difference. Teams can change after each match, so this table is by person.'}</p>
    </article>
    <div class="rank">${list}</div>
  </main>
  <div class="dock dock--flush">
    ${live ? '<button class="we-btn we-btn--lg we-btn--block" type="button" data-act="resume">Back to the match</button>' : '<button class="we-btn we-btn--lg we-btn--block" type="button" data-act="new-session">Start a new session</button>'}
    ${live ? '' : (finished ? '<button class="we-btn we-btn--secondary we-btn--lg we-btn--block" type="button" data-act="continue-session">Keep playing tonight</button>' : '')}
    <button class="ghost-link" type="button" data-act="history">See tonight’s matches</button>
  </div>
</div>`;
  }

  /* ----- history ----- */
  function matchCard(s, m, i) {
    const w = m.winnerSide || R.matchWinner(m);
    const scores = gameScores(m).filter((sc, gi) => sc.a + sc.b > 0);
    const gw = R.gamesWon(m);
    let title, line, badge;
    if (w) {
      const l = R.other(w);
      title = `${esc(teamName(m, w))} beat ${esc(teamName(m, l))}`;
      line = scores.map(sc => `${sc[w]}–${sc[l]}`).join(' · ');
      badge = `${gw[w]}–${gw[l]}`;
    } else {
      title = `${esc(teamName(m, 'a'))} vs ${esc(teamName(m, 'b'))}`;
      line = scores.length ? scores.map(sc => `${sc.a}–${sc.b}`).join(' · ') : 'Not started';
      badge = 'In progress';
    }
    return `
      <article class="hist-card">
        <span class="we-eyebrow">Match ${i + 1} · best of 3</span>
        <h3>${title}</h3>
        <p class="line we-num">${line}</p>
        <div class="badge-wrap"><span class="we-badge">${badge}</span></div>
      </article>`;
  }
  function sessionBlock(s, label) {
    const ms = s.matches.filter(m => m.games.some(g => g.rallies.length));
    const rows = R.standings(s);
    const finished = R.finishedMatches(s).length;
    const top = rows.filter(r => r.rank === 1);
    const winner = finished ? (top.length === 1 ? `${esc(top[0].name)} won the session` : top.length === 2 ? `${esc(top[0].name)} and ${esc(top[1].name)} shared the session` : 'Level session') : 'No finished matches';
    return `
    <section class="session-block">
      <div class="session-head"><h2>${esc(label)}</h2><span class="we-small" style="color:var(--we-ink-3)">${plural(ms.length, 'match', 'matches')}</span></div>
      <p class="we-small" style="margin:0 0 var(--we-space-3);color:var(--we-ink-2)">${winner} · ${esc(s.players.map(p => p.name.trim()).filter(Boolean).join(', '))}</p>
      <div class="hist">${ms.length ? ms.slice().reverse().map(m => matchCard(s, m, s.matches.indexOf(m))).join('') : '<p class="we-small" style="color:var(--we-ink-3)">Nothing played yet.</p>'}</div>
    </section>`;
  }
  function viewHistory() {
    const s = S();
    const past = store.past.slice().reverse();
    return `
<div class="app" id="history">
  <header class="we-topbar">
    <button class="we-btn we-btn--ghost we-btn--icon" type="button" data-act="history-back" aria-label="Back">${svg(I.back)}</button>
    <span class="we-topbar__title we-topbar__title--center">History</span>
    <div class="we-topbar__actions" style="width:44px"></div>
  </header>
  <main>
    ${sessionBlock(s, `Tonight · ${fmtDate(s.createdAt, { day: 'numeric', month: 'long' })}`)}
    ${past.map(p => sessionBlock(p, fmtDate(p.createdAt, { weekday: 'long', day: 'numeric', month: 'long' }))).join('')}
    <p class="we-small" style="color:var(--we-ink-3)">Saved on this phone only.</p>
  </main>
</div>`;
  }

  /* ---------- actions ---------- */
  function go(screen) { S().screen = screen; save(); render(); }

  function startMatch(teams) {
    const s = S();
    s.matches.push(R.newMatch(teams.a, teams.b));
    s.selected = null;
    s.setupKind = 'start';
    go('score');
  }

  function afterPoint(result) {
    if (result === 'match') S().screen = 'matchover';
    else if (result === 'game') S().screen = 'gameover';
    save(); render();
  }

  function doUndo() {
    const m = currentMatch();
    if (!m) return;
    const r = R.undo(m);
    if (!r) return;
    const st = liveState(m);
    // after undo we are always in a live game
    S().screen = 'score';
    save(); render();
  }

  function screenAfterResume() {
    const m = currentMatch();
    if (!m) return 'setup';
    if (m.winnerSide) return 'matchover';
    const st = liveState(m);
    if (st.winner) return 'gameover';
    return 'score';
  }

  function archiveAndRestart() {
    const s = S();
    const played = s.matches.some(m => m.games.some(g => g.rallies.length));
    if (played) store.past.push(s);
    const n = newSession();
    n.players = s.players.map(p => ({ id: p.id, name: p.name }));
    n.teams = JSON.parse(JSON.stringify(s.teams));
    store.current = n;
    save(); render();
  }

  /* confirm sheet */
  const scrim = document.getElementById('scrim');
  const sheet = document.getElementById('sheet');
  function confirmSheet(title, body, actions) {
    document.getElementById('sheet-title').textContent = title;
    document.getElementById('sheet-body').textContent = body;
    const box = document.getElementById('sheet-actions');
    box.innerHTML = actions.map((a, i) => `<button class="we-btn we-btn--lg we-btn--block ${a.secondary ? 'we-btn--secondary' : ''}" type="button" data-sheet="${i}">${esc(a.label)}</button>`).join('');
    box.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { closeSheet(); actions[i].run && actions[i].run(); }));
    scrim.hidden = false; sheet.hidden = false;
  }
  function closeSheet() { scrim.hidden = true; sheet.hidden = true; }
  scrim.addEventListener('click', closeSheet);

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const s = S();
    const m = currentMatch();
    switch (act) {
      case 'pick': {
        const id = b.dataset.id;
        if (!s.selected) s.selected = id;
        else if (s.selected === id) s.selected = null;
        else {
          const before = JSON.stringify(s.teams);
          s.teams = R.pairUp(s.teams, s.selected, id);
          s.selected = JSON.stringify(s.teams) === before ? id : null;
        }
        save(); render();
        break;
      }
      case 'shuffle': {
        s.teams = R.shufflePairing(s.players.map(p => p.id), s.teams);
        s.selected = null;
        save(); render();
        break;
      }
      case 'start-match': {
        const problem = namesProblem();
        if (problem) { s.showError = true; render(); const el = document.getElementById('form-error'); if (el) el.scrollIntoView({ block: 'center' }); return; }
        s.showError = false;
        startMatch(s.teams);
        break;
      }
      case 'point': {
        if (!m || m.winnerSide) return;
        const res = R.addPoint(m, b.dataset.side);
        if (res === null && liveState(m).winner) return;
        afterPoint(res);
        break;
      }
      case 'undo': doUndo(); break;
      case 'court': {
        if (!m) return;
        const gi = gameIndex(m);
        const g = m.games[gi];
        if (g.rallies.length) return;
        const id = b.dataset.id;
        const side = R.sideOf(m, id);
        // A serving-side player becomes the server; a receiving-side player becomes the receiver.
        if (side === g.open.servingSide) R.setServer(m, id);
        else R.setReceiver(m, id);
        save(); render();
        break;
      }
      case 'swap-serve': {
        if (!m) return;
        const g = m.games[gameIndex(m)];
        if (g.rallies.length || gameIndex(m) !== 0) return;
        const ns = R.other(g.open.servingSide);
        R.setServer(m, g.open.courts[ns].right);
        save(); render();
        break;
      }
      case 'next-game': {
        if (m && R.startNextGame(m)) go('score');
        break;
      }
      case 'rematch': {
        if (!m) return;
        startMatch(m.teams);
        break;
      }
      case 'switch': {
        s.setupKind = 'switch';
        s.teams = JSON.parse(JSON.stringify(m.teams));
        s.selected = null;
        go('setup');
        break;
      }
      case 'back-match': {
        s.setupKind = 'start';
        go(screenAfterResume());
        break;
      }
      case 'end-session': go('standings'); break;
      case 'standings': go('standings'); break;
      case 'resume': go(screenAfterResume()); break;
      case 'continue-session': {
        s.setupKind = matchIsLive(m) ? 'start' : 'switch';
        if (m && m.winnerSide) s.setupKind = 'switch';
        go(m && !m.winnerSide ? 'score' : 'setup');
        break;
      }
      case 'new-session': {
        const live = matchIsLive(m) && m.games.some(g => g.rallies.length);
        const run = () => archiveAndRestart();
        if (live) confirmSheet('Start a new session?', 'The match in progress hasn’t finished, so it won’t count. Tonight’s finished matches move to History.', [
          { label: 'Start a new session', run }, { label: 'Cancel', secondary: true },
        ]);
        else if (s.matches.length) confirmSheet('Start a new session?', 'Tonight’s matches move to History. The four names stay.', [
          { label: 'Start a new session', run }, { label: 'Cancel', secondary: true },
        ]);
        else run();
        break;
      }
      case 'history': {
        s.historyFrom = s.screen;
        go('history');
        break;
      }
      case 'history-back': {
        go(s.historyFrom && s.historyFrom !== 'history' ? s.historyFrom : 'setup');
        break;
      }
    }
  });

  root.addEventListener('input', e => {
    const inp = e.target.closest('[data-name]');
    if (!inp) return;
    const p = player(inp.dataset.name);
    p.name = inp.value;
    save();
    // update avatars and pair chips without re-rendering (keeps keyboard focus)
    const i = PIDS.indexOf(p.id);
    const ini = p.name.trim() ? p.name.trim()[0].toUpperCase() : String(i + 1);
    root.querySelectorAll('.we-avatar').forEach(av => {
      // avatars are paired by class colour
      if (av.classList.contains(AV[p.id])) av.textContent = ini;
    });
    root.querySelectorAll(`.person[data-id="${p.id}"] .nm`).forEach(n => { n.textContent = pname(p.id); });
    const err = document.getElementById('form-error');
    if (err && !err.hidden) { const pr = namesProblem(); err.textContent = pr || ''; err.hidden = !pr; }
  });

  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('[data-name]')) {
      const inputs = [...root.querySelectorAll('[data-name]')];
      const i = inputs.indexOf(e.target);
      if (i < inputs.length - 1) inputs[i + 1].focus(); else e.target.blur();
    }
  });

  /* ---------- wake lock ---------- */
  let wakeLock = null;
  async function updateWakeLock() {
    const want = ['score', 'gameover'].includes(S().screen);
    try {
      if (want && !wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!want && wakeLock) {
        const w = wakeLock; wakeLock = null; await w.release();
      }
    } catch (e) { wakeLock = null; }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updateWakeLock(); });

  /* ---------- offline ---------- */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
  }

  render();
})();
