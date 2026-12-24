const KEY = 'hindsight.v1';
const $ = id => document.getElementById(id);

const valid = x => x && typeof x.text === 'string' && x.p >= 50 && x.p <= 99 &&
  typeof x.due === 'string' && [null, true, false].includes(x.result);

let items = [];
try { items = JSON.parse(localStorage.getItem(KEY) || '[]').filter(valid); } catch {}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); }
  catch { alert('Could not save. Export a backup now.'); }
  render();
}

function el(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function button(label, action) {
  const b = el('button', label);
  b.type = 'button';
  b.onclick = action;
  return b;
}

function renderList() {
  const list = $('list');
  list.replaceChildren();
  if (!items.length) list.append(el('li', 'No predictions yet. Add your first one above.'));
  const sorted = [...items].sort((a, b) =>
    (a.result !== null) - (b.result !== null) || a.due.localeCompare(b.due));
  for (const item of sorted) {
    const li = el('li', '');
    const info = el('span', item.text);
    info.append(el('small', `${item.p}% sure, check on ${item.due}`));
    li.append(info);
    if (item.result === null) {
      li.append(
        button('Happened', () => { item.result = true; save(); }),
        button('Did not', () => { item.result = false; save(); }));
    } else {
      li.append(el('b', item.result ? 'Happened' : 'Did not', item.result ? 'hit' : 'miss'));
    }
    li.append(button('Delete', () => {
      items = items.filter(x => x !== item);
      save();
    }));
    list.append(li);
  }
}

function renderChart() {
  const done = items.filter(x => x.result !== null);
  const x = v => 40 + (v - 50) * 5.2;
  const y = v => 280 - v * 2.6;
  let svg = `<path d="M40 20V280H300" fill="none" stroke="currentColor"/>
    <path d="M${x(50)} ${y(50)}L${x(100)} ${y(100)}" stroke="currentColor" stroke-dasharray="5"/>
    <text x="40" y="296">50%</text><text x="275" y="296">100%</text>
    <text x="8" y="24">100</text><text x="20" y="280">0</text>
    <text x="115" y="314">How sure you were</text>
    <text x="48" y="24">How often right (%)</text>`;
  for (let low = 50; low < 100; low += 10) {
    const group = done.filter(i => i.p >= low && i.p < low + 10);
    if (!group.length) continue;
    const sure = group.reduce((s, i) => s + i.p, 0) / group.length;
    const right = 100 * group.filter(i => i.result).length / group.length;
    svg += `<circle cx="${x(sure)}" cy="${y(right)}" r="${Math.min(5 + group.length, 16)}" style="fill:var(--accent)"><title>${Math.round(sure)}% sure, ${Math.round(right)}% right, ${group.length} predictions</title></circle>`;
  }
  $('chart').innerHTML = svg;

  if (!done.length) {
    $('summary').textContent = 'Resolve a prediction to see your first dot.';
    return;
  }
  const gap = Math.round(done.reduce((s, i) => s + i.p - 100 * i.result, 0) / done.length);
  const verdict = done.length < 10 ? 'Too few to judge yet.' :
    gap > 5 ? `You are overconfident by ${gap} points.` :
    gap < -5 ? `You are underconfident by ${-gap} points.` : 'You are well calibrated.';
  $('summary').textContent = `${done.length} resolved. ${verdict} Dots below the dashed line mean you were too sure.`;
}

function render() { renderList(); renderChart(); }

$('p').oninput = e => $('pOut').textContent = e.target.value;

$('form').onsubmit = e => {
  e.preventDefault();
  const text = $('text').value.trim();
  if (!text) return;
  items.push({ text, p: Number($('p').value), due: $('due').value, result: null });
  e.target.reset();
  $('pOut').textContent = 70;
  save();
};

$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' }));
  a.download = 'hindsight-backup.json';
  a.click();
  URL.revokeObjectURL(a.href);
};

$('import').onchange = async e => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(data) || !data.every(valid)) throw new Error();
    items = items.concat(data.filter(d => !items.some(i => i.text === d.text && i.due === d.due)));
    save();
  } catch {
    alert('Import failed. Choose a Hindsight backup file.');
  }
  e.target.value = '';
};

render();
