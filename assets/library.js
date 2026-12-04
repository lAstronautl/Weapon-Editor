// _Horizon: библиотека скинов игроков. Скин — issue в репозитории сайта, лайк — 👍 на issue.
// data/library.json собирает бот (scripts/build_library.py); живые 👍 подтягиваются из публичного API GitHub.
'use strict';
const grid = document.getElementById("grid"), statusEl = document.getElementById("status");
const q = document.getElementById('q'), sortSel = document.getElementById('sort'), gunSel = document.getElementById('gun');
let skins = [], useAnco = false, shown = new Set();

function card(s) {
  const c = el('canvas', { 'aria-label': 'Превью: ' + s.ru });
  const likes = el('span', { class: 'likes' }, '👍 ' + s.likes);
  const custom = s.wrap.pattern === 'Custom';
  const showBtn = custom ? el('button', { class: 'btn', type: 'button', onclick: () => { shown.add(s.issue); showBtn.remove(); draw(art, 0); } }, 'Показать свой узор') : null;
  const art = el('div', { class: 'card' },
    el('div', { class: 'pic' }, c, showBtn),
    el('div', { class: 'meta' },
      el('div', { class: 'nm' }, s.ru),
      el('div', { class: 'by' }, `${s.author || s.login}${s.login && s.author !== s.login ? ' · @' + s.login : ''}`),
      el('div', { class: 'by' }, patternName(s.wrap.pattern) + (isAnimated(s.wrap) ? ' · анимация' : '')),
      s.description ? el('p', { class: 'desc' }, s.description) : null),
    el('div', { class: 'acts' }, likes,
      el('a', { class: 'btn primary', href: s.url, target: '_blank', rel: 'noopener', title: 'Поставьте 👍 на странице скина на GitHub' }, 'Лайк'),
      el('a', { class: 'btn', href: 'editor.html#w=' + encode({ w: { ...s.wrap, ru: s.ru, en: s.wrap.en || s.ru }, ...(custom ? { code: s.glsl } : {}) }) }, 'В редактор'),
      el('button', { class: 'btn', type: 'button', onclick: () => copy(toYaml(s.wrap) + (custom ? '\n// GLSL:\n' + s.glsl : '')) }, 'YAML')));
  art._c = c; art._s = s; art._likes = likes;
  return art;
}
function draw(art, t) {
  const s = art._s, list = useAnco ? GUNS_ANCO : GUNS, g = list[+gunSel.value] || list[0];
  if (s.wrap.pattern === 'Custom' && !shown.has(s.issue)) { renderGun(art._c, g, { ...s.wrap, pattern: 'Solid' }, t, 4); return; }
  renderGun(art._c, g, s.wrap, t, 4, s.glsl);
}
function render() {
  const term = q.value.trim().toLowerCase();
  let list = skins.filter(s => !term || [s.ru, s.author, s.login, s.wrap.id, patternName(s.wrap.pattern)].join(' ').toLowerCase().includes(term));
  if (sortSel.value === 'new') list.sort((a, b) => b.created.localeCompare(a.created));
  else list.sort((a, b) => b.likes - a.likes || b.created.localeCompare(a.created));
  grid.textContent = '';
  for (const s of list) grid.append(card(s));
  for (const a of grid.children) draw(a, 0);
  statusEl.textContent = skins.length ? (list.length ? `Скинов: ${list.length}` : 'Ничего не найдено.') : '';
}
function fillGuns() {
  const list = useAnco ? GUNS_ANCO : GUNS; gunSel.textContent = '';
  list.forEach((g, i) => gunSel.append(el('option', { value: i }, g.name)));
}
let last = 0;
function loop(now) {
  if (now - last > 66) { // ~15 кадров в секунду хватает для превью
    last = now;
    for (const a of grid.children) if (isAnimated(a._s.wrap) && a._vis !== false) draw(a, now / 1000);
  }
  requestAnimationFrame(loop);
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) e.target._vis = e.isIntersecting; }) : null;
new MutationObserver(() => { if (io) for (const a of grid.children) io.observe(a); }).observe(grid, { childList: true });

async function liveLikes() {
  // Один запрос к публичному API: 👍 у всех открытых скинов (лимит 60 запросов в час на IP — хватит).
  try {
    const r = await fetch(`https://api.github.com/repos/${CONFIG.repo}/issues?labels=skin&state=open&per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    const byNum = new Map((await r.json()).map(i => [i.number, i.reactions ? i.reactions['+1'] : null]));
    let changed = false;
    for (const s of skins) { const n = byNum.get(s.issue); if (n != null && n !== s.likes) { s.likes = n; changed = true; } }
    if (changed) render();
  } catch (e) { }
}

(async () => {
  document.getElementById('submit').href = CONFIG.repo ? `https://github.com/${CONFIG.repo}/issues/new?template=skin.yml` : '#';
  if (!CONFIG.repo) { statusEl.textContent = 'Библиотека ещё не настроена: не указан репозиторий сайта (data/config.json).'; document.getElementById('submit').hidden = true; }
  if (!gl) { statusEl.textContent = 'Браузер не поддерживает WebGL2 — превью недоступно.'; }
  await loadGuns(GUNS); await loadGuns(GUNS_ANCO);
  fillGuns();
  try {
    const r = await fetch('data/library.json', { cache: 'no-cache' });
    if (r.ok) { const d = await r.json(); skins = (d.skins || []).map(s => ({ ...s, wrap: normalize(s.wrap) })); }
  } catch (e) { }
  if (!skins.length && CONFIG.repo) statusEl.textContent = 'Пока пусто. Будьте первым: соберите скин в редакторе и нажмите «Выложить в библиотеку».';
  render();
  if (CONFIG.repo && skins.length) liveLikes();
  q.addEventListener('input', render); sortSel.addEventListener('change', render);
  gunSel.addEventListener('change', () => { for (const a of grid.children) draw(a, performance.now() / 1000); });
  document.getElementById('anco').addEventListener('change', e => { useAnco = e.target.checked; fillGuns(); for (const a of grid.children) draw(a, 0); });
  requestAnimationFrame(loop);
})();
