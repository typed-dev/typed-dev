import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import sharp from "sharp";
import * as icons from "simple-icons";
import subsetFont from "subset-font";

const here = (p) => new URL(p, import.meta.url);
const readJson = async (p) => JSON.parse(await readFile(here(p)));
const cfg = await readJson("config.json");
const real = await readJson("data/github.json").catch(() => null);
const gh = real ?? sampleData();

const ACCENTS = {
  red: {
    light: { card: "#FBF3EC", border: "#EAD3CC", text: "#1E0B0C", dim: "#7A5E5A", s: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"] },
    dark: { card: "#140A0B", border: "#2E1A1C", text: "#FBF3EC", dim: "#A98F8B", s: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"] },
  },
  violet: {
    light: { card: "#F7F3FD", border: "#DDD0EF", text: "#160B26", dim: "#6B5C80", s: ["#EAE1F5", "#D4BDF5", "#AC7FEB", "#7A2BE0", "#4A1196"] },
    dark: { card: "#0E0916", border: "#251A38", text: "#F6F1FD", dim: "#9C8DB3", s: ["#1C122B", "#3B1A6B", "#6227B0", "#8B3DF0", "#B98AFF"] },
  },
};
const LANG = { TypeScript: "#3178c6", JavaScript: "#f1e05a", Lua: "#5b6ee1", Python: "#3572A5", Shell: "#89e051" };
const LOOP = 12;

const require = createRequire(import.meta.url);
const fonts = await Promise.all([400, 700].map(async (w) => [
  w, await readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`)),
]));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const r1 = (n) => Math.round(n * 100) / 100;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const rect = (x, y, size, fill, extra = "") =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(size)}" height="${r1(size)}" rx="${r1(size * 0.18)}" fill="${fill}"${extra}/>`;
const text = (x, y, size, fill, body, o = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" fill="${fill}"${o.bold ? ' font-weight="700"' : ""}${o.anchor ? ` text-anchor="${o.anchor}"` : ""}>${esc(body)}</text>`;
const anim = (cls, delay, body) => `<g class="${cls}" style="animation-delay:${r1(delay)}s">${body}</g>`;
const prompt = (t, s, x = 40, y = 56) => text(x, y, 24, t.text, `$ ${s}`, { bold: true });

function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

// Every class rests at the finished state, so reduced motion only has to stop the animation.
const CSS = `text{font-family:JBM,monospace;white-space:pre}
.p,.d,.f,.n,.w,.g,.o{animation:${LOOP}s linear infinite both}
.p,.f{transform-box:fill-box;transform-origin:center}
.p{animation-name:p}.d{animation-name:d}.f{animation-name:f}.n{animation-name:n}.w{animation-name:w}.g{animation-name:g}.o{animation-name:o}
.n,.w{opacity:0}
@keyframes p{0%,86%,100%{opacity:0;transform:scale(.4)}2%{opacity:1;transform:scale(1.12)}3%,84%{opacity:1;transform:none}}
@keyframes o{0%,86%,100%{opacity:0}3%,84%{opacity:1}}
@keyframes d{0%,86%,100%{opacity:0;transform:translateY(-60px)}3%,84%{opacity:1;transform:none}}
@keyframes f{0%,86%,100%{opacity:0;transform:scaleX(0)}4%,84%{opacity:1;transform:none}}
@keyframes n{0%{opacity:0}2%,9%{opacity:1}11%,100%{opacity:0}}
@keyframes g{0%,9%{opacity:0}11%,84%{opacity:1}86%,100%{opacity:0}}
@keyframes w{0%,30%{opacity:0}32%{opacity:.85}35%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.p,.d,.f,.n,.w,.g,.o{animation:none}}`;

// The gap lives inside the SVGs, so slots without whitespace add up to exactly 100%.
const GAP = 10;
function place(i, n) {
  const slot = 1280 / n;
  const w = slot - (GAP * (n - 1)) / n;
  return { w, slot, left: i * (w + GAP - slot) };
}

async function svg(t, { w, slot, left }, h, title, body, { sample = false } = {}) {
  if (sample && !real) body += text(w - 24, 30, 14, t.dim, "Sample data", { anchor: "end" });
  const chars = [...new Set([...body.matchAll(/<text[^>]*>([^<]*)/g)].map((m) => m[1].replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))).join(""))].join("");
  const faces = chars && await Promise.all(fonts.map(async ([weight, buf]) => {
    const sub = await subsetFont(buf, chars, { targetFormat: "woff2" });
    return `@font-face{font-family:JBM;font-weight:${weight};src:url(data:font/woff2;base64,${sub.toString("base64")})}`;
  }));
  const frame = `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="16" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r1(-left)} 0 ${r1(slot)} ${h}" width="${r1(slot)}" height="${h}" role="img"><title>${esc(title)}</title><style>${faces ? faces.join("") : ""}${CSS}</style>${frame}${body}</svg>`;
}

const GLYPHS = {
  A: "01110100011000111111100011000110001", B: "11110100011000111110100011000111110", C: "01110100011000010000100001000101110",
  D: "11110100011000110001100011000111110", E: "11111100001000011110100001000011111", F: "11111100001000011110100001000010000",
  G: "01110100011000010111100011000101110", H: "10001100011000111111100011000110001", I: "11111001000010000100001000010011111",
  J: "00111000100001000010000101001001100", K: "10001100101010011000101001001010001", L: "10000100001000010000100001000011111",
  M: "10001110111010110101100011000110001", N: "10001110011010110011100011000110001", O: "01110100011000110001100011000101110",
  P: "11110100011000111110100001000010000", Q: "01110100011000110001101011001001101", R: "11110100011000111110101001001010001",
  S: "01111100001000001110000010000111110", T: "11111001000010000100001000010000100", U: "10001100011000110001100011000101110",
  V: "10001100011000110001100010101000100", W: "10001100011000110101101011101110001", X: "10001100010101000100010101000110001",
  Y: "10001100010101000100001000010000100", Z: "11111000010001000100010001000011111",
};

async function photoGrid() {
  const [left, top, width, height] = cfg.photo.crop;
  // The green channel separates the white logo from the violet waves behind it.
  const px = await sharp(await readFile(here(cfg.photo.file))).removeAlpha().extract({ left, top, width, height })
    .resize(40, 40).extractChannel("green").raw().toBuffer();
  return range(40).map((y) => range(40).map((x) => {
    const level = Math.min(6, Math.floor((px[y * 40 + x] / 256) * 7.4));
    return y >= cfg.photo.clearFromRow ? 0 : level;
  }));
}
const photo = await photoGrid();

const mix = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

function wrap(s, max) {
  const lines = [""];
  for (const word of s.split(" ")) {
    if ((lines.at(-1) + " " + word).trim().length > max) lines.push("");
    lines[lines.length - 1] = (lines.at(-1) + " " + word).trim();
  }
  return lines;
}

function header(t) {
  const shades = [t.s[0], t.s[1], mix(t.s[1], t.s[2], 0.5), t.s[2], mix(t.s[2], t.s[3], 0.5), t.s[3], t.s[4]];
  let out = "";
  const cell = 8.9;
  // Diagonal groups keep the ripple while animating 79 nodes instead of 1600.
  for (const k of range(79)) {
    let g = "";
    for (const y of range(40)) if (photo[y]?.[k - y] !== undefined) g += rect(32 + (k - y) * cell, 32 + y * cell, cell - 1.5, shades[photo[y][k - y]]);
    out += anim("p", k * 0.02, g);
  }
  const name = cfg.name.toUpperCase();
  const cols = name.length * 6 + 1;
  const step = Math.min(18, 800 / cols);
  const x0 = 430 + (810 - cols * step) / 2;
  const y0 = 70;
  const rand = rng(7);
  for (const c of range(cols)) {
    const i = Math.floor((c - 1) / 6), gx = (c - 1) % 6;
    let base = "", noise = "", lit = "", flash = "";
    for (const r of range(11)) {
      const at = [x0 + c * step, y0 + r * step, step * 0.84];
      base += rect(...at, t.s[0]);
      if (rand() > 0.4) noise += rect(...at, t.s[1 + Math.floor(rand() * 4)]);
      if (c > 0 && gx < 5 && r >= 2 && r < 9 && GLYPHS[name[i]]?.[(r - 2) * 5 + gx] === "1") {
        lit += rect(...at, t.s[3]);
        flash += rect(...at, t.s[4]);
      }
    }
    const d = c * 0.03;
    out += base + anim("n", d, noise);
    if (lit) out += anim("g", d, lit) + anim("w", d, flash);
  }
  const y1 = y0 + 11 * step + 52;
  wrap(cfg.role, 52).forEach((l, i) => (out += text(835, y1 + i * 34, 24, t.text, l, { bold: true, anchor: "middle" })));
  if (cfg.location) out += text(835, y1 + 76, 18, t.dim, cfg.location, { anchor: "middle" });
  return svg(t, place(0, 1), 420, `${cfg.name}: ${cfg.role}`, out);
}

function about(t) {
  const h = 84 + cfg.about.length * 48;
  let out = prompt(t, "git log --graph");
  cfg.about.forEach((c, i) => {
    const y = 104 + i * 48;
    const hash = createHash("sha1").update(c.message).digest("hex").slice(0, 7);
    const head = i === 0 ? "(HEAD -> main) " : "";
    let g = rect(40, y - 14, 16, t.s[3]);
    if (i < cfg.about.length - 1) g += `<rect x="46.5" y="${y + 4}" width="3" height="28" fill="${t.s[2]}"/>`;
    g += text(80, y, 20, t.s[3], hash) + text(184, y, 20, t.s[3], head, { bold: true });
    g += text(184 + head.length * 12, y, 20, t.text, c.message) + text(1240, y, 18, t.dim, c.date, { anchor: "end" });
    out += anim("o", i * 0.4, g);
  });
  return svg(t, place(0, 1), h, "About me, as a git log", out);
}

const iconByTitle = new Map(Object.values(icons).map((i) => [i.title, i.path]));
function icon(name, x, y, size, fill) {
  const path = iconByTitle.get(name);
  const at = `transform="translate(${x} ${y}) scale(${size / 24})"`;
  if (path) return `<path ${at} fill="${fill}" d="${path}"/>`;
  const line = { Email: "M2 5h20v14H2zM2 6l10 8 10-8", LinkedIn: "M3 3h18v18H3zM8 10v7M8 7v.5M12 17v-7M12 13c0-4 5-4 5 0v4" }[name] ?? "M8 6l-6 6 6 6M16 6l6 6-6 6";
  return `<path ${at} fill="none" stroke="${fill}" stroke-width="2" stroke-linejoin="round" d="${line}"/>`;
}

function stack(t) {
  const rows = Math.ceil(cfg.stack.length / 8);
  let out = prompt(t, "ls stack/");
  cfg.stack.forEach((name, i) => {
    const x = 40 + (i % 8) * 151, y = 84 + Math.floor(i / 8) * 151;
    out += anim("f", i * 0.06, `<rect x="${x}" y="${y}" width="143" height="143" rx="14" fill="${t.s[0]}"/>` +
      icon(name, x + 45.5, y + 28, 52, t.text) + text(x + 71.5, y + 116, 16, t.text, name, { anchor: "middle" }));
  });
  return svg(t, place(0, 1), 100 + rows * 151, `Stack: ${cfg.stack.join(", ")}`, out);
}

const DAY = 864e5;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
function calendar() {
  const end = Date.parse(gh.updated);
  const start = end - (52 * 7 + new Date(end).getUTCDay()) * DAY;
  const days = range((end - start) / DAY + 1).map((i) => ({ date: iso(start + i * DAY), n: gh.days[iso(start + i * DAY)] ?? 0 }));
  let run = [], longest = [];
  for (const d of days) {
    run = d.n ? [...run, d] : [];
    if (run.length > longest.length) longest = run;
  }
  // A day without commits yet does not end the current streak.
  let current = [];
  for (const d of days.at(-1).n ? days : days.slice(0, -1)) current = d.n ? [...current, d] : [];
  return { days, longest, current, total: days.reduce((n, d) => n + d.n, 0) };
}
const cal = calendar();

function stats(t, at) {
  const items = [["commits", cal.total], ["PRs", gh.prs], ["issues", gh.issues], ["stars", gh.stars], ["repos", gh.repos]];
  const top = Math.log10(Math.max(...items.map((i) => i[1]), 9) + 1);
  let out = prompt(t, "git stats");
  items.forEach(([label, n], i) => {
    const x = 40 + i * 114;
    const h = n ? Math.max(1, Math.round((Math.log10(n + 1) / top) * 11)) : 0;
    for (const r of range(h)) {
      const shade = t.s[Math.min(4, 2 + Math.floor((r / 11) * 3))];
      out += anim("d", i * 0.15 + r * 0.08, range(4).map((c) => rect(x + c * 21, 336 - r * 21, 19, shade)).join(""));
    }
    out += anim("p", i * 0.15 + h * 0.08, text(x + 41, 346 - h * 21, 22, t.text, n.toLocaleString("en-US"), { bold: true, anchor: "middle" }));
    out += text(x + 41, 386, 18, t.dim, label, { anchor: "middle" });
  });
  return svg(t, at, 410, `GitHub stats: ${items.map(([l, n]) => `${n} ${l}`).join(", ")}`, out, { sample: true });
}

function languages(t, at) {
  const all = Object.entries(gh.languages).sort((a, b) => b[1] - a[1]);
  const sum = all.reduce((n, l) => n + l[1], 0);
  const top = all.slice(0, 5);
  const parts = [...top, ["Other", sum - top.reduce((n, l) => n + l[1], 0)]].map(([name, size]) => ({ name, exact: (size / sum) * 100 }));
  // Largest remainder, so the squares always add up to 100.
  parts.forEach((p) => (p.n = Math.floor(p.exact)));
  const left = 100 - parts.reduce((n, p) => n + p.n, 0);
  [...parts].sort((a, b) => b.exact % 1 - a.exact % 1).slice(0, left).forEach((p) => p.n++);
  const fills = [t.s[3], t.s[4], t.s[2], t.s[1], t.text, t.dim];
  const cells = parts.flatMap((p, i) => Array(p.n).fill(fills[i]));
  let out = prompt(t, "cloc --languages");
  cells.forEach((fill, i) => {
    const square = [40 + (i % 10) * 30, 88 + Math.floor(i / 10) * 30, 27];
    out += rect(...square, t.s[0]) + anim("p", i * 0.025, rect(...square, fill));
  });
  parts.forEach((p, i) => {
    const y = 116 + i * 48;
    out += rect(362, y - 15, 17, fills[i]) + text(390, y, 18, t.text, p.name) + text(at.w - 40, y, 18, t.dim, p.n ? `${p.n}%` : "<1%", { anchor: "end" });
  });
  return svg(t, at, 410, `Languages: ${parts.map((p) => `${p.name} ${p.n}%`).join(", ")}`, out, { sample: true });
}

const nice = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const span = (list) => (list.length ? `${nice(list[0].date)} - ${nice(list.at(-1).date)}` : "no commits yet");
const plural = (n) => `${n} day${n === 1 ? "" : "s"}`;

function streak(t) {
  const { days, longest, current, total } = cal;
  const sorted = days.map((d) => d.n).filter(Boolean).sort((a, b) => a - b);
  const q = (k) => sorted[Math.floor(sorted.length * k)];
  const shade = (n) => (n ? t.s[n > q(0.8) ? 4 : n > q(0.5) ? 3 : n > q(0.2) ? 2 : 1] : t.s[0]);
  const inLongest = new Map(longest.map((d, i) => [d.date, i]));
  let out = prompt(t, 'git log --since="1 year ago"');
  const step = 16.4;
  const weeks = range(Math.ceil(days.length / 7)).map((w) => days.slice(w * 7, w * 7 + 7));
  let lit = "", lastLabel = -9;
  weeks.forEach((week, w) => {
    const x = 40 + w * step;
    const first = week.find((d) => d.date.endsWith("-01"));
    if (first && w - lastLabel > 2) {
      out += text(x, 104, 15, t.dim, new Date(first.date).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }));
      lastLabel = w;
    }
    out += anim("p", w * 0.03, week.map((d, i) => rect(x, 118 + i * step, 14, shade(d.n))).join(""));
    week.forEach((d, i) => {
      if (inLongest.has(d.date)) lit += anim("p", 2 + inLongest.get(d.date) * 0.08, rect(x, 118 + i * step, 14, t.s[4], ` stroke="${t.text}" stroke-width="1.5"`));
    });
  });
  out += lit + text(40, 268, 16, t.dim, "outlined squares = longest streak");
  [["total commits", total.toLocaleString("en-US"), span(days)], ["current streak", plural(current.length), span(current)], ["longest streak", plural(longest.length), span(longest)]]
    .forEach(([label, value, dates], i) => {
      const y = 54 + i * 80;
      out += text(950, y, 16, t.dim, label) + text(950, y + 28, 26, t.s[3], value, { bold: true }) + text(950, y + 48, 14, t.dim, dates);
    });
  return svg(t, place(0, 1), 296, `${total} commits in the last year, longest streak ${plural(longest.length)}`, out, { sample: true });
}

function projectsHeading(t) {
  const rand = rng(3);
  let out = prompt(t, "ls projects/", 40, 48);
  for (const i of range(24)) out += anim("p", i * 0.05, rect(1240 - (24 - i) * 17, 33, 14, t.s[1 + Math.floor(rand() * 4)]));
  return svg(t, place(0, 1), 80, "Projects", out);
}

const projectAlt = (p) => [p.name, p.description].filter(Boolean).join(": ");

function project(t, at, p) {
  let out = anim("p", 0, rect(40, 34, 18, t.s[3])) + text(70, 51, 24, t.text, p.name, { bold: true });
  if (p.description) wrap(p.description, 46).slice(0, 3).forEach((l, i) => (out += text(40, 92 + i * 28, 19, t.dim, l)));
  let x = 40;
  p.tags?.forEach((tag, i) => {
    const w = tag.length * 9.6 + 24;
    out += anim("p", 0.4 + i * 0.15, `<rect x="${x}" y="150" width="${w}" height="32" rx="8" fill="${t.s[0]}"/>` + text(x + w / 2, 172, 16, t.text, tag, { anchor: "middle" }));
    x += w + 10;
  });
  if (p.language) out += rect(40, 200, 15, LANG[p.language] ?? t.dim) + text(64, 213, 17, t.text, p.language);
  return svg(t, at, 236, projectAlt(p), out);
}

function link(t, at, l) {
  const x = (at.w - (32 + 12 + l.label.length * 13.2)) / 2;
  return svg(t, at, 84, l.label, anim("p", 0, icon(l.icon, x, 26, 32, t.s[3])) + text(x + 44, 50, 22, t.text, l.label, { bold: true }));
}

function footer(t) {
  let out = prompt(t, "git push origin main");
  for (const i of range(70)) {
    const at = [40 + i * 17.15, 80, 15];
    out += rect(...at, t.s[0]) + anim("p", i * 0.035, rect(...at, t.s[2 + Math.floor((i / 70) * 3)]));
  }
  return svg(t, place(0, 1), 150, "git push origin main: Everything up-to-date", out + anim("o", 2.6, text(40, 128, 18, t.dim, "Everything up-to-date")));
}

function sampleData() {
  const rand = rng(11), days = {};
  for (const i of range(371)) if (rand() > 0.4) days[new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)] = Math.ceil(rand() * 9);
  return { updated: new Date().toISOString().slice(0, 10), prs: 12, issues: 5, stars: 30, repos: 10, languages: { TypeScript: 60, JavaScript: 25, Python: 15 }, days };
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const links = cfg.links.filter((l) => l.url);
const pairs = Array.from({ length: Math.ceil(cfg.projects.length / 2) }, (_, i) => cfg.projects.slice(i * 2, i * 2 + 2));
const rows = [
  [["header", header, `${cfg.name}: ${cfg.role}`]],
  [["about", about, "About me"]],
  [["stack", stack, `Stack: ${cfg.stack.join(", ")}`]],
  [["stats", stats, "GitHub stats"], ["languages", languages, "Languages"]],
  [["streak", streak, "Commits in the last year"]],
  [["projects", projectsHeading, "Projects"]],
  ...pairs.map((pair) => pair.map((p) => [`project-${slug(p.name)}`, (t, at) => project(t, at, p), projectAlt(p), p.url])),
  // The count in the name changes the URL with the width, so browsers never mix cached sizes in one row.
  links.map((l) => [`link-${links.length}-${slug(l.label)}`, (t, at) => link(t, at, l), l.label, l.url]),
  [["footer", footer, "git push origin main: Everything up-to-date"]],
].filter((row) => row.length);

await mkdir(here("cards/"), { recursive: true });
await Promise.all(rows.flatMap((row) => row.flatMap(([id, draw], i) => ["light", "dark"].map(async (mode) =>
  writeFile(here(`cards/${id}-${mode}.svg`), await draw(ACCENTS[cfg.accent][mode], place(i, row.length)))))));

const md = rows.map((row) => row.map(([id, , alt, url]) => {
  const pic = `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${id}-dark.svg"><img src="./profile/cards/${id}-light.svg" width="${r1(100 / row.length)}%" alt="${esc(alt)}"></picture>`;
  return url ? `<a href="${esc(url)}">${pic}</a>` : pic;
}).join("")).join("\n<br>\n");
await writeFile(here("../README.md"), `<div align="center">\n\n${md}\n\n</div>\n`);
console.log(`${rows.flat().length * 2} SVGs, accent ${cfg.accent}`);
