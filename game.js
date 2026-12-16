/* Mental Math Tricks Trainer — UI */
(function () {
    'use strict';
    const T = window.MMT;
    const $ = (id) => document.getElementById(id);
    const PTS = { easy: 1, medium: 2, hard: 3, extreme: 5 };
    const STATS_KEY = 'mmt.stats.v1', PREF_KEY = 'mmt.prefs.v1';
    const CAT_LABEL = Object.assign({ chain: 'Multi-step' }, T.CATS);

    const sfx = { click: new Audio('click.mp3'), win: new Audio('success.mp3') };

    const S = {
        diff: null, cats: new Set(Object.keys(T.CATS)), rounds: 10, hint: 'full', sound: true,
        round: 0, score: 0, streak: 0, best: 0, log: [], drill: null, drillDiff: null,
        Q: null, state: 'idle', attempts: 0, shown: 0, peeked: false, t0: 0, timer: null,
    };

    /* ---------- persistence ---------- */
    function loadPrefs() {
        try {
            const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
            if (p.diff) S.diff = p.diff;
            if (Array.isArray(p.cats)) S.cats = new Set(p.cats.filter((c) => T.CATS[c]));
            if (p.rounds !== undefined) S.rounds = p.rounds;
            if (p.hint) S.hint = p.hint;
            if (p.sound !== undefined) S.sound = p.sound;
        } catch (e) { /* ignore */ }
    }
    function savePrefs() {
        try { localStorage.setItem(PREF_KEY, JSON.stringify({ diff: S.diff, cats: [...S.cats], rounds: S.rounds, hint: S.hint, sound: S.sound })); } catch (e) { /* ignore */ }
    }
    function stats() { try { return JSON.parse(localStorage.getItem(STATS_KEY) || '{}'); } catch (e) { return {}; } }
    // saved in this browser's localStorage: stays until you reset it or clear site data
    const META = '_meta';
    const today = () => new Date().toLocaleDateString('en-CA');
    function recordStat(id, ok, ms, diff) {
        const st = stats(); const s = st[id] || { n: 0, ok: 0, ms: 0 };
        s.n++; if (ok) s.ok++; s.ms += ms;
        // last 8 tries: [right first try?, difficulty, seconds]
        s.h = hist(s).concat([[ok ? 1 : 0, DIFF_RANK[diff] || 1, Math.round(ms / 100) / 10]]).slice(-8); delete s.r;
        if (ok) s.hi = Math.max(s.hi || 0, DIFF_RANK[diff] || 0); // hardest level answered right
        st[id] = s;
        const m = st[META] || { days: [] };
        if (m.days[m.days.length - 1] !== today()) m.days = m.days.concat(today()).slice(-400);
        st[META] = m;
        try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) { /* ignore */ }
    }
    const DIFF_RANK = { easy: 1, medium: 2, hard: 3, extreme: 4 };
    const DIFF_NAME = ['', 'Easy', 'Medium', 'Hard', 'Extreme'];

    // Quizlet-style levels from your recent first-try answers
    const LEVELS = [
        { key: 'new', label: 'Not started' },
        { key: 'learning', label: 'Still learning' },
        { key: 'familiar', label: 'Almost there' },
        { key: 'mastered', label: 'Mastered' },
    ];
    // ---- skill score: accuracy × difficulty × speed ----
    const TARGET = { 1: 10, 2: 20, 3: 35, 4: 60 };   // seconds that count as "fast" per difficulty
    const hist = (s) => (s.h || (s.r || []).map((x) => [x, 1, null]));   // older saves had no difficulty/time
    // how much a right answer is worth at this difficulty: the trick's hardest level = full credit, its easiest = 55%
    function diffWeight(t, d) {
        const ds = t.diffs.map((x) => DIFF_RANK[x]);
        if (ds.length < 2) return 1;
        const i = ds.indexOf(d);
        return i < 0 ? (d > ds[ds.length - 1] ? 1 : 0.55) : 0.55 + 0.45 * i / (ds.length - 1);
    }
    // within the target time = full credit, 3× the target or slower = half credit
    function speedWeight(d, sec) {
        if (sec == null) return 0.8;
        const tg = TARGET[d] || 20;
        return sec <= tg ? 1 : sec >= 3 * tg ? 0.5 : 1 - 0.25 * (sec - tg) / tg;
    }
    function skill(t, s) {
        if (!s || !s.n) return 0;
        const h = hist(s);
        const pts = h.reduce((a, [ok, d, sec]) => a + (ok ? diffWeight(t, d) * speedWeight(d, sec) : 0), 0);
        return Math.round(pts / Math.max(h.length, 5) * 100);   // fewer than 5 tries can't score high yet
    }
    function level(t, s) {
        if (!s || !s.n) return 0;
        const sc = skill(t, s), last3 = hist(s).slice(-3);
        if (sc >= 80 && last3.length === 3 && last3.every((x) => x[0])) return 3;
        if (sc >= 50) return 2;
        return 1;
    }
    function dayStreak(days) {
        let n = 0; const d = new Date();
        if (days[days.length - 1] !== today()) d.setDate(d.getDate() - 1);   // today not played yet: count from yesterday
        for (let i = days.length - 1; i >= 0; i--) {
            if (days[i] !== d.toLocaleDateString('en-CA')) break;
            n++; d.setDate(d.getDate() - 1);
        }
        return n;
    }

    function play(name) {
        if (!S.sound) return;
        const a = sfx[name];
        try { a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
    }

    /* ---------- markup → HTML ---------- */
    function md(s) {
        return s
            .replace(/\[\[(.+?)\]\]/g, '<b class="chg">$1</b>')
            .replace(/\{\{(.+?)\}\}/g, '<b class="mov">$1</b>')
            .replace(/~~(.+?)~~/g, '<s class="rm">$1</s>')
            .replace(/«(.+?)»/g, '<span class="lbl">$1</span>')
            .replace(/⦅(.+?)⦆/g, '<b class="pa">$1</b>')
            .replace(/⦃(.+?)⦄/g, '<b class="pb">$1</b>')
            .replace(/⦗(.+?)⦘/g, '<b class="pc">$1</b>')
            .replace(/(⟵+|⟶+)/g, '<span class="shift">$1</span>')
            .replace(/ → /g, ' <span class="arr">→</span> ')
            .replace(/ \| /g, ' <span class="bar">|</span> ');
    }
    const fracify = (s) => s.replace(/(?<![\d.])(\d+)\/(\d+)(?![\d.])/g, '<span class="frac"><span>$1</span><span>$2</span></span>');
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    function show(id) { ['setup', 'game', 'summary'].forEach((x) => { $(x).hidden = x !== id; }); }

    /* ================= SETUP ================= */
    function buildSetup() {
        document.querySelectorAll('.diff-btn').forEach((b) => { b.onclick = () => { S.diff = b.dataset.diff; savePrefs(); refreshSetup(); }; });
        document.querySelectorAll('#hintModes button').forEach((b) => { b.onclick = () => { S.hint = b.dataset.mode; savePrefs(); refreshSetup(); }; });
        const wrap = $('cats');
        Object.entries(T.CATS).forEach(([k, label]) => {
            const b = document.createElement('button');
            b.className = 'chip'; b.dataset.cat = k; b.textContent = label;
            b.onclick = () => { if (S.cats.has(k)) S.cats.delete(k); else S.cats.add(k); savePrefs(); refreshSetup(); };
            wrap.appendChild(b);
        });
        $('allCats').onclick = () => { S.cats = new Set(Object.keys(T.CATS)); savePrefs(); refreshSetup(); };
        $('noCats').onclick = () => { S.cats = new Set(); savePrefs(); refreshSetup(); };
        $('rounds').value = String(S.rounds);
        $('rounds').onchange = () => { S.rounds = +$('rounds').value; savePrefs(); };
        $('startBtn').onclick = () => { S.drill = null; S.drillDiff = null; startGame(); };
    }
    /* ---------- progress (main menu) ---------- */
    const bar = (counts, total) => '<div class="pbar">' + [3, 2, 1].map((l) =>
        counts[l] ? `<span class="lv${l}" style="width:${counts[l] / total * 100}%"></span>` : '').join('') + '</div>';
    function renderProgress() {
        const st = stats(), open = new Set([...document.querySelectorAll('#progress details[open]')].map((d) => d.dataset.cat));
        const all = [0, 0, 0, 0];
        let answered = 0, right = 0, skillSum = 0;
        T.TRICKS.forEach((t) => { const s = st[t.id]; all[level(t, s)]++; skillSum += skill(t, s); if (s) { answered += s.n; right += s.ok; } });
        const overall = Math.round(skillSum / T.TRICKS.length);
        const total = T.TRICKS.length, streak = dayStreak((st[META] || { days: [] }).days);
        $('progressTop').innerHTML = answered
            ? `📈 Skill <b>${overall}%</b> · ${all[3]} of ${total} tricks mastered${streak ? ` · 🔥 ${streak}-day streak` : ''} · <a href="#progress">see progress ↓</a>`
            : '';
        let html = `<div class="prog-head"><div><b class="big-num">${overall}%</b> skill <span class="muted">· ${all[3]}/${total} mastered</span></div>` +
            `<div class="prog-stats"><span><b>${answered}</b> answered</span><span><b>${answered ? Math.round(right / answered * 100) : 0}%</b> first try</span><span><b>${streak}</b> day streak</span></div></div>` +
            bar(all, total) +
            `<div class="prog-legend">${LEVELS.slice().reverse().map((L, i) => `<span><i class="dot lv${3 - i}"></i>${L.label} <b>${all[3 - i]}</b></span>`).join('')}</div>`;
        const groups = {};
        T.TRICKS.forEach((t) => (groups[t.cat] = groups[t.cat] || []).push(t));
        Object.keys(groups).forEach((cat) => {
            const ts = groups[cat], c = [0, 0, 0, 0];
            let cs = 0; ts.forEach((t) => { c[level(t, st[t.id])]++; cs += skill(t, st[t.id]); });
            html += `<details data-cat="${cat}"${open.has(cat) ? ' open' : ''}><summary><span class="pc-name">${esc(CAT_LABEL[cat] || cat)}</span>` +
                `<span class="pc-bar">${bar(c, ts.length)}</span><span class="pc-num">${Math.round(cs / ts.length)}%</span></summary><table class="prog-table">` +
                ts.map((t) => {
                    const s = st[t.id], lv = level(t, s), h = s ? hist(s) : [], sc = skill(t, s);
                    const diff = t.diffs.includes(S.diff) ? S.diff : t.diffs[0];
                    const timed = h.filter((x) => x[2] != null), fastN = timed.filter((x) => x[0] && x[2] <= TARGET[x[1]]).length;
                    const meta = s ? [`skill <b>${sc}%</b>`, `${Math.round(s.ok / s.n * 100)}% right`, `${(s.ms / s.n / 1000).toFixed(1)}s avg`,
                        timed.length ? `${fastN}/${timed.length} fast` : '', s.hi ? `best: ${DIFF_NAME[s.hi]}` : ''].filter(Boolean).join(' · ') : '';
                    return `<tr><td><span class="lvtag lv${lv}">${LEVELS[lv].label}</span></td>` +
                        `<td>${esc(t.name)}${meta ? `<div class="pmeta">${meta}</div>` : ''}</td>` +
                        `<td class="recent">${h.map(([ok, d, sec]) => `<i class="${ok ? (sec != null && sec > TARGET[d] ? 'slow' : 'ok') : 'no'}" style="height:${4 + 4 * d}px" title="${DIFF_NAME[d]}${sec != null ? ' · ' + sec + 's' : ''}"></i>`).join('')}</td>` +
                        `<td><button class="small drill-p" data-id="${t.id}" data-diff="${diff}">Practice ▶</button></td></tr>`;
                }).join('') + '</table></details>';
        });
        $('progressBody').innerHTML = html;
        document.querySelectorAll('.drill-p').forEach((b) => {
            b.onclick = () => { S.drill = b.dataset.id; S.drillDiff = b.dataset.diff; S.rounds = S.rounds || 10; startGame(); };
        });
    }
    function resetProgress() {
        if (!confirm('Reset ALL progress? Your mastery levels, streak and history will be erased. Your settings stay. This can\'t be undone.')) return;
        try { localStorage.removeItem(STATS_KEY); } catch (e) { /* ignore */ }
        renderProgress();
    }

    function refreshSetup() {
        renderProgress();
        document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('selected', b.dataset.diff === S.diff));
        document.querySelectorAll('#hintModes button').forEach((b) => b.classList.toggle('selected', b.dataset.mode === S.hint));
        let n = 0;
        document.querySelectorAll('.chip').forEach((b) => {
            const k = b.dataset.cat, c = S.diff ? T.countFor(S.diff, k) : 1;
            b.classList.toggle('on', S.cats.has(k));
            b.classList.toggle('na', !!S.diff && c === 0);
            b.title = S.diff && c === 0 ? `No ${k} tricks at this difficulty` : '';
        });
        if (S.diff) n = T.TRICKS.filter((t) => t.diffs.includes(S.diff) && t.tags.some((c) => S.cats.has(c))).length;
        $('poolInfo').textContent = !S.diff ? 'Pick a difficulty.' : n ? `${n} different tricks in the mix.` : 'No tricks match. Pick another topic.';
        $('startBtn').disabled = !S.diff || n === 0;
    }

    /* ================= GAME ================= */
    function startGame() {
        S.round = 0; S.score = 0; S.streak = 0; S.best = 0; S.log = [];
        show('game');
        next(false);
    }

    function next(same) {
        if (S.rounds && S.round >= S.rounds) { summary(); return; }
        S.round++;
        const id = same && S.Q ? S.Q.id : S.drill;
        const diff = same && S.Q ? S.Q.diff : (S.drillDiff || S.diff);
        try { S.Q = T.generate(diff, S.cats, id); }
        catch (e) { $('result').textContent = 'Could not make a question. Try other topics.'; return; }
        S.state = 'ask'; S.attempts = 0; S.peeked = false;
        S.shown = S.hint === 'step' ? firstShown() : 0;
        renderQuestion();
        renderHint();
        $('answer').value = '';
        $('answer').disabled = false;
        $('submitBtn').textContent = 'Check ⏎';
        $('skipBtn').hidden = false;
        $('afterBtns').hidden = true;
        $('result').className = 'result-box';
        $('result').textContent = 'Type your answer and press Enter.';
        updateTop();
        startTimer();
        $('answer').focus();
    }
    // reveal up to (and including) the first real step, skipping stage headers
    function firstShown() { let i = 1; while (i < S.Q.steps.length && isHeader(S.Q.steps[i - 1])) i++; return i; }

    function renderQuestion() {
        const Q = S.Q;
        $('tag').innerHTML = `<span class="cat">${esc(CAT_LABEL[Q.cat] || Q.cat)}</span> · ${esc(Q.name)} <span class="dtag ${Q.diff}">${Q.diff}</span>`;
        const tail = Q.kind === 'frac' ? '?/?' : (Q.unit === '%' ? '?%' : '?');
        $('question').innerHTML = Q.q.includes('?')
            ? fracify(esc(Q.q)).replace('?', '<span class="qm">?</span>')
            : `${fracify(esc(Q.q))} = <span class="qm">${tail}</span>`;
        $('unit').textContent = Q.unit || '';
        $('answer').placeholder = Q.kind === 'frac' ? 'e.g. 3/8' : 'Your answer';
    }

    function renderHint(prevShown) {
        const Q = S.Q, done = S.state !== 'ask', total = Q.steps.length;
        const vis = done || S.hint === 'full' || S.peeked ? total : S.shown;
        let lastReq = -1; Q.steps.forEach((s, i) => { if (typeof s === 'string') lastReq = i; });
        let html = '';
        if (Q.rule && (done || S.hint !== 'after' || vis > 0)) html += `<div class="rule">${fracify(md(Q.rule))}</div>`;
        if (vis > 0) {
            html += '<ol class="steps">';
            for (let i = 0; i < vis; i++) {
                const s = Q.steps[i], fresh = prevShown !== undefined && i >= prevShown ? ' new' : '';
                if (isHeader(s)) { html += `<li class="stage${fresh}">${md(s.h)}</li>`; continue; }
                const opt = typeof s === 'object';
                const blur = (i === lastReq || opt) && !done ? ' blurme' : '';
                html += `<li class="${opt ? 'opt' : ''}${fresh}${blur}"${blur ? ' title="Click to peek at the answer"' : ''}>${md(opt ? s.opt : s)}</li>`;
            }
            html += '</ol>';
        } else {
            html += '<div class="hint-hidden">Hint hidden until you answer. Press <kbd>H</kbd> to peek one step.</div>';
        }
        $('hint').innerHTML = html;
        $('hint').querySelectorAll('li.blurme').forEach((li) => { li.onclick = () => li.classList.remove('blurme'); });
        const more = !done && vis < total;
        $('stepBtn').hidden = !more;
        $('allBtn').hidden = !more;
        $('stepBtn').textContent = `💡 Next step (H)  ${countSteps(vis)}/${countSteps(total)}`;
    }
    const isHeader = (s) => typeof s === 'object' && s.h !== undefined;
    const countSteps = (n) => S.Q.steps.slice(0, n).filter((s) => !isHeader(s)).length;

    function revealStep() {
        if (S.state !== 'ask') return;
        const total = S.Q.steps.length, prev = S.hint === 'full' ? total : S.shown;
        if (prev >= total) return;
        S.shown = prev + 1;
        while (S.shown < total && isHeader(S.Q.steps[S.shown - 1])) S.shown++;
        renderHint(prev);
        play('click');
    }
    function revealAll() { if (S.state !== 'ask') return; const prev = S.shown; S.shown = S.Q.steps.length; renderHint(prev); }

    function submit() {
        if (S.state === 'done') { next(false); return; }
        const raw = $('answer').value;
        const ans = T.parseAnswer(raw);
        if (!ans) { shake(); return; }
        S.attempts++;
        const verdict = T.check(S.Q, ans);
        if (verdict === 'right') { finish(true); return; }
        if (S.attempts === 1) {
            const prev = S.shown; S.shown = S.Q.steps.length; renderHint(prev);
            $('result').className = 'result-box ' + (verdict === 'close' ? 'close' : 'bad');
            $('result').innerHTML = verdict === 'close'
                ? `🟡 <b>${esc(raw)}</b> is close (within 1%) but not exact. All steps are open now. Try once more.`
                : `❌ <b>${esc(raw)}</b> isn't it. All steps are open now. Follow them and try once more.`;
            play('click');
            $('answer').select();
            return;
        }
        finish(false);
    }

    function finish(ok, skipped) {
        S.state = 'done';
        const ms = stopTimer();
        const pts = ok ? PTS[S.Q.diff] * (S.attempts === 1 ? 1 : 0.5) : 0;
        S.score += pts;
        const first = ok && S.attempts === 1;
        if (ok) { S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0;
        S.log.push({ id: S.Q.id, name: S.Q.name, diff: S.Q.diff, ok, first, ms });
        recordStat(S.Q.id, first, ms, S.Q.diff);
        renderHint();
        const ans = T.answerText(S.Q), secs = (ms / 1000).toFixed(1);
        const res = $('result');
        if (ok) {
            res.className = 'result-box ok';
            res.innerHTML = `✅ ${first ? 'Correct!' : 'Got it on the second try.'} <b>${esc(ans)}</b> · ${secs}s · +${pts} pt${S.streak >= 3 ? ` · 🔥 ${S.streak} in a row` : ''}`;
            play('win');
        } else {
            res.className = 'result-box bad';
            res.innerHTML = `${skipped ? '⏭ Revealed.' : '❌ Not this time.'} The answer is <b>${esc(ans)}</b>. Read the steps, then hit <b>R</b> to drill this trick with new numbers.`;
            play('click');
        }
        $('answer').disabled = true;
        $('skipBtn').hidden = true;
        $('submitBtn').textContent = 'Next ▶';
        $('afterBtns').hidden = false;
        updateTop();
        $('nextBtn').focus();
    }

    function shake() { const el = $('answer'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

    function updateTop() {
        $('scoreDisplay').textContent = `Score ${S.score}`;
        $('roundDisplay').textContent = S.rounds ? `Round ${S.round}/${S.rounds}` : `Round ${S.round}`;
        $('streakDisplay').textContent = `🔥 ${S.streak}`;
        $('muteBtn').textContent = S.sound ? '🔊' : '🔇';
    }
    function startTimer() {
        stopTimer();
        S.t0 = performance.now();
        S.timer = setInterval(() => { $('timer').textContent = ((performance.now() - S.t0) / 1000).toFixed(1) + 's'; }, 100);
    }
    function stopTimer() { if (S.timer) clearInterval(S.timer); S.timer = null; return S.t0 ? performance.now() - S.t0 : 0; }

    /* ================= SUMMARY ================= */
    function summary() {
        stopTimer();
        show('summary');
        const n = S.log.length, first = S.log.filter((l) => l.first).length;
        const avg = n ? S.log.reduce((s, l) => s + l.ms, 0) / n / 1000 : 0;
        $('sumStats').innerHTML = [
            ['Score', S.score], ['First-try', n ? Math.round(first / n * 100) + '%' : '–'],
            ['Avg time', n ? avg.toFixed(1) + 's' : '–'], ['Best streak', S.best], ['Questions', n],
        ].map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('');

        const by = {};
        S.log.forEach((l) => { const g = by[l.id] || (by[l.id] = { name: l.name, diff: l.diff, n: 0, first: 0, ms: 0 }); g.n++; if (l.first) g.first++; g.ms += l.ms; });
        const life = stats();
        const rows = Object.entries(by).sort((a, b) => a[1].first / a[1].n - b[1].first / b[1].n);
        $('sumTable').innerHTML = '<tr><th>Trick</th><th>First try</th><th>Avg time</th><th>All-time</th><th></th></tr>' + rows.map(([id, g]) => {
            const L = life[id];
            return `<tr><td>${esc(g.name)}</td><td>${g.first}/${g.n}</td><td>${(g.ms / g.n / 1000).toFixed(1)}s</td>` +
                `<td>${L ? Math.round(L.ok / L.n * 100) + '% of ' + L.n : '–'}</td>` +
                `<td><button class="small drill" data-id="${id}" data-diff="${g.diff}">Drill 10 ▶</button></td></tr>`;
        }).join('');
        document.querySelectorAll('.drill').forEach((b) => {
            b.onclick = () => { S.drill = b.dataset.id; S.drillDiff = b.dataset.diff; S.rounds = S.rounds || 10; startGame(); };
        });
    }

    /* ================= wiring ================= */
    function wire() {
        $('submitBtn').onclick = submit;
        $('skipBtn').onclick = () => { if (S.state === 'ask') finish(false, true); };
        $('stepBtn').onclick = revealStep;
        $('allBtn').onclick = revealAll;
        $('nextBtn').onclick = () => next(false);
        $('sameBtn').onclick = () => next(true);
        $('muteBtn').onclick = () => { S.sound = !S.sound; savePrefs(); updateTop(); };
        $('quitBtn').onclick = summary;
        $('againBtn').onclick = () => startGame();
        $('resetBtn').onclick = resetProgress;
        $('settingsBtn').onclick = () => { S.drill = null; S.drillDiff = null; show('setup'); refreshSetup(); };

        document.addEventListener('keydown', (e) => {
            if ($('game').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
            const k = e.key.toLowerCase();
            if (k === 'enter') { e.preventDefault(); if (S.state === 'done') next(false); else submit(); }
            else if (k === 'h') { e.preventDefault(); revealStep(); }
            else if (k === 'a') { e.preventDefault(); revealAll(); }
            else if (k === 'r') { e.preventDefault(); if (S.state === 'done') next(true); }
            else if (k === 's') { e.preventDefault(); if (S.state === 'ask') finish(false, true); }
        });
    }

    loadPrefs();
    buildSetup();
    wire();
    refreshSetup();
})();
