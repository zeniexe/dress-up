// The rack on the right, the mannequins on the left.
import { makeRoom, SLOT } from './mannequin.js';

const $ = (q) => document.querySelector(q), all = (q) => [...document.querySelectorAll(q)];
const pieces = await (await fetch('clothes.json')).json();
const room = await makeRoom($('canvas'));
const START = { him: ['Eclipse Tee', 'Torment Sweats'], her: ['Black Knight Tank', 'Torment Sweats'] };
const dressed = {};
$('#say').textContent = '';

for (const p of pieces) {
  const b = document.createElement('button');
  b.dataset.n = p.name;
  b.innerHTML = `<img src="${p.back}" alt=""><span>${p.name}</span>`;
  b.onclick = () => (room.on[SLOT[p.kind]]?.p === p ? (room.off(SLOT[p.kind]), marks()) : wear(p));
  $('#rack').append(b);
}

async function wear(p) {
  try { await room.wear(p) } catch { $('#say').textContent = 'That picture could not load.' }
  marks();
}
function marks() {
  const on = new Set(Object.values(room.on).map((o) => o.p.name));
  for (const b of all('#rack button')) b.setAttribute('aria-pressed', on.has(b.dataset.n));
  for (const b of all('#who button')) b.setAttribute('aria-pressed', b.dataset.w === room.who());
  $('[data-v=spin]').setAttribute('aria-pressed', room.spin());
  $('[data-v=head]').setAttribute('aria-pressed', room.hasHead());
}
// each of them keeps their own outfit
async function show(who) {
  for (const k of who === 'both' ? ['him', 'her'] : [who]) {
    await room.show(who, k);
    if (dressed[k]) continue;
    dressed[k] = true;
    for (const n of START[k]) await room.wear(pieces.find((p) => p.name === n));
  }
  marks();
}
for (const b of all('#who button')) b.onclick = () => show(b.dataset.w);
for (const b of all('#view button')) b.onclick = () => {
  const v = b.dataset.v;
  if (v === 'spin') room.spin(!room.spin());
  else if (v === 'head') room.head(!room.hasHead());
  else if (v === 'strip') room.strip();
  else room.look(v);
  marks();
};

// any picture, printed on the chest of a plain black shirt. It never leaves this page
$('.own input').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try { await wear({ name: 'Your own', kind: 'tee', ...(await print(await createImageBitmap(f))) }) } catch { $('#say').textContent = 'That is not a picture I can read.' }
};
export async function print(im) {
  const make = (draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#202023';
    g.fillRect(0, 0, 1024, 1024);
    if (draw) { const s = Math.min(330 / im.width, 400 / im.height); g.drawImage(im, 512 - (im.width * s) / 2, 300, im.width * s, im.height * s) }
    return c.toDataURL('image/png');
  };
  return { front: make(true), back: make(false) };
}

new ResizeObserver(() => room.size()).observe($('canvas'));
await show('him');
room.spin(!matchMedia('(prefers-reduced-motion:reduce)').matches);
marks();
room.start();
window.dressUp = { room, show, wear, print, pieces };
