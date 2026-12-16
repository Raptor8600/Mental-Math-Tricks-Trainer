/* =====================================================================
   Mental Math Tricks Trainer — trick generators (pure logic, no DOM)
   ---------------------------------------------------------------------
   Every generator returns:
     q      question text           e.g. "17.5% × 64.8"
     a      exact answer (number)
     unit   '%' or ''
     kind   'num' or 'frac' (frac → also `frac: [num, den]`)
     rule   one numbers-only line naming the trick   e.g. "× 25 = × 100 ÷ 4"
     steps  numbers-only hint lines. A step can also be {h: "..."} = a stage
            header in multi-step (extreme) problems.

   Hint markup (turned into colours by game.js):
     [[x]]  new / changed number        {{.}}  decimal point that moved
     ~~x~~  digits removed               ⟵ ⟶   decimal moves (1 arrow = 1 place)
   ===================================================================== */
(function (root) {
  'use strict';

  /* ---------- Genuine randomness (crypto RNG, never Math.random) ---------- */
  const cr = (root.crypto && root.crypto.getRandomValues) ? root.crypto : require('crypto').webcrypto;
  function rand01() { const u = new Uint32Array(1); cr.getRandomValues(u); return u[0] / 4294967296; }
  const ri = (a, b) => a + Math.floor(rand01() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rand01() * arr.length)];
  const chance = (p) => rand01() < p;
  function riWhere(a, b, ok) { for (let i = 0; i < 500; i++) { const x = ri(a, b); if (ok(x)) return x; } return a; }

  /* ---------- Number helpers ---------- */
  const r = (x) => Math.round(x * 1e9) / 1e9;                     // kill float dust
  function fmt(x) { x = r(x); if (x === 0) return '0'; return x.toFixed(9).replace(/\.?0+$/, ''); }
  const decs = (x) => { const s = fmt(x), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
  const P10 = (k) => Math.pow(10, k);
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a; };
  const lcm = (a, b) => a / gcd(a, b) * b;
  const coprimeBelow = (b) => riWhere(1, b - 1, (a) => gcd(a, b) === 1);
  const noEnd0 = (x) => x % 10 !== 0;
  const sum = (arr) => r(arr.reduce((s, x) => s + x, 0));

  /* ---------- Markup ---------- */
  const C = (s) => `[[${s}]]`;
  const M = (s) => `{{${s}}}`;
  const X = (s) => `~~${s}~~`;
  // colour pairs: same colour = multiply those two together
  const L = (s) => `   «${s}»`;   // word label: the only place words are allowed in a hint
  const PA = (s) => `⦅${s}⦆`, PB = (s) => `⦃${s}⦄`, PC = (s) => `⦗${s}⦘`;
  const LA = (k) => '⟵'.repeat(k);
  const RA = (k) => '⟶'.repeat(k);
  function hiNum(s) { const i = s.indexOf('.'); return i < 0 ? C(s) : C(s.slice(0, i)) + M('.') + C(s.slice(i + 1)); }

  // n ÷ 10^k : drop zeros if it can, otherwise show the decimal point moving left
  function shiftL(n, k) {
    const res = r(n / P10(k)), s = fmt(n);
    if (Number.isInteger(r(n)) && s.length > k && s.endsWith('0'.repeat(k))) return `${s.slice(0, -k)}${X('0'.repeat(k))} → ${C(fmt(res))}`;
    return `${hiNum(fmt(res))} ${LA(k)}`;
  }
  // n × 10^k : add zeros if whole, otherwise show the decimal point moving right
  function shiftR(n, k) {
    const res = r(n * P10(k));
    if (Number.isInteger(r(n)) && n !== 0) return `${fmt(n)}${C('0'.repeat(k))}`;
    return `${hiNum(fmt(res))} ${RA(k)}`;
  }

  // 487.25 → [400, 80, 7, 0.2, 0.05]
  function placeParts(x) {
    const s = fmt(Math.abs(x)), [ip, fp = ''] = s.split('.'), out = [];
    for (let i = 0; i < ip.length; i++) { const d = +ip[i]; if (d) out.push(r(d * P10(ip.length - 1 - i))); }
    for (let i = 0; i < fp.length; i++) { const d = +fp[i]; if (d) out.push(r(d / P10(i + 1))); }
    return out;
  }
  function mergeParts(parts, max) {
    if (parts.length <= max) return parts;
    return [...parts.slice(0, max - 1), sum(parts.slice(max - 1))];
  }
  // place value → digit, e.g. 47.3 → {1:4, 0:7, -1:3}
  function placeMap(x) {
    const m = new Map(), [ip, fp = ''] = fmt(x).split('.');
    for (let i = 0; i < ip.length; i++) m.set(ip.length - 1 - i, +ip[i]);
    for (let i = 0; i < fp.length; i++) m.set(-(i + 1), +fp[i]);
    return m;
  }

  /* =====================================================================
     Building blocks: each returns numbers-only lines
     ===================================================================== */

  // a × k by splitting a into place values (or k if k ≥ 10)
  function mulLine(a, k) {
    const A = fmt(a), K = fmt(k), prod = r(a * k), da = decs(a);
    if (Number.isInteger(k) && k > 1 && da >= 2 && (a < 1 || da >= 3)) {   // 0.0174 × 7 → 174 × 7, then put the point back
      const I = Math.round(a * P10(da)), inner = mulLine(I, k).replace(/^[^=]*= /, '');
      return `${A} × ${K} → ${I} × ${K} = ${inner} → ${shiftL(I * k, da)}`;
    }
    if (k >= 10 && Number.isInteger(k) && a !== 1) {
      const kp = mergeParts(placeParts(k), 2);
      if (kp.length > 1) return `${A} × ${K} = ${kp.map((q) => `${A} × ${fmt(q)}`).join(' + ')} = ${kp.map((q) => fmt(r(a * q))).join(' + ')} = ${C(fmt(prod))}`;
    }
    const parts = mergeParts(placeParts(a), 3);
    if (parts.length <= 1 || k === 1) return `${A} × ${K} = ${C(fmt(prod))}`;
    return `${A} × ${K} = (${parts.map(fmt).join(' + ')}) × ${K} = ${parts.map((p) => fmt(r(p * k))).join(' + ')} = ${C(fmt(prod))}`;
  }

  function doubleChain(n, t) { let x = n; const ch = [fmt(n)]; for (let i = 0; i < t; i++) { x = r(x * 2); ch.push(fmt(x)); } ch[t] = C(ch[t]); return ch.join(' → '); }
  // x ÷ 2 for awkward numbers: halve each place separately (790 = 700 + 90 → 350 + 45)
  function halfLines(x) {
    const v = r(x / 2), parts = mergeParts(placeParts(x), 3);
    if (x <= 30 || parts.length < 2 || /^[02468.]+$/.test(fmt(x))) return [`${fmt(x)} ÷ 2 = ${C(fmt(v))}`];
    return [`${fmt(x)} ÷ 2 → ${fmt(x)} = ${parts.map((p) => C(fmt(p))).join(' + ')}${L('halve each piece')}`,
      `${parts.map((p) => `${fmt(p)} ÷ 2`).join(' + ')} = ${parts.map((p) => fmt(r(p / 2))).join(' + ')} = ${C(fmt(v))}`];
  }
  function halveChain(n, t) { let x = n; const ch = [fmt(n)]; for (let i = 0; i < t; i++) { x = r(x / 2); ch.push(fmt(x)); } ch[t] = C(ch[t]); return ch.join(' → '); }

  // a × B where B is round (40, 300, 1000…) → a × 4 × 10
  function timesRoundLines(a, B) {
    if (!Number.isInteger(B)) return [mulLine(a, B)];
    let z = 0, m = B;
    while (m >= 10 && m % 10 === 0) { m /= 10; z++; }
    if (z === 0) return [mulLine(a, B)];
    if (m === 1) return [`${fmt(a)} × ${fmt(B)} = ${shiftR(a, z)}`];
    const am = r(a * m);
    return [`${fmt(a)} × ${fmt(B)} = ${fmt(a)} × ${m} × ${P10(z)}`, mulLine(a, m), `${fmt(am)} × ${P10(z)} = ${shiftR(am, z)}`];
  }

  function roundTarget(b) {
    if (b < 10) return Math.round(b);
    if (b >= 100 && Math.abs(b - Math.round(b / 100) * 100) <= 5) return Math.round(b / 100) * 100;
    return Math.round(b / 10) * 10;
  }
  // a × b → a × (round) ∓ a × (gap)
  function roundLines(a, b) {
    const B = roundTarget(b), k = r(B - b), A = fmt(a), prod = r(a * b);
    if (k === 0 || B === 0) return timesRoundLines(a, b);
    const op = k > 0 ? '−' : '+', ka = Math.abs(k);
    const lines = [`${A} × ${fmt(b)} = ${A} × ${C(fmt(B))} ${op} ${A} × ${C(fmt(ka))}`];
    lines.push(...timesRoundLines(a, B));
    if (ka !== 1) lines.push(mulLine(a, ka));
    lines.push(`${fmt(r(a * B))} ${op} ${fmt(r(a * ka))} = ${C(fmt(prod))}`);
    return lines;
  }
  // integer × integer, picking the friendliest trick
  function prodLines(X1, Y1) {
    if (X1 < 10 || Y1 < 10) { const [big, small] = X1 < 10 ? [Y1, X1] : [X1, Y1]; return [mulLine(big, small)]; }
    const dist = (z) => { const m = z % 10; return Math.min(m, 10 - m); };
    const [a, b] = dist(X1) <= dist(Y1) ? [Y1, X1] : [X1, Y1];
    return roundLines(a, b);
  }

  // N ÷ b by chunks: 1428 = 1200 + 120 + 108
  function chunkLines(N, b) {
    // 140 ÷ 7: hide the zeros (14 ÷ 7 = 2), then put them back (20)
    if (Number.isInteger(N) && b % 10 !== 0) {
      for (let k = String(N).length - String(N).replace(/0+$/, '').length; k >= 1; k--) {
        const M = N / P10(k), z = '0'.repeat(k), word = k === 1 ? 'the 0' : `the ${z}`;
        if (!Number.isInteger(M) || M % b !== 0) continue;
        const qm = M / b;
        return [`${M}${X(z)} ÷ ${b} → ${C(M)} ÷ ${b}${L(`pretend ${word} isn't there`)}`,
          ...chunkLines(M, b),
          `${qm} → ${qm}${C(z)}${L(`add ${word} back`)}`];
      }
    }
    const n = fmt(N), q = r(N / b), parts = mergeParts(placeParts(q), 3);
    if (parts.length <= 1) return [`${n} ÷ ${b} = ${C(fmt(q))}`];
    const chunks = parts.map((p) => r(p * b));
    return [`${n} ÷ ${b} → ${n} = ${chunks.map((c) => C(fmt(c))).join(' + ')}`,
      `${chunks.map((c) => `${fmt(c)} ÷ ${b}`).join(' + ')} = ${parts.map(fmt).join(' + ')} = ${C(fmt(q))}`];
  }

  // N ÷ b with the best trick for b
  function divLines(N, b) {
    const n = fmt(N), q = r(N / b);
    if (b === 1) return [`${n} ÷ 1 = ${C(n)}`];
    if (b === 2) return [`${n} ÷ 2 = ${C(fmt(q))}`];
    if (b === 10 || b === 100 || b === 1000) return [`${n} ÷ ${b} = ${shiftL(N, Math.round(Math.log10(b)))}`];
    if (b === 4 || b === 8 || b === 16) { const t = Math.round(Math.log2(b)); return [`${n} ÷ ${b} = ${n}${' ÷ 2'.repeat(t)}`, halveChain(N, t)]; }
    if (b === 5 || b === 50) { const z = b === 5 ? 1 : 2, d = r(N * 2); return [`${n} ÷ ${b} = ${n} × 2 ÷ ${P10(z)}`, `${n} × 2 = ${C(fmt(d))}`, `${fmt(d)} ÷ ${P10(z)} = ${shiftL(d, z)}`]; }
    if (b === 25 || b === 250) { const z = b === 25 ? 2 : 3, d = r(N * 4); return [`${n} ÷ ${b} = ${n} × 4 ÷ ${P10(z)}`, `${n} × 4 = ${doubleChain(N, 2)}`, `${fmt(d)} ÷ ${P10(z)} = ${shiftL(d, z)}`]; }
    if (b === 125) { const d = r(N * 8); return [`${n} ÷ 125 = ${n} × 8 ÷ 1000`, `${n} × 8 = ${doubleChain(N, 3)}`, `${fmt(d)} ÷ 1000 = ${shiftL(d, 3)}`]; }
    if (b === 20 || b === 40 || b === 80) {
      const h = b / 10, t = Math.round(Math.log2(h)), d = r(N / 10);
      return [`${n} ÷ ${b} = ${n} ÷ 10 ÷ ${h}`, `${n} ÷ 10 = ${shiftL(N, 1)}`, h === 2 ? `${fmt(d)} ÷ 2 = ${C(fmt(q))}` : halveChain(d, t)];
    }
    return chunkLines(N, b);
  }

  // a/b × N  →  N ÷ b × a
  function fracOfLines(a, b, N) {
    const n = fmt(N), lines = [
      `${a}/${b} × ${n} = ${a}/${b} × ${C(`${n}/1`)}`,
      `${PA(a)}/${PB(b)} × ${PA(n)}/${PB(1)} = (${PA(a)} × ${PA(n)})/(${PB(b)} × ${PB(1)}) = ${C(`${a === 1 ? n : `(${a} × ${n})`}/${b}`)}`,
      `${a === 1 ? n : `(${a} × ${n})`}/${b} = ${n} ÷ ${b}${a === 1 ? '' : ` × ${a}`}`,
      ...divLines(N, b)];
    if (a !== 1) lines.push(mulLine(r(N / b), a));
    return lines;
  }

  // reduce a fraction with friendly common factors
  function friendly(g) { if (g <= 12) return g; for (const c of [1000, 500, 250, 125, 100, 50, 25, 20, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2]) if (g % c === 0) return c; return g; }
  // simplify in steps you can SEE, never "spot the big common factor":
  // both end in 0 → cross off zeros · both even → ÷ 2 · both end in 0/5 → ÷ 5 · digit sums share 3 → ÷ 3
  const dsum = (n) => String(n).split('').map(Number);
  function reduceLines(a, b, lines) {
    if (gcd(a, b) === 1) return [a, b];
    let z = 0; while (a % 10 === 0 && b % 10 === 0 && a > 0) { a /= 10; b /= 10; z++; }
    if (z) lines.push(`${a}${X('0'.repeat(z))}/${b}${X('0'.repeat(z))} = ${C(`${a}/${b}`)}`);
    const step = (f) => {
      let n = 0, chainTxt = `${a}/${b}`;
      while (a % f === 0 && b % f === 0) { a /= f; b /= f; n++; chainTxt += ` → ${a}/${b}`; if (n === 1) var one = [a * f, b * f]; }
      if (n === 1) lines.push(`${one[0]}/${one[1]} = (${one[0]} ÷ ${C(f)})/(${one[1]} ÷ ${C(f)}) = ${C(`${a}/${b}`)}`);
      else if (n > 1) lines.push(`÷ ${C(f)}:  ${chainTxt.replace(/ ([^ ]+)$/, ` ${C('$1')}`)}`);
    };
    step(2); step(5);
    if (a % 3 === 0 && b % 3 === 0) {
      if (Math.max(a, b) > 30) {
        const sa = dsum(a), sb = dsum(b), ta = sa.reduce((x, y) => x + y), tb = sb.reduce((x, y) => x + y);
        lines.push(`${sa.join(' + ')} = ${C(ta)}    ${sb.join(' + ')} = ${C(tb)}    ${ta} ÷ 3 ✓  ${tb} ÷ 3 ✓`);
      }
      step(3);
    }
    const g = gcd(a, b);
    if (g > 1) { lines.push(`${a}/${b} = (${a} ÷ ${C(g)})/(${b} ÷ ${C(g)}) = ${C(`${a / g}/${b / g}`)}`); a /= g; b /= g; }
    return [a, b];
  }

  // a/b → % by making the bottom 100 (or 1000…), then × 100
  function toPctLines(a, b, lines) {
    let P = 100;
    while (P % b !== 0 && P < 1e9) P *= 10;
    const m = P / b, num = a * m;
    if (m > 1) lines.push(`${a}/${b} = (${a} × ${C(m)})/(${b} × ${C(m)}) = ${C(num)}/${P}`);
    if (P === 100) { lines.push(`${num}/100 = ${C(num + '%')}`); return; }
    const dec = r(num / P);
    lines.push(`${num}/${P} = ${num} ÷ ${P} = ${shiftL(num, Math.round(Math.log10(P)))}`);
    lines.push(`${fmt(dec)} × 100 = ${shiftR(dec, 2)} = ${C(fmt(r(dec * 100)) + '%')}`);
  }

  // A ÷ B = ?%  →  add 2 zeros to A first, then divide
  const FRIENDLY_DIV = [1, 2, 4, 5, 8, 10, 16, 20, 25, 40, 50, 80, 100, 125, 250, 1000];
  function whatPctLines(A, B) {
    const p = r(A / B * 100), X = r(A * 100), kB = decs(B), Bi = Math.round(B * P10(kB));
    const easyDiv = (Bi <= 60 || FRIENDLY_DIV.includes(Bi)) && kB <= 2 && placeParts(p).length <= 3;
    if (!easyDiv) return whatPctFracLines(A, B);
    const lines = [`${fmt(A)} ÷ ${fmt(B)} = ${fmt(A)} × 100 ÷ ${fmt(B)}`, `${fmt(A)} × 100 = ${shiftR(A, 2)}`];
    lines.push(...(kB ? decDivLines(X, B).lines : divLines(X, B)));
    lines.push(`${fmt(p)} → ${C(fmt(p) + '%')}`);
    return { lines, v: p };
  }
  // fallback for awkward divisors: simplify the fraction, make the bottom 100, then × 100
  function whatPctFracLines(A, B) {
    const lines = [], k = Math.max(decs(A), decs(B));
    let a = Math.round(A * P10(k)), b = Math.round(B * P10(k));
    if (k > 0) lines.push(`${fmt(A)} ÷ ${fmt(B)} = (${fmt(A)} × ${P10(k)})/(${fmt(B)} × ${P10(k)}) = ${C(`${a}/${b}`)}`);
    else lines.push(`${fmt(A)} ÷ ${fmt(B)} = ${a}/${b}`);
    [a, b] = reduceLines(a, b, lines);
    const p = r(A / B * 100);
    if (b > 1000) { toPctLines(a, b, lines); return { lines, v: p }; }
    lines.push(`${a}/${b} = ${a} × 100 ÷ ${b}`, `${a} × 100 = ${shiftR(a, 2)}`, ...divLines(a * 100, b), `${fmt(p)} → ${C(fmt(p) + '%')}`);
    return { lines, v: p };
  }
  const core = (x) => { let c = x; while (c >= 10 && c % 10 === 0) c /= 10; return c; };

  // simplifying is a bonus for tidy fractions (72/100), but required for monsters (40625/100000)
  function simplifyStep(num, den, lines) {
    const red = [], [n2, d2] = reduceLines(num, den, red);
    if (den >= 10000) return { kind: 'frac', frac: [n2, d2], a: n2 / d2, steps: [...lines, ...red] };
    return { kind: 'frac', frac: [num, den], simple: [n2, d2], a: num / den, steps: [...lines, ...red.map((o) => ({ opt: o }))] };
  }

  /* ---------- Percent of a number ---------- */
  const PF = { 50: [1, 2], 25: [1, 4], 75: [3, 4], 20: [1, 5], 40: [2, 5], 60: [3, 5], 80: [4, 5], 12.5: [1, 8], 37.5: [3, 8], 62.5: [5, 8], 87.5: [7, 8], 150: [3, 2], 125: [5, 4], 250: [5, 2], 2.5: [1, 40] };
  const pctRule = (p) => `${fmt(p)}% = ${fmt(p)} ÷ 100 = ${shiftL(p, 2)}`;

  function pctOfLines(p, n) {
    const v = r(p * n / 100), ps = fmt(p), ns = fmt(n), lines = [];

    // the zeros route: 30% × 400 = 30 × 400 ÷ 100 → multiply, then take 2 zeros off
    if (Number.isInteger(p) && Number.isInteger(n) && p > 0 && n > 0 && !PF[p] &&
        ((core(p) < 10 && core(n) < 100) || (core(n) < 10 && core(p) < 100))) {
      const P = p * n, cp = core(p), cn = core(n), cc = cp * cn, z = String(P).length - String(cc).length;
      lines.push(`${ps}% × ${ns} = ${ps} × ${ns} ÷ 100`);
      if (Math.min(cp, cn) > 1) lines.push(Math.max(cp, cn) < 10 ? mulLine(cp, cn) : mulLine(Math.max(cp, cn), Math.min(cp, cn)));
      if (z > 0) lines.push(`${ps} × ${ns} = ${cc}${C('0'.repeat(z))}`);
      lines.push(`${fmt(P)} ÷ 100 = ${shiftL(P, 2)}`);
      return { lines, v };
    }

    // swap: 36% × 25 = 25% × 36
    if (Number.isInteger(n) && n <= 100 && PF[n] && !PF[p] && Number.isInteger(p) && p > 10) {
      const [a, b] = PF[n];
      lines.push(`${ps}% × ${ns} = ${C(ns + '%')} × ${C(ps)}`);
      lines.push(`${ns}% = ${a}/${b}`);
      lines.push(...fracOfLines(a, b, p));
      return { lines, v };
    }
    // friendly fraction: 12.5% = 1/8
    if (PF[p]) {
      const [a, b] = PF[p];
      lines.push(`${ps}% = ${C(`${a}/${b}`)}`);
      lines.push(...fracOfLines(a, b, n));
      return { lines, v };
    }
    // chunks of 10%, 1%, 0.1%
    const ip = Math.floor(p + 1e-9), f = r(p - ip);
    const H = Math.floor(ip / 100), T = Math.floor((ip % 100) / 10), O = ip % 10;
    const ten = r(n / 10), one = r(n / 100), terms = [];
    let hasTen = false, hasOne = false;
    const tenL = () => { if (!hasTen) { lines.push(`10% = ${ns} ÷ 10 = ${shiftL(n, 1)}`); hasTen = true; } };
    const oneL = () => { if (!hasOne) { lines.push(`1% = ${ns} ÷ 100 = ${shiftL(n, 2)}`); hasOne = true; } };
    const mult = (label, base, k) => { if (k > 1) lines.push(`${label}% = ${mulLine(base, k)}`); return r(base * k); };

    if (H > 0) { lines.push(H === 1 ? `100% = ${C(ns)}` : `${H}00% = ${mulLine(n, H)}`); terms.push(['+', r(n * H)]); }
    if (O === 5) {
      tenL();
      if (T > 0) terms.push(['+', mult(`${T}0`, ten, T)]);
      const five = r(ten / 2);
      lines.push(`5% = ${fmt(ten)} ÷ 2 = ${C(fmt(five))}`);
      terms.push(['+', five]);
    } else if (O >= 7 && T < 9) {
      const U = T + 1, k = 10 - O;
      tenL(); terms.push(['+', mult(`${U}0`, ten, U)]);
      oneL(); terms.push(['−', mult(k, one, k)]);
    } else {
      if (T > 0) { tenL(); terms.push(['+', mult(`${T}0`, ten, T)]); }
      if (O > 0) { oneL(); terms.push(['+', mult(O, one, O)]); }
    }
    if (f > 0) {
      if (f === 0.5 || f === 0.25 || f === 0.75) {
        oneL();
        if (f === 0.5) { const x = r(one / 2); lines.push(`0.5% = ${fmt(one)} ÷ 2 = ${C(fmt(x))}`); terms.push(['+', x]); }
        else {
          const qq = r(one / 4);
          lines.push(`0.25% = ${fmt(one)} ÷ 4 = ${halveChain(one, 2)}`);
          if (f === 0.25) terms.push(['+', qq]);
          else { lines.push(`0.75% = ${mulLine(qq, 3)}`); terms.push(['+', r(qq * 3)]); }
        }
      } else {
        const th = r(n / 1000), k = Math.round(f * 10);
        lines.push(`0.1% = ${ns} ÷ 1000 = ${shiftL(n, 3)}`);
        terms.push(['+', mult(fmt(f), th, k)]);
      }
    }
    if (terms.length > 1) {
      const expr = terms.map(([s, val], i) => (i === 0 ? '' : ` ${s} `) + fmt(val)).join('');
      lines.push(`${expr} = ${C(fmt(v))}`);
    }
    return { lines, v };
  }

  // n ± p%
  function pctChangeLines(n, p, up) {
    const sign = up ? '+' : '−', lines = [];
    lines.push(`${fmt(n)} ${sign} ${fmt(p)}% = ${fmt(n)} ${sign} (${fmt(p)}% × ${fmt(n)})`);
    const s = pctOfLines(p, n);
    lines.push(...s.lines);
    const v = r(up ? n + s.v : n - s.v);
    lines.push(`${fmt(n)} ${sign} ${fmt(s.v)} = ${C(fmt(v))}`);
    return { lines, v, mult: r(up ? 1 + p / 100 : 1 - p / 100) };
  }

  // x × y with decimals: drop the points, multiply, put them back
  function decMulLines(x, y) {
    const dx = decs(x), dy = decs(y), X1 = Math.round(x * P10(dx)), Y1 = Math.round(y * P10(dy));
    const lines = [], conv = [];
    if (dx) conv.push(`${fmt(x)} → ${C(X1)} ${RA(dx)}`);
    if (dy) conv.push(`${fmt(y)} → ${C(Y1)} ${RA(dy)}`);
    if (conv.length) lines.push(conv.join('    '));
    lines.push(...prodLines(X1, Y1));
    const k = dx + dy, P = X1 * Y1, v = r(x * y);
    if (k) {
      if (dx && dy) lines.push(`${dx} + ${dy} = ${C(k)}  ${LA(k)}`);
      lines.push(`${P} → ${shiftL(P, k)}`);
    }
    return { lines, v };
  }
  // x ÷ z with decimal z: move both points until z is whole
  function decDivLines(x, z) {
    const k = decs(z), lines = [];
    const X1 = r(x * P10(k)), Z = Math.round(z * P10(k));
    if (k) {
      lines.push(`${fmt(x)} ÷ ${fmt(z)} = (${fmt(x)} × ${P10(k)}) ÷ (${fmt(z)} × ${P10(k)})`);
      lines.push(`${fmt(x)} → ${shiftR(x, k)}    ${fmt(z)} → ${shiftR(z, k)}`);
    }
    lines.push(...divLines(X1, Z));
    return { lines, v: r(x / z) };
  }
  // place-by-place addition
  function addLines(a, b) {
    const ma = placeMap(a), mb = placeMap(b), lines = [], sums = [];
    const places = [...new Set([...ma.keys(), ...mb.keys()])].sort((x, y) => y - x);
    for (const p of places) {
      const da = r((ma.get(p) || 0) * P10(p)), db = r((mb.get(p) || 0) * P10(p));
      if (!da && !db) continue;
      const s = r(da + db); sums.push(s);
      lines.push(`${fmt(da)} + ${fmt(db)} = ${C(fmt(s))}`);
    }
    lines.push(`${sums.map(fmt).join(' + ')} = ${C(fmt(r(a + b)))}`);
    return lines;
  }

  /* ---------- Pools ---------- */
  function pPct(d) {
    if (d === 'easy') return pick([1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90]);
    if (d === 'medium') return chance(0.8) ? ri(2, 99) : pick([12.5, 2.5, 7.5, 0.5, 150, 120, 37.5, 62.5, 1.5, 17.5]);
    const fr = pick([0.5, 0.25, 0.75, 0.2, 0.4, 0.6, 0.8]);
    return r(pick([ri(1, 99) + fr, ri(1, 99) + fr, ri(0, 9) + fr, ri(101, 199), ri(11, 99) + 0.5, 112.5, 137.5, 87.5, ri(11, 99)]));
  }
  function nPct(d) {
    if (d === 'easy') return r(pick([ri(2, 50) * 10, ri(11, 99), ri(101, 999) / 10]));
    if (d === 'medium') return r(pick([ri(101, 999), ri(101, 999) / 10, ri(1001, 9999) / 10, ri(21, 99)]));
    return r(pick([ri(1001, 9999) / 100, ri(1001, 9999), ri(11, 999) / 1000, ri(10001, 99999) / 10, ri(101, 999) / 100]));
  }

  /* =====================================================================
     TRICKS
     ===================================================================== */
  const CATS = { pct: 'Percent', whatpct: 'What percent?', pctchg: 'Percent change', frac: 'Fractions', dec: 'Decimals', mul: 'Multiply ×', div: 'Divide ÷', addsub: 'Add / Subtract' };
  const TRICKS = [];
  const add = (t) => TRICKS.push(Object.assign({ tags: [t.cat] }, t));
  const CIRC = ['①', '②', '③', '④'];
  function chain(stages) { const out = []; stages.forEach((s, i) => { out.push({ h: `${CIRC[i]}  ${s.h}` }); out.push(...s.lines); }); return out; }

  /* ----- % ----- */
  add({ id: 'pctOf', cat: 'pct', name: '% of a number', diffs: ['easy', 'medium', 'hard'], make(d) {
    let p = pPct(d); const n = nPct(d);
    if (d === 'hard' && n < 1) p = pPct('medium');
    const s = pctOfLines(p, n);
    return { q: `${fmt(p)}% of ${fmt(n)}`, a: s.v, rule: pctRule(p), steps: s.lines };
  } });

  add({ id: 'pctSwap', cat: 'pct', name: '% swap: x% of y = y% of x', diffs: ['medium', 'hard'], make(d) {
    const n = pick(d === 'medium' ? [25, 50, 20, 75] : [25, 75, 40, 12.5, 20, 50, 60, 80]);
    const p = d === 'medium' ? riWhere(11, 99, (x) => !PF[x]) : r(pick([ri(101, 999) / 10, ri(101, 499), ri(1001, 9999) / 100]));
    if (PF[p]) return null;
    const [a, b] = PF[n];
    const lines = [`${fmt(p)}% × ${fmt(n)} = ${C(fmt(n) + '%')} × ${C(fmt(p))}`, `${fmt(n)}% = ${a}/${b}`, ...fracOfLines(a, b, p)];
    return { q: `${fmt(p)}% of ${fmt(n)}`, a: r(p * n / 100), rule: `${fmt(p)}% × ${fmt(n)} = ${fmt(n)}% × ${fmt(p)}`, steps: lines };
  } });

  /* ----- What % ----- */
  add({ id: 'whatPct', cat: 'whatpct', name: 'What % is it? (÷, then × 100)', diffs: ['easy', 'medium', 'hard'], make(d) {
    // build it from a hidden fraction a/b (b only has 2s and 5s, so the % is exact), scaled by s
    const b = pick({ easy: [2, 4, 5, 10, 20, 25, 50], medium: [4, 5, 8, 10, 20, 25, 40, 50], hard: [8, 16, 40, 80, 125, 200, 32, 250, 25] }[d]);
    const a = (d === 'hard' && chance(0.3)) ? riWhere(b + 1, 2 * b, (x) => gcd(x, b) === 1) : coprimeBelow(b);
    const sc = d === 'easy' ? ri(2, 12) : d === 'medium' ? r(pick([ri(2, 15), ri(2, 15), 1.5, 2.5, 0.5, 3.5, 1.2])) : r(pick([ri(2, 19), 0.3, 0.6, 1.2, 2.4, 4.5, 0.15, 1.8, 3.6, 7, 11, 13, 0.9]));
    const A = r(a * sc), B = r(b * sc), p = r(a / b * 100);
    if (decs(A) > (d === 'hard' ? 3 : 1) || decs(B) > (d === 'hard' ? 2 : 1)) return null;
    const s = whatPctLines(A, B);
    return { q: `${fmt(A)} ÷ ${fmt(B)}`, a: p, unit: '%', rule: `${fmt(A)} ÷ ${fmt(B)} × 100 = ?%`, steps: s.lines };
  } });

  add({ id: 'pctReverse', cat: 'whatpct', name: 'Reverse %: find the whole', diffs: ['medium', 'hard'], make(d) {
    const p = d === 'medium' ? pick([5, 10, 20, 25, 4, 8, 15, 30, 40, 50, 75, 12, 60]) : pick([12, 15, 16, 24, 35, 45, 6, 18, 36, 125, 64, 32]);
    const W = d === 'medium' ? pick([ri(12, 99) * 2, ri(11, 60) * 10, ri(101, 400)]) : r(pick([ri(101, 999), ri(101, 999) / 10, ri(1001, 4999)]));
    const A = r(W * p / 100);
    if (decs(A) > (d === 'medium' ? 2 : 3)) return null;
    const A100 = r(A * 100);
    const lines = [`${fmt(p)}% × ? = ${fmt(A)}`, `? = ${fmt(A)} ÷ ${fmt(p)}% = ${fmt(A)} × 100 ÷ ${fmt(p)}`, `${fmt(A)} × 100 = ${shiftR(A, 2)}`, ...divLines(A100, p)];
    return { q: `${fmt(p)}% of ? = ${fmt(A)}`, a: W, rule: `÷ ${fmt(p)}% = × 100 ÷ ${fmt(p)}`, steps: lines };
  } });

  /* ----- % change ----- */
  // two steps (find the %, then add/subtract it), so it starts at Medium
  add({ id: 'pctChange', cat: 'pctchg', name: '% increase / decrease', diffs: ['medium', 'hard'], make(d) {
    const up = chance(0.5);
    let n, p;
    if (d === 'medium' && chance(0.5)) {   // round numbers: 190 − 30%, 200 − 25%, 80 + 10%
      n = pick([ri(2, 20) * 10, ri(1, 9) * 100, ri(2, 10) * 20]); p = pick([10, 20, 25, 50, 5, 30, 40, 75]);
      if (!Number.isInteger(r(n * p / 100))) return null;
    } else if (d === 'medium') { n = r(pick([ri(2, 99) * 10, ri(101, 999), ri(101, 999) / 10])); p = pick([5, 10, 15, 20, 25, 30, 40, 50, ri(2, 49)]); }
    else { n = r(pick([ri(1001, 9999) / 100, ri(1001, 9999), ri(101, 999) / 10])); p = pPct('hard'); if (!up && p >= 100) p = r(p - 100) || 37.5; }
    const s = pctChangeLines(n, p, up);
    return { q: `${fmt(n)} ${up ? '+' : '−'} ${fmt(p)}%`, a: s.v, rule: `${up ? '+' : '−'}${fmt(p)}% = × ${fmt(s.mult)}`, steps: s.lines };
  } });

  /* ----- Fractions ----- */
  add({ id: 'fracOf', cat: 'frac', name: 'Fraction of a number (÷ bottom, × top)', diffs: ['easy', 'medium', 'hard'], make(d) {
    let b, q;
    if (d === 'easy') { b = pick([2, 3, 4, 5, 10]); q = ri(2, 30); }
    else if (d === 'medium') { b = pick([3, 4, 5, 6, 8, 9, 12]); q = r(pick([ri(2, 99), ri(11, 99) / 10])); }
    else { b = pick([7, 8, 12, 15, 16, 25, 40, 24, 125]); q = r(pick([ri(101, 999) / 100, ri(11, 99) / 1000, ri(21, 199)])); }
    const a = coprimeBelow(b), N = r(q * b);
    return { q: `${a}/${b} of ${fmt(N)}`, a: r(q * a), rule: `${a}/${b} × ${fmt(N)} = ${fmt(N)} ÷ ${b} × ${a}`, steps: fracOfLines(a, b, N) };
  } });

  const FRAC_DEN = { easy: [2, 4, 5, 10, 20, 25, 50], medium: [8, 20, 25, 40, 50, 16], hard: [16, 32, 40, 80, 125, 200, 64, 250, 8] };
  add({ id: 'fracToPct', cat: 'frac', name: 'Fraction → % (make the bottom 100)', diffs: ['easy', 'medium', 'hard'], make(d) {
    const b = pick(FRAC_DEN[d]);
    const a = (d === 'hard' && chance(0.3)) ? riWhere(b + 1, 3 * b, (x) => gcd(x, b) === 1) : coprimeBelow(b);
    const lines = []; toPctLines(a, b, lines);
    return { q: `${a}/${b}`, a: r(a / b * 100), unit: '%', rule: `${a}/${b} = ?/100 = ?%`, steps: lines };
  } });

  add({ id: 'pctToFrac', cat: 'frac', name: '% → fraction (put it over 100)', diffs: ['easy', 'medium', 'hard'], make(d) {
    const b = pick(FRAC_DEN[d]), a = coprimeBelow(b);
    const p = r(a / b * 100), k = decs(p), lines = [`${fmt(p)}% = ${fmt(p)}/100`];
    const num = Math.round(p * P10(k)), den = 100 * P10(k);
    if (k) lines.push(`${fmt(p)}/100 = (${fmt(p)} × ${P10(k)})/(100 × ${P10(k)}) = ${C(`${num}/${den}`)}`);
    else lines[0] = `${fmt(p)}% = ${C(`${num}/100`)}`;
    return Object.assign({ q: `${fmt(p)}%`, rule: '% = ?/100' }, simplifyStep(num, den, lines));
  } });

  add({ id: 'fracAddSub', cat: 'frac', name: 'Add / subtract fractions: butterfly method', diffs: ['easy', 'medium', 'hard'], make(d) {
    let b, e;
    if (d === 'easy') { b = pick([2, 3, 4, 5]); e = b * pick([2, 3]); if (chance(0.5)) [b, e] = [e, b]; }
    else if (d === 'medium') { b = ri(2, 9); e = riWhere(2, 12, (x) => x !== b); }
    else { b = ri(4, 15); e = riWhere(4, 15, (x) => x !== b && x * b <= 180); }
    let a = coprimeBelow(b), c = coprimeBelow(e), op = chance(0.5) ? '+' : '−';
    if (op === '−' && a / b < c / e) { [a, b, c, e] = [c, e, a, b]; }
    if (a * e === c * b) op = '+';
    // 🦋 butterfly: cross-multiply for the wings, multiply the bottoms for the body
    const w1 = a * e, w2 = c * b, body = b * e, num = op === '+' ? w1 + w2 : w1 - w2, lines = [];
    lines.push(`🦋 ${PA(a)}/${b} ${op} ${c}/${PA(e)} → ${PA(a)} × ${PA(e)} = ${C(w1)}`);
    lines.push(`🦋 ${a}/${PB(b)} ${op} ${PB(c)}/${e} → ${PB(c)} × ${PB(b)} = ${C(w2)}`);
    lines.push(`🦋 ${a}/${PC(b)} ${op} ${c}/${PC(e)} → ${PC(b)} × ${PC(e)} = ${C(body)}`);
    lines.push(`(${PA(w1)} ${op} ${PB(w2)})/${PC(body)} = ${C(`${num}/${body}`)}`);
    const [n2, d2] = reduceLines(num, body, lines);
    return { q: `${a}/${b} ${op} ${c}/${e}`, kind: 'frac', frac: [n2, d2], a: n2 / d2, rule: `🦋 ${a}/${b} ✕ ${c}/${e}`, steps: lines };
  } });

  add({ id: 'fracMulDiv', cat: 'frac', name: '× fractions straight across · ÷ crosswise', diffs: ['easy', 'medium', 'hard'], make(d) {
    const lim = d === 'easy' ? 9 : d === 'medium' ? 12 : 30;
    for (let t = 0; t < 2000; t++) {
      const a = ri(1, lim), b = ri(2, lim), c = ri(1, lim), e = ri(2, lim);
      if (gcd(a, b) !== 1 || gcd(c, e) !== 1) continue;
      const g1 = gcd(a, e), g2 = gcd(c, b);
      if (g1 * g2 < (d === 'easy' ? 1 : d === 'medium' ? 2 : 6)) continue;
      const isDiv = chance(0.5), lines = [];
      let q = `${a}/${b} × ${c}/${e}`;
      if (isDiv) { q = `${a}/${b} ÷ ${e}/${c}`; lines.push(`${PA(a)}/${PB(b)} ÷ ${PB(e)}/${PA(c)} = (${PA(a)} × ${PA(c)})/(${PB(b)} × ${PB(e)})`); }
      else lines.push(`${PA(a)}/${PB(b)} × ${PA(c)}/${PB(e)} = (${PA(a)} × ${PA(c)})/(${PB(b)} × ${PB(e)})`);
      const dv = (x, g) => (g > 1 ? `(${x} ÷ ${C(g)})` : `${x}`);
      if (g1 * g2 > 1) lines.push(`(${dv(a, g1)} × ${dv(c, g2)})/(${dv(b, g2)} × ${dv(e, g1)}) = (${C(a / g1)} × ${C(c / g2)})/(${C(b / g2)} × ${C(e / g1)})`);
      const num = (a / g1) * (c / g2), den = (b / g2) * (e / g1);
      lines.push(`(${a / g1} × ${c / g2})/(${b / g2} × ${e / g1}) = ${C(`${num}/${den}`)}`);
      const [n2, d2] = reduceLines(num, den, lines);
      return { q, kind: 'frac', frac: [n2, d2], a: n2 / d2, rule: isDiv ? '÷ → ✕' : '× → ⇉', steps: lines };
    }
    return null;
  } });

  /* ----- Decimals ----- */
  add({ id: 'decMul', cat: 'dec', name: 'Decimal × decimal (count the places)', diffs: ['easy', 'medium', 'hard'], make(d) {
    let X1, Y1, dx, dy;
    if (d === 'easy') { X1 = ri(2, 9); Y1 = ri(2, 9); dx = 1; dy = pick([0, 1]); }
    else if (d === 'medium') { X1 = pick([ri(2, 9), riWhere(11, 25, noEnd0)]); Y1 = ri(2, 9); dx = pick([1, 2]); dy = pick([1, 2]); }
    else { X1 = riWhere(11, 99, noEnd0); Y1 = pick([riWhere(11, 99, noEnd0), riWhere(101, 999, noEnd0)]); dx = pick([1, 2, 3]); dy = pick([1, 2]); }
    const x = r(X1 / P10(dx)), y = r(Y1 / P10(dy)), s = decMulLines(x, y);
    return { q: `${fmt(x)} × ${fmt(y)}`, a: s.v, rule: '0.1 × 0.1 = 0.01', steps: s.lines };
  } });

  add({ id: 'decDiv', cat: 'dec', name: '÷ a decimal (move both points)', diffs: ['easy', 'medium', 'hard'], make(d) {
    let z, ans;
    if (d === 'easy') { z = pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 0.9]); ans = ri(2, 20); }
    else if (d === 'medium') { z = r(pick([ri(2, 9), 12, 15, 25]) / P10(pick([1, 2]))); ans = r(pick([ri(2, 60), ri(11, 99) / 10])); }
    else { z = r(pick([3, 4, 6, 7, 8, 9, 12, 15, 16, 24, 25, 48]) / P10(pick([2, 3]))); ans = r(pick([ri(101, 999), ri(101, 999) / 10])); }
    const x = r(ans * z);
    if (decs(x) > 5) return null;
    const s = decDivLines(x, z);
    return { q: `${fmt(x)} ÷ ${fmt(z)}`, a: ans, rule: `÷ ${fmt(z)} = (× ${P10(decs(z))}) ÷ (${fmt(z)} × ${P10(decs(z))})`, steps: s.lines };
  } });

  add({ id: 'decToFrac', cat: 'dec', name: 'Decimal → fraction', diffs: ['easy', 'medium', 'hard'], make(d) {
    const b = pick(FRAC_DEN[d]), a = coprimeBelow(b), x = r(a / b), k = decs(x);
    const I = Math.round(x * P10(k)), lines = [`${fmt(x)} → ${I} ${RA(k)} = ${C(`${I}/${P10(k)}`)}`];
    return Object.assign({ q: fmt(x), rule: `0.${'_'.repeat(k)} = ?/1${'0'.repeat(k)}` }, simplifyStep(I, P10(k), lines));
  } });

  /* ----- Multiply ----- */
  add({ id: 'x5', cat: 'mul', name: '× 5 = × 10 ÷ 2', diffs: ['easy', 'medium'], make(d) {
    const n = d === 'easy' ? pick([ri(12, 99), ri(101, 499)]) : r(pick([ri(101, 999) / 10, ri(1001, 9999), ri(101, 999) / 100]));
    const t = r(n * 10), v = r(n * 5);
    if (Number.isInteger(n) && n % 2 === 0)   // even: halve first, then the × 10 is just a 0
      return { q: `${fmt(n)} × 5`, a: v, rule: '× 5 = ÷ 2 × 10', steps: [...halfLines(n), `${fmt(n / 2)} × 10 = ${fmt(n / 2)}${C('0')}`] };
    return { q: `${fmt(n)} × 5`, a: v, rule: '× 5 = × 10 ÷ 2', steps: [`${fmt(n)} × 10 = ${shiftR(n, 1)}`, ...halfLines(t)] };
  } });

  add({ id: 'x25', cat: 'mul', name: '× 25 = × 100 ÷ 4', diffs: ['medium', 'hard'], make(d) {
    const n = d === 'medium' ? pick([ri(12, 99), ri(101, 400)]) : r(pick([ri(101, 999) / 10, ri(1001, 4999), ri(101, 999) / 100]));
    const h = r(n * 100);
    return { q: `${fmt(n)} × 25`, a: r(n * 25), rule: '× 25 = × 100 ÷ 4', steps: [`${fmt(n)} × 100 = ${shiftR(n, 2)}`, `${fmt(h)} ÷ 4 = ${fmt(h)} ÷ 2 ÷ 2`, halveChain(h, 2)] };
  } });

  add({ id: 'x125', cat: 'mul', name: '× 125 = × 1000 ÷ 8', diffs: ['hard'], make() {
    const n = r(pick([ri(12, 99), ri(101, 999), ri(101, 999) / 10]));
    const h = r(n * 1000);
    return { q: `${fmt(n)} × 125`, a: r(n * 125), rule: '× 125 = × 1000 ÷ 8', steps: [`${fmt(n)} × 1000 = ${shiftR(n, 3)}`, `${fmt(h)} ÷ 8 = ${fmt(h)} ÷ 2 ÷ 2 ÷ 2`, halveChain(h, 3)] };
  } });

  add({ id: 'x9', cat: 'mul', name: '× 9 / × 99 (round up, take back)', diffs: ['easy', 'medium', 'hard'], make(d) {
    let n, k;
    if (d === 'easy') { k = 9; n = ri(12, 99); }
    else if (d === 'medium') [k, n] = pick([[99, ri(12, 99)], [9, ri(101, 999)], [99, ri(101, 499)], [98, ri(12, 99)]]);
    else [k, n] = pick([[99, r(ri(101, 999) / 10)], [999, ri(101, 999)], [98, ri(101, 999)], [9, r(ri(1001, 9999) / 100)], [99, r(ri(1001, 9999) / 100)]]);
    const B = k === 98 ? 100 : k + 1, m = B - k, nB = r(n * B), nm = r(n * m), v = r(n * k);
    const lines = [`${fmt(n)} × ${k} = ${fmt(n)} × ${C(B)} − ${fmt(n)} × ${C(m)}`, `${fmt(n)} × ${B} = ${shiftR(n, Math.round(Math.log10(B)))}`];
    if (m > 1) lines.push(`${fmt(n)} × ${m} = ${C(fmt(nm))}`);
    lines.push(`${fmt(nB)} − ${fmt(nm)} = ${C(fmt(v))}`);
    return { q: `${fmt(n)} × ${k}`, a: v, rule: `× ${k} = × ${B} − × ${m}`, steps: lines };
  } });

  add({ id: 'x11', cat: 'mul', name: '× 11 (spread the digits, add neighbours)', diffs: ['easy', 'medium', 'hard'], make(d) {
    let n;
    if (d === 'easy') n = riWhere(12, 99, (z) => Math.floor(z / 10) + (z % 10) < 10 && z % 10 !== 0);
    else if (d === 'medium') n = riWhere(12, 99, (z) => Math.floor(z / 10) + (z % 10) >= 10);
    else n = ri(101, 999);
    const ds = String(n).split('').map(Number), last = ds.length - 1, cols = [ds[0]];
    for (let i = 0; i < last; i++) cols.push(ds[i] + ds[i + 1]);
    cols.push(ds[last]);
    const lines = [`${n} × 11 → ${[String(ds[0]), ...ds.slice(0, last).map((x, i) => `${x} + ${ds[i + 1]}`), String(ds[last])].join(' | ')}`];
    lines.push(`→ ${cols.map((c, i) => (i === 0 || i === cols.length - 1 ? `${c}` : C(c))).join(' | ')}`);
    if (cols.some((c, i) => i > 0 && c >= 10)) {
      let carry = 0; const disp = [];
      for (let i = cols.length - 1; i >= 0; i--) {
        const tot = cols[i] + carry;
        let s = carry ? `${cols[i]} + ${C(carry)}` : `${cols[i]}`;
        if (i > 0 && tot >= 10) { s += `${carry ? ` = ${tot}` : ''} → ${C(tot % 10)}`; carry = 1; }
        else { if (carry) s += ` = ${C(tot)}`; carry = 0; }
        disp.unshift(s);
      }
      lines.push(`→ ${disp.join(' | ')}`);
    }
    lines.push(`= ${C(n * 11)}`);
    return { q: `${n} × 11`, a: n * 11, rule: '× 11 = × 10 + × 1', steps: lines };
  } });

  add({ id: 'x4x8', cat: 'mul', name: '× 4 / × 8 (keep doubling)', diffs: ['easy', 'medium'], make(d) {
    const k = d === 'easy' ? 4 : 8, t = k === 4 ? 2 : 3;
    const n = d === 'easy' ? ri(12, 99) : r(pick([ri(12, 99), ri(101, 999) / 10, ri(101, 299)]));
    return { q: `${fmt(n)} × ${k}`, a: r(n * k), rule: `× ${k} =${' × 2'.repeat(t)}`, steps: [`${fmt(n)} × ${k} = ${fmt(n)}${' × 2'.repeat(t)}`, doubleChain(n, t)] };
  } });

  function sqLine(n) {
    if (n % 10 === 5) { const a = (n - 5) / 10; return a >= 10 ? `${n}² → ${mulLine(a, a + 1)} | 25 → ${C(n * n)}` : `${n}² → ${a} × ${a + 1} = ${a * (a + 1)} | 25 → ${C(n * n)}`; }
    const m = n / 10; return `${n}² = ${m}² & 00 → ${m * m}${C('00')}`;
  }
  add({ id: 'near100', cat: 'mul', name: 'Near 100 / 1000: subtract crosswise', diffs: ['easy', 'medium', 'hard'], make(d) {
    let base, x, y;
    if (d === 'easy') { base = 100; x = ri(91, 99); y = ri(91, 99); }
    else if (d === 'medium') [base, x, y] = pick([[100, ri(85, 99), ri(85, 99)], [100, ri(101, 112), ri(101, 112)]]);
    else [base, x, y] = pick([[1000, ri(985, 999), ri(985, 999)], [1000, ri(1001, 1025), ri(1001, 1025)], [100, ri(78, 95), ri(78, 95)], [100, ri(91, 99), ri(101, 109)]]);
    if (x === base || y === base) return null;
    const dx = x - base, dy = y - base, left = x + dy, right = dx * dy, z = String(base).length - 1, v = x * y;
    const gap = (n, dd) => (dd < 0 ? `${base} − ${n} = ${C(-dd)}` : `${n} − ${base} = ${C(dd)}`);
    const lines = [`${gap(x, dx)}    ${gap(y, dy)}`];
    lines.push(`${x} ${dy < 0 ? '−' : '+'} ${Math.abs(dy)} = ${C(left)}${L('first half')}`);
    lines.push(`${dx < 0 ? -dx : dx} × ${dy < 0 ? -dy : dy} = ${C(Math.abs(right))}${right < 0 ? '  (−)' : ''}${L(right < 0 ? 'second half (take it away)' : 'second half')}`);
    if (right >= 0 && right < P10(z)) {
      lines.push(`${left} | ${C(String(right).padStart(z, '0'))} → ${C(v)}${L(String(right).length < z ? `stick them together · second half needs ${z} digits (${right} → ${String(right).padStart(z, '0')})` : 'stick them together')}`);
    } else if (right >= 0) {
      const carry = Math.floor(right / P10(z)), rest = right % P10(z);
      lines.push(`${left} | ${right} → ${left} + ${C(carry)} | ${String(rest).padStart(z, '0')} → ${C(v)}${L('second half too long → carry ' + carry + ' into first half')}`);
    } else {
      lines.push(`${left}${'0'.repeat(z)} − ${-right} = ${C(v)}${L(`first half & ${'0'.repeat(z)}, then − second half`)}`);
    }
    return { q: `${x} × ${y}`, a: v, rule: `${gap(x, dx).replace(/\[\[|\]\]/g, '')} · ${gap(y, dy).replace(/\[\[|\]\]/g, '')} → ✕`, steps: lines };
  } });

  add({ id: 'sq5', cat: 'mul', name: 'Squaring numbers ending in 5', diffs: ['medium', 'hard'], make(d) {
    let a, k = 0;
    if (d === 'medium') a = ri(1, 9);
    else if (chance(0.5)) a = ri(10, 19);
    else { a = ri(1, 9); k = pick([1, 2]); }
    const xi = a * 10 + 5, vi = xi * xi, x = r(xi / P10(k)), v = r(x * x), prod = a * (a + 1), lines = [];
    if (k) lines.push(`${fmt(x)}² → ${C(xi)}² ${RA(k)}`);
    lines.push(a >= 10 ? `${xi}² → ${mulLine(a, a + 1)}` : `${xi}² → ${a} × ${a + 1} = ${C(prod)}`);
    lines.push(`${prod} | 25 → ${C(vi)}`);
    if (k) lines.push(`${k} + ${k} = ${2 * k}  ${LA(2 * k)}    ${vi} → ${shiftL(vi, 2 * k)}`);
    return { q: `${fmt(x)}²`, a: v, rule: '5 × 5 = 25', steps: lines };
  } });

  add({ id: 'diffSq', cat: 'mul', name: 'Same distance from a round number: (n − d)(n + d) = n² − d²', diffs: ['medium', 'hard'], make(d) {
    let n, dd, k = 0;
    if (d === 'medium') { n = ri(2, 9) * 10; dd = ri(1, 4); }
    else { n = pick([ri(3, 9) * 10, 100, 110, 120, 150, 200, 25, 35, 45, 55, 65, 75, 85, 95]); dd = ri(1, 9); if (dd >= n / 2) dd = 2; if (chance(0.25)) k = 1; }
    const xi = n - dd, yi = n + dd, vi = xi * yi, x = r(xi / P10(k)), y = r(yi / P10(k)), lines = [];
    if (k) lines.push(`${fmt(x)} × ${fmt(y)} → ${C(xi)} × ${C(yi)}  ${RA(k)} ${RA(k)}`);
    lines.push(`${xi} × ${yi} = (${n} − ${C(dd)}) × (${n} + ${C(dd)})`);
    lines.push(`= ${n}² − ${dd}²`);
    lines.push(sqLine(n));
    lines.push(`${n * n} − ${dd * dd} = ${C(vi)}`);
    if (k) lines.push(`${vi} → ${shiftL(vi, 2 * k)}`);
    return { q: `${fmt(x)} × ${fmt(y)}`, a: r(x * y), rule: '', steps: lines };
  } });

  add({ id: 'nearSq', cat: 'mul', name: 'Squaring near a round number', diffs: ['medium', 'hard'], make(d) {
    const x = d === 'medium' ? riWhere(11, 39, (z) => z % 5 !== 0) : pick([riWhere(41, 99, (z) => z % 5 !== 0), ri(101, 109), riWhere(191, 199, (z) => z % 5 !== 0)]);
    let B, dd, up;
    const h = Math.round(x / 100) * 100;
    if (x > 100 && Math.abs(x - h) < 10) { B = h; up = h > x; dd = Math.abs(x - h); }
    else { const m = x % 10; up = m > 5; dd = up ? 10 - m : m; B = up ? x + dd : x - dd; }
    const O = up ? x - dd : x + dd;
    const lines = [`${x}² = (${x} ${up ? '+' : '−'} ${C(dd)}) × (${x} ${up ? '−' : '+'} ${C(dd)}) + ${C(dd)}²`, `= ${C(B)} × ${C(O)} + ${dd * dd}`, ...timesRoundLines(O, B), `${B * O} + ${dd * dd} = ${C(x * x)}`];
    return { q: `${x}²`, a: x * x, rule: `${x}² = ${B} × ${O} + ${dd}²`, steps: lines };
  } });

  add({ id: 'roundMul', cat: 'mul', name: 'Round one number, then fix it', diffs: ['easy', 'medium', 'hard'], make(d) {
    let a, b;
    if (d === 'easy') { a = ri(3, 9); b = ri(1, 9) * 10 + pick([8, 9]); }
    else if (d === 'medium') [a, b] = pick([[ri(3, 9), ri(1, 9) * 100 + pick([97, 98, 99])], [ri(3, 9), ri(10, 99) * 10 + pick([8, 9])], [riWhere(11, 30, noEnd0), ri(2, 9) * 10 + pick([9, 8, 1, 2])]]);
    else [a, b] = pick([[riWhere(11, 99, noEnd0), riWhere(11, 99, (z) => [1, 2, 8, 9].includes(z % 10))], [riWhere(11, 99, noEnd0), r(ri(2, 9) * 10 - pick([0.1, 0.2, 0.5]))], [ri(101, 999), ri(1, 9) * 10 + pick([9, 8])]]);
    return { q: `${fmt(a)} × ${fmt(b)}`, a: r(a * b), rule: '', steps: roundLines(a, b) };
  } });

  add({ id: 'splitMul', cat: 'mul', name: 'Split by place value', diffs: ['easy', 'medium', 'hard'], make(d) {
    let a, k;
    if (d === 'easy') { a = riWhere(12, 99, noEnd0); k = ri(3, 9); }
    else if (d === 'medium') { a = riWhere(101, 999, noEnd0); k = ri(3, 9); }
    else [a, k] = pick([[riWhere(1001, 9999, noEnd0), ri(3, 9)], [r(riWhere(101, 999, noEnd0) / 100), ri(3, 9)], [riWhere(101, 999, noEnd0), ri(11, 19)]]);
    const v = r(a * k), lines = [];
    if (k >= 10) {
      const k1 = 10, k2 = k - 10;
      lines.push(`${fmt(a)} × ${k} = ${fmt(a)} × (${C(k1)} + ${C(k2)})`, `${fmt(a)} × 10 = ${shiftR(a, 1)}`, mulLine(a, k2), `${fmt(r(a * 10))} + ${fmt(r(a * k2))} = ${C(fmt(v))}`);
    } else {
      const parts = mergeParts(placeParts(a), 4);
      lines.push(`${fmt(a)} × ${k} = (${parts.map((p) => C(fmt(p))).join(' + ')}) × ${k}`);
      parts.forEach((p) => lines.push(`${fmt(p)} × ${k} = ${C(fmt(r(p * k)))}`));
      lines.push(`${parts.map((p) => fmt(r(p * k))).join(' + ')} = ${C(fmt(v))}`);
    }
    return { q: `${fmt(a)} × ${k}`, a: v, rule: '', steps: lines };
  } });

  add({ id: 'doubleHalve', cat: 'mul', name: 'Halve one, double the other', diffs: ['medium', 'hard'], make(d) {
    let a, b;
    if (d === 'medium') { a = 2 * ri(6, 24); b = ri(1, 9) * 10 + 5; }
    else [a, b] = pick([[2 * ri(13, 49), ri(10, 49) * 10 + 5], [r(2 * ri(6, 24) / 10), ri(1, 9) * 10 + 5], [2 * ri(6, 24), r(ri(1, 9) + 0.5)]]);
    const h = r(a / 2), tb = r(b * 2);
    const lines = [`${fmt(a)} × ${fmt(b)} = (${fmt(a)} ÷ 2) × (${fmt(b)} × 2) = ${C(fmt(h))} × ${C(fmt(tb))}`, ...timesRoundLines(h, tb)];
    return { q: `${fmt(a)} × ${fmt(b)}`, a: r(a * b), rule: '÷ 2 × 2 = × 1', steps: lines };
  } });

  /* ----- Divide ----- */
  add({ id: 'div5', cat: 'div', name: '÷ 5 = × 2 ÷ 10', diffs: ['easy', 'medium'], make(d) {
    const n = d === 'easy' ? 5 * ri(3, 199) : r(pick([ri(101, 999), ri(101, 999) / 10, ri(1001, 9999)]));
    return { q: `${fmt(n)} ÷ 5`, a: r(n / 5), rule: '÷ 5 = × 2 ÷ 10', steps: divLines(n, 5) };
  } });
  add({ id: 'div25', cat: 'div', name: '÷ 25 = × 4 ÷ 100', diffs: ['medium', 'hard'], make(d) {
    const n = d === 'medium' ? pick([25 * ri(3, 40), ri(101, 999)]) : r(pick([ri(101, 999) / 10, ri(1001, 9999)]));
    return { q: `${fmt(n)} ÷ 25`, a: r(n / 25), rule: '÷ 25 = × 4 ÷ 100', steps: divLines(n, 25) };
  } });
  add({ id: 'div125', cat: 'div', name: '÷ 125 = × 8 ÷ 1000', diffs: ['hard'], make() {
    const n = pick([ri(101, 9999), 125 * ri(3, 79)]);
    return { q: `${fmt(n)} ÷ 125`, a: r(n / 125), rule: '÷ 125 = × 8 ÷ 1000', steps: divLines(n, 125) };
  } });
  add({ id: 'halving', cat: 'div', name: '÷ 4 / ÷ 8 / ÷ 16 (keep halving)', diffs: ['easy', 'medium', 'hard'], make(d) {
    let b, n;
    if (d === 'easy') { b = pick([4, 8]); n = b === 4 ? 4 * ri(11, 99) : 8 * ri(11, 30); }
    else if (d === 'medium') { b = pick([4, 8]); n = ri(101, 999); }
    else { b = pick([8, 16]); n = r(pick([ri(101, 999) / 10, ri(1001, 9999)])); }
    const t = Math.round(Math.log2(b));
    return { q: `${fmt(n)} ÷ ${b}`, a: r(n / b), rule: `÷ ${b} =${' ÷ 2'.repeat(t)}`, steps: divLines(n, b) };
  } });
  add({ id: 'chunkDiv', cat: 'div', name: 'Chunk division (break into easy pieces)', diffs: ['easy', 'medium', 'hard'], make(d) {
    let b, q;
    if (d === 'easy') { b = pick([3, 6, 7, 9]); q = ri(11, 30); }
    else if (d === 'medium') [b, q] = pick([[pick([3, 6, 7, 9]), ri(21, 199)], [pick([11, 12, 13, 14, 15]), ri(11, 40)]]);
    else [b, q] = pick([[riWhere(13, 39, (x) => x % 10 !== 0 && x !== 16 && x !== 25), ri(101, 399)], [pick([3, 6, 7, 9, 12]), r(ri(101, 999) / 10)]]);
    const N = r(b * q);
    return { q: `${fmt(N)} ÷ ${b}`, a: q, steps: chunkLines(N, b) };
  } });
  add({ id: 'factorDiv', cat: 'div', name: 'Split the divisor: ÷ 24 = ÷ 8 ÷ 3', diffs: ['medium', 'hard'], make(d) {
    const F = d === 'medium' ? { 12: [4, 3], 14: [2, 7], 18: [2, 9], 15: [5, 3], 16: [2, 8] } : { 24: [8, 3], 36: [4, 9], 45: [5, 9], 48: [8, 6], 72: [8, 9], 56: [8, 7], 35: [5, 7], 64: [8, 8] };
    const b = +pick(Object.keys(F)), [f1, f2] = F[b];
    const q = d === 'medium' ? ri(11, 99) : r(pick([ri(21, 250), ri(101, 999) / 10]));
    const N = r(b * q), v1 = r(N / f1);
    const lines = [`${fmt(N)} ÷ ${b} = ${fmt(N)} ÷ ${C(f1)} ÷ ${C(f2)}`, ...divLines(N, f1), ...divLines(v1, f2)];
    return { q: `${fmt(N)} ÷ ${b}`, a: q, rule: `÷ ${b} = ÷ ${f1} ÷ ${f2}`, steps: lines };
  } });

  /* ----- Add / Subtract ----- */
  add({ id: 'roundAdd', cat: 'addsub', name: 'Round up, then take back', diffs: ['easy', 'medium', 'hard'], make(d) {
    let a, B, k;
    if (d === 'easy') { a = pick([ri(12, 99), ri(101, 299)]); B = ri(2, 9) * 10; k = ri(1, 3); }
    else if (d === 'medium') [a, B, k] = pick([[ri(101, 999), ri(2, 9) * 100, ri(1, 3)], [r(ri(11, 99) + ri(1, 9) / 10), ri(2, 9), pick([0.1, 0.2])]]);
    else [a, B, k] = pick([[r(ri(1001, 9999) / 100), ri(2, 49), pick([0.01, 0.02, 0.03, 0.05])], [ri(1001, 9999), ri(2, 9) * 1000, ri(1, 3)]]);
    const b = r(B - k), aB = r(a + B), v = r(a + b);
    return { q: `${fmt(a)} + ${fmt(b)}`, a: v, rule: `+ ${fmt(b)} = + ${fmt(B)} − ${fmt(k)}`, steps: [`${fmt(a)} + ${fmt(b)} = ${fmt(a)} + ${C(fmt(B))} − ${C(fmt(k))}`, `${fmt(a)} + ${fmt(B)} = ${C(fmt(aB))}`, `${fmt(aB)} − ${fmt(k)} = ${C(fmt(v))}`] };
  } });
  add({ id: 'roundSub', cat: 'addsub', name: 'Subtract a round number, give back the extra', diffs: ['easy', 'medium', 'hard'], make(d) {
    let a, B, k;
    if (d === 'easy') { a = ri(101, 299); B = ri(2, 9) * 10; k = ri(1, 3); }
    else if (d === 'medium') [a, B, k] = pick([[ri(501, 1500), ri(2, 4) * 100, ri(1, 3)], [r(ri(20, 99) + ri(1, 9) / 10), ri(2, 9), pick([0.1, 0.2])]]);
    else [a, B, k] = pick([[r(ri(5001, 9999) / 100), ri(2, 40), pick([0.01, 0.02, 0.03, 0.05])], [ri(5001, 9999), ri(2, 4) * 1000, ri(1, 3)]]);
    const b = r(B - k), aB = r(a - B), v = r(a - b);
    return { q: `${fmt(a)} − ${fmt(b)}`, a: v, rule: `− ${fmt(b)} = − ${fmt(B)} + ${fmt(k)}`, steps: [`${fmt(a)} − ${fmt(b)} = ${fmt(a)} − ${C(fmt(B))} + ${C(fmt(k))}`, `${fmt(a)} − ${fmt(B)} = ${C(fmt(aB))}`, `${fmt(aB)} + ${fmt(k)} = ${C(fmt(v))}`] };
  } });
  add({ id: 'leftAdd', cat: 'addsub', name: 'Add left to right, by place value', diffs: ['easy', 'medium', 'hard'], make(d) {
    let a, b;
    if (d === 'easy') { a = ri(12, 99); b = ri(12, 99); }
    else if (d === 'medium') { a = ri(101, 999); b = ri(101, 999); }
    else [a, b] = pick([[ri(1001, 9999), ri(1001, 9999)], [r(ri(1001, 9999) / 100), r(ri(1001, 9999) / 100)], [r(ri(101, 999) / 10), r(ri(101, 999) / 100)]]);
    return { q: `${fmt(a)} + ${fmt(b)}`, a: r(a + b), rule: '', steps: addLines(a, b) };
  } });
  add({ id: 'complement', cat: 'addsub', name: '1000 − n: all from 9, last from 10', diffs: ['easy', 'medium', 'hard'], make(d) {
    let base, n;
    if (d === 'easy') { base = 100; n = riWhere(11, 99, noEnd0); }
    else if (d === 'medium') { base = 1000; n = riWhere(101, 999, noEnd0); }
    else [base, n] = pick([[10000, riWhere(1001, 9999, noEnd0)], [10, r(riWhere(101, 999, noEnd0) / 100)], [100, r(riWhere(1001, 9999, noEnd0) / 100)]]);
    const ds = fmt(n).replace('.', '').split('').map(Number), last = ds.length - 1;
    const v = r(base - n);
    const lines = [`${base} − ${fmt(n)} → ${ds.map((x, i) => (i < last ? `9 − ${x}` : `10 − ${x}`)).join(' | ')}`,
      `→ ${ds.map((x, i) => C(i < last ? 9 - x : 10 - x)).join(' | ')} = ${C(fmt(v))}`];
    return { q: `${base} − ${fmt(n)}`, a: v, rule: '9 | 9 | … | 10', steps: lines };
  } });
  add({ id: 'countUp', cat: 'addsub', name: 'Subtract by counting up', diffs: ['medium', 'hard'], make(d) {
    let a, b, places;
    if (d === 'medium') { b = riWhere(101, 599, noEnd0); a = ri(Math.ceil(b / 100) + 1, 9) * 100 + ri(1, 40); places = [100]; }
    else if (chance(0.5)) { b = riWhere(1001, 5999, noEnd0); a = ri(Math.ceil(b / 1000) + 1, 9) * 1000 + ri(1, 99); places = [100, 1000]; }
    else { b = r(riWhere(101, 599, noEnd0) / 100); a = r(ri(Math.ceil(b) + 1, 12) + ri(1, 9) / 100); places = [1]; }
    const lines = [], gaps = [];
    let cur = b;
    for (const P of places) {
      const nx = r(Math.ceil(cur / P - 1e-9) * P);
      if (nx > cur && nx <= a) { const g = r(nx - cur); gaps.push(g); lines.push(`${fmt(cur)} + ${C(fmt(g))} = ${fmt(nx)}`); cur = nx; }
    }
    if (cur < a) { const g = r(a - cur); gaps.push(g); lines.push(`${fmt(cur)} + ${C(fmt(g))} = ${fmt(a)}`); }
    const v = r(a - b);
    lines.push(`${gaps.map(fmt).join(' + ')} = ${C(fmt(v))}`);
    return { q: `${fmt(a)} − ${fmt(b)}`, a: v, rule: `${fmt(b)} + ? = ${fmt(a)}`, steps: lines };
  } });

  /* ----- EXTREME: multi-step chains ----- */
  function fracPick() {
    const b = pick([2, 4, 5, 8, 10, 20, 25, 3, 6]), fa = coprimeBelow(b);
    const q = r(pick([ri(11, 999) / 10000, ri(11, 999) / 1000, ri(101, 999) / 100, ri(11, 99) / 10]));
    return { fa, b, N: r(q * b), v: r(q * fa) };
  }
  add({ id: 'chPctFrac', cat: 'chain', tags: ['pct', 'frac'], name: '% of a fraction of a number', diffs: ['extreme'], make() {
    const F = fracPick(), p = pPct('medium'), s2 = pctOfLines(p, F.v);
    if (decs(F.N) > 5) return null;
    return { q: `${fmt(p)}% of (${F.fa}/${F.b} of ${fmt(F.N)})`, a: s2.v, rule: pctRule(p),
      steps: chain([{ h: `${F.fa}/${F.b} × ${fmt(F.N)}`, lines: fracOfLines(F.fa, F.b, F.N) }, { h: `${fmt(p)}% × ${fmt(F.v)}`, lines: s2.lines }]) };
  } });
  add({ id: 'chFracWhatPct', cat: 'chain', tags: ['frac', 'whatpct'], name: 'Fraction of a number, as a % of another', diffs: ['extreme'], make() {
    const F = fracPick(), p = pick([5, 10, 12.5, 20, 25, 40, 50, 62.5, 80, 125, 250, 2.5, 8, 16]);
    const Mv = r(F.v * 100 / p);
    if (decs(Mv) > 5 || decs(F.N) > 5) return null;
    const s2 = whatPctLines(F.v, Mv);
    return { q: `(${F.fa}/${F.b} of ${fmt(F.N)}) ÷ ${fmt(Mv)}`, a: p, unit: '%', rule: '÷ → × 100 = %',
      steps: chain([{ h: `${F.fa}/${F.b} × ${fmt(F.N)}`, lines: fracOfLines(F.fa, F.b, F.N) }, { h: `${fmt(F.v)} ÷ ${fmt(Mv)} = ?%`, lines: s2.lines }]) };
  } });
  add({ id: 'chPctChange2', cat: 'chain', tags: ['pctchg', 'pct'], name: 'Two % changes in a row', diffs: ['extreme'], make() {
    const n = r(pick([ri(101, 999), ri(101, 999) / 10, ri(1001, 9999) / 10, ri(11, 99) * 10]));
    const pp = () => pick([5, 10, 15, 20, 25, 30, 40, 50, 12.5, ri(2, 30)]);
    const p1 = pp(), p2 = pp(), up1 = chance(0.5), up2 = chance(0.5);
    const s1 = pctChangeLines(n, p1, up1), s2 = pctChangeLines(s1.v, p2, up2);
    const sg = (u) => (u ? '+' : '−');
    return { q: `(${fmt(n)} ${sg(up1)} ${fmt(p1)}%) ${sg(up2)} ${fmt(p2)}%`, a: s2.v, rule: `× ${fmt(s1.mult)} × ${fmt(s2.mult)}`,
      steps: chain([{ h: `${fmt(n)} ${sg(up1)} ${fmt(p1)}%`, lines: s1.lines }, { h: `${fmt(s1.v)} ${sg(up2)} ${fmt(p2)}%`, lines: s2.lines }]) };
  } });
  add({ id: 'chPctPct', cat: 'chain', tags: ['pct'], name: '% of a % of a number', diffs: ['extreme'], make() {
    const n = nPct('medium'), q2 = pPct('medium'), p = pick([10, 20, 25, 50, 5, 15, 30, 40, 12.5, 75]);
    const s1 = pctOfLines(q2, n), s2 = pctOfLines(p, s1.v);
    return { q: `${fmt(p)}% of ${fmt(q2)}% of ${fmt(n)}`, a: s2.v, rule: pctRule(q2),
      steps: chain([{ h: `${fmt(q2)}% × ${fmt(n)}`, lines: s1.lines }, { h: `${fmt(p)}% × ${fmt(s1.v)}`, lines: s2.lines }]) };
  } });
  add({ id: 'chMulDiv', cat: 'chain', tags: ['dec', 'mul', 'div'], name: 'Decimal × decimal, then ÷ a decimal', diffs: ['extreme'], make() {
    const X1 = riWhere(2, 99, noEnd0), Y1 = riWhere(2, 99, noEnd0);
    const x = r(X1 / P10(pick([1, 2]))), y = r(Y1 / P10(pick([0, 1, 2])));
    const z = pick([0.2, 0.4, 0.5, 0.8, 0.25, 0.05, 0.04, 0.125, 1.6, 2.5, 0.08, 0.02]);
    const s1 = decMulLines(x, y), s2 = decDivLines(s1.v, z);
    if (decs(s2.v) > 5) return null;
    return { q: `(${fmt(x)} × ${fmt(y)}) ÷ ${fmt(z)}`, a: s2.v, rule: '0.1 × 0.1 = 0.01',
      steps: chain([{ h: `${fmt(x)} × ${fmt(y)}`, lines: s1.lines }, { h: `${fmt(s1.v)} ÷ ${fmt(z)}`, lines: s2.lines }]) };
  } });
  add({ id: 'chPctPlusFrac', cat: 'chain', tags: ['pct', 'frac', 'addsub'], name: '% of one number + fraction of another', diffs: ['extreme'], make() {
    const p = pPct('medium'), n = nPct('medium'), F = fracPick();
    if (decs(F.N) > 4) return null;
    const s1 = pctOfLines(p, n), v = r(s1.v + F.v);
    return { q: `${fmt(p)}% of ${fmt(n)} + ${F.fa}/${F.b} of ${fmt(F.N)}`, a: v, rule: pctRule(p),
      steps: chain([{ h: `${fmt(p)}% × ${fmt(n)}`, lines: s1.lines }, { h: `${F.fa}/${F.b} × ${fmt(F.N)}`, lines: fracOfLines(F.fa, F.b, F.N) }, { h: `${fmt(s1.v)} + ${fmt(F.v)}`, lines: addLines(s1.v, F.v) }]) };
  } });

  /* =====================================================================
     Picking questions + checking answers
     ===================================================================== */
  const recent = [];
  function poolFor(diff, cats) { return TRICKS.filter((t) => t.diffs.includes(diff) && t.tags.some((c) => cats.has(c))); }
  function valid(Q) {
    if (!Q || !isFinite(Q.a) || !Q.steps || !Q.steps.length) return false;
    if (Q.kind !== 'frac' && decs(Q.a) > 8) return false;
    const all = [Q.q, Q.rule || '', ...Q.steps.map((s) => (typeof s === 'string' ? s : s.h || s.opt))].join('\n');
    return !/NaN|undefined|Infinity|null|e[+-]\d/.test(all);
  }
  function generate(diff, cats, trickId) {
    let pool = trickId ? TRICKS.filter((t) => t.id === trickId) : poolFor(diff, cats);
    if (!pool.length) pool = poolFor(diff, new Set(Object.keys(CATS)));
    const groups = {};
    pool.forEach((t) => { const g = t.cat === 'chain' ? t.id : t.cat; (groups[g] = groups[g] || []).push(t); });
    const keys = Object.keys(groups);
    let fallback = null;
    for (let tries = 0; tries < 80; tries++) {
      const t = pick(groups[pick(keys)]);
      const d = t.diffs.includes(diff) ? diff : t.diffs[t.diffs.length - 1];
      let Q = null;
      try { Q = t.make(d); } catch (e) { Q = null; }
      if (!valid(Q)) continue;
      Q = Object.assign({ unit: '', kind: 'num', rule: '' }, Q, { id: t.id, name: t.name, cat: t.cat, tags: t.tags, diff: d });
      if (recent.includes(Q.q)) { fallback = Q; continue; }
      recent.push(Q.q); if (recent.length > 80) recent.shift();
      return Q;
    }
    if (fallback) return fallback;
    throw new Error('Could not generate a question');
  }
  function countFor(diff, cat) { return TRICKS.filter((t) => t.diffs.includes(diff) && t.tags.includes(cat)).length; }

  function parseAnswer(str) {
    const s = String(str).trim().replace(/[,\s]/g, '').replace(/%$/, '').replace(/−/g, '-');
    if (!s) return null;
    const m = s.match(/^(-?\d*\.?\d+)\/(-?\d*\.?\d+)$/);
    if (m) { const den = parseFloat(m[2]); return den ? { v: parseFloat(m[1]) / den, frac: true } : null; }
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    return { v: parseFloat(s), frac: false };
  }
  function check(Q, ans) {
    const a = Q.a, v = ans.v;
    if (Math.abs(v - a) <= 1e-9 * Math.max(1, Math.abs(a))) return 'right';
    if (Q.kind === 'frac' && !ans.frac && Math.abs(v - a) < 0.001) return 'right';
    if (a !== 0 && Math.abs(v - a) / Math.abs(a) <= 0.01) return 'close';
    return 'wrong';
  }
  function answerText(Q) {
    if (Q.kind !== 'frac') return fmt(Q.a) + (Q.unit || '');
    const f = `${Q.frac[0]}/${Q.frac[1]}`, sf = Q.simple ? `${Q.simple[0]}/${Q.simple[1]}` : f;
    return sf === f ? f : `${f} = ${sf}`;
  }

  const api = { TRICKS, CATS, generate, countFor, parseAnswer, check, answerText, fmt, _rand01: rand01, _pctOfLines: pctOfLines };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MMT = api;
})(typeof window !== 'undefined' ? window : globalThis);
