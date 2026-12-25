const $ = id => document.getElementById(id);
const nn = n => String(n).padStart(2, '0');
const sel = $('session');
for (let n = 1; n <= 61; n++) sel.add(new Option('Assignment ' + n, n));

async function get(n) {
  const r = await fetch(`assignments/assignment${nn(n)}.html`);
  if (!r.ok) throw new Error('missing');
  return new DOMParser().parseFromString(await r.text(), 'text/html');
}

function count() {
  $('done').textContent = `Answered: ${document.querySelectorAll('#list input:checked').length}/${document.querySelectorAll('#list fieldset').length}`;
}

async function show() {
  $('error').textContent = '';
  try {
    const doc = await get(sel.value);
    $('title').textContent = doc.title;
    const rows = [...doc.querySelectorAll('#bank li')].map(li => li.textContent.split('|').map(s => s.trim()));
    $('list').replaceChildren(...rows.map(([q, ...o], i) => {
      const f = document.createElement('fieldset'), lg = document.createElement('legend');
      lg.textContent = `Q${i + 1}. ${q}`;
      f.append(lg);
      o.forEach((t, j) => {
        const l = document.createElement('label'), r = document.createElement('input');
        r.type = 'radio';
        r.name = 'q' + i;
        r.onchange = count;
        l.append(r, ` (${'ABCD'[j]}) ${t}`);
        f.append(l);
      });
      return f;
    }));
    count();
  } catch {
    $('list').replaceChildren();
    $('title').textContent = '';
    $('error').textContent = 'This assignment is not available yet.';
  }
}
sel.onchange = show;

(async () => {
  if (location.protocol !== 'file:') {
    await Promise.all([...sel.options].map(async o => {
      try {
        const t = (await get(o.value)).title;
        if (t) o.text = t;
      } catch { o.disabled = true; o.text += ' (coming soon)'; }
    }));
  }
  const wanted = [...sel.options].find(o => o.value === new URLSearchParams(location.search).get('session') && !o.disabled);
  const pick = wanted || [...sel.options].find(o => !o.disabled);
  if (pick) { pick.selected = true; show(); }
})();
