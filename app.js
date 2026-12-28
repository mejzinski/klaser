'use strict';
/* Klaser: zdjęcia i notatki są zapisywane tylko na tym urządzeniu (IndexedDB). Nic nie jest wysyłane do internetu. */
const $ = (s, k = document) => k.querySelector(s);
const app = $('#app'), okno = $('#okno');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
const liczba = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const odmiana = (n, a, b, c) => n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? b : c;
const dzis = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dataPl = (d) => { const [r, m, x] = (d || '').split('-').map(Number); return r && m && x ? new Date(r, m - 1, x).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
const ZRODLA = ['Znaleziona', 'Z portfela', 'Od kogoś', 'Wymiana'];
const svg = (d, r = 24) => `<svg aria-hidden="true" width="${r}" height="${r}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = { wstecz: '<path d="M15 5l-7 7 7 7"/>', dalej: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', aparat: '<path d="M4 8h3.5L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>', kopia: '<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19h14"/>' };

/* --- baza --- */
let baza, monety = [];
const otworz = () => new Promise((ok, zle) => {
  const p = indexedDB.open('klaser', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('monety', { keyPath: 'id' });
  p.onsuccess = () => ok(p.result); p.onerror = () => zle(p.error);
});
const zmien = (praca) => new Promise((ok, zle) => { const t = baza.transaction('monety', 'readwrite'); praca(t.objectStore('monety')); t.oncomplete = () => ok(); t.onerror = t.onabort = () => zle(t.error); });
const wczytaj = () => new Promise((ok, zle) => { const p = baza.transaction('monety').objectStore('monety').getAll(); p.onsuccess = () => ok(p.result.sort((a, b) => a.dodano - b.dodano)); p.onerror = () => zle(p.error); });
const pamiec = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* bez znaczenia */ } } };

/* --- drobne --- */
let zegar;
const powiedz = (t) => { const i = $('#info'); i.textContent = t; i.classList.add('widac'); clearTimeout(zegar); zegar = setTimeout(() => i.classList.remove('widac'), 3200); };
const nominal = (id) => NOMINALY.find((n) => n.id === id);
const wRoku = (id, rok) => monety.filter((m) => m.nominal === id && m.rok === rok);
const lataNominalu = (id) => [...new Set([...Object.keys(NAKLADY[id]).map(Number), ...monety.filter((m) => m.nominal === id).map((m) => m.rok)])].sort((a, b) => a - b);
const maLat = (id) => new Set(monety.filter((m) => m.nominal === id).map((m) => m.rok)).size;
const najrzadszy = (id) => Object.entries(NAKLADY[id]).filter(([, v]) => v).sort((a, b) => a[1] - b[1])[0];
function rysunek(n, d, rok) {
  const brzeg = n.srodek === n.ring ? Math.max(2, d * .035) : d * (n.id === '2zl' ? .22 : .167);
  const kolor = n.srodek === n.ring ? (n.ring === Z ? '#EACB78' : '#DDE2E3') : n.ring;
  const duza = d > 90;
  return `<span class="moneta" style="width:${d}px;height:${d}px;background:${n.srodek};border:${brzeg}px solid ${kolor};font-size:${d * (duza ? .34 : .4)}px;line-height:1">${n.n}${duza ? `<span style="font-size:${d * .085}px;line-height:1.3">${n.jm}</span>${rok ? `<span style="font-size:${d * .085}px;line-height:1.2">${rok}</span>` : ''}` : ''}</span>`;
}
const obraz = (src, d, alt) => `<img class="moneta" src="${esc(src)}" alt="${esc(alt)}" width="${d}" height="${d}">`;
const nazwaMonety = (m) => m.nominal ? `${nominal(m.nominal).nazwa}, ${m.rok}` : m.nazwa + (m.rokTekst ? `, ${m.rokTekst}` : '');
const wyglad = (m, d) => m.mini ? obraz(m.mini, d, '') : m.nominal ? rysunek(nominal(m.nominal), d) : `<span class="moneta" style="width:${d}px;height:${d}px;background:#9A9087;border:3px solid #B0A79E;font-size:${d * .4}px">?</span>`;
const pasek = (cel, prawo = '') => `<div class="gora"><a class="ikona" href="${cel}" aria-label="Wróć">${svg(I.wstecz)}</a>${prawo}</div>`;

/* --- ekrany --- */
let zakladka = 'obecne';
function ekranGlowny() {
  app.className = 'glowna';
  const lista = monety.filter((m) => !m.nominal && m.rodzaj === zakladka);
  let srodek;
  if (zakladka === 'obecne') srodek = `<div class="panel">${NOMINALY.map((n) => { const ile = maLat(n.id); return `<a class="wiersz" href="#/nominal/${n.id}"><span class="miejsce">${rysunek(n, Math.round(n.mm * 2))}</span><b>${n.nazwa}</b><span class="ile ${ile ? '' : 'zero'}">${ile ? `${ile} z ${lataNominalu(n.id).length}` : 'jeszcze żadnej'}</span>${svg(I.dalej, 16)}</a>`; }).join('')}</div>`;
  else if (lista.length) srodek = `<div class="panel">${lista.map((m) => `<a class="wiersz" style="min-height:78px" href="#/moneta/${esc(m.id)}"><span class="miejsce">${wyglad(m, 50)}</span><b>${esc(m.nazwa)}<small>${esc([m.rokTekst, m.kraj].filter(Boolean).join(', '))}</small></b>${svg(I.dalej, 16)}</a>`).join('')}</div>`;
  else srodek = `<div class="ramka">${zakladka === 'starsze' ? 'Masz starą monetę? Naciśnij plus i zrób jej zdjęcie.' : 'Tu trafią monety wybite z okazji rocznic i wydarzeń. Pierwszą dodasz plusem.'}</div>`;
  const nowe = monety.length - Number(pamiec.get('kopia-ile') || 0);
  app.innerHTML = `<div class="rzad"><h1>Mój klaser</h1><a class="ikona" href="#/kopia" aria-label="Kopia zapasowa" style="margin-right:-10px">${svg(I.kopia)}</a></div>
    <p class="cichy" style="margin:0;color:var(--zloto);font-weight:600">${monety.length ? `${monety.length} ${odmiana(monety.length, 'moneta', 'monety', 'monet')}` : 'Wybierz monetę i dodaj pierwszą do kolekcji'}</p>
    <div class="karty">${[['obecne', 'Obecne'], ['starsze', 'Starsze'], ['okazjonalne', 'Okazjonalne']].map(([k, t]) => `<button data-zakladka="${k}" aria-pressed="${k === zakladka}">${t}</button>`).join('')}</div>
    ${nowe >= 10 ? '<a class="drugi" href="#/kopia" style="border-color:var(--zloto);color:var(--zloto)">Czas zrobić kopię kolekcji</a>' : ''}
    ${srodek}
    <nav class="dol"><a class="plus" href="#/inna" aria-label="Dodaj inną monetę">${svg(I.plus, 28)}</a><span aria-hidden="true">Dodaj inną monetę</span></nav>`;
  app.onclick = (e) => { const b = e.target.closest('[data-zakladka]'); if (b) { zakladka = b.dataset.zakladka; ekranGlowny(); $(`[data-zakladka="${zakladka}"]`).focus({ preventScroll: true }); } };
}
function ekranNominalu(id) {
  const n = nominal(id); if (!n) return idz('#/');
  const lata = lataNominalu(id), mam = maLat(id), brak = lata.length - mam;
  app.innerHTML = `${pasek('#/')}<div class="rzad"><h1>${n.nazwa}</h1><div class="licznik">${mam} z ${lata.length}</div></div>
    <p class="cichy">${brak ? `${odmiana(brak, 'Brakuje', 'Brakują', 'Brakuje')} Ci jeszcze ${brak} ${odmiana(brak, 'rocznik', 'roczniki', 'roczników')}` : 'Masz komplet wszystkich roczników!'}</p>
    <div class="siatka">${lata.map((r) => { const t = wRoku(id, r); return t.length ? `<a class="miejsceroku" href="#/moneta/${esc(t[0].id)}" aria-label="${n.nazwa}, ${r}, masz ${t.length}">${wyglad(t[0], 62)}${t.length > 1 ? `<span class="razy">${t.length}</span>` : ''}<span>${r}</span></a>` : `<a class="miejsceroku brak" href="#/dodaj/${id}/${r}" aria-label="Dodaj ${n.nazwa}, ${r}"><span class="pusta">${svg(I.plus, 18)}</span><span>${r}</span></a>`; }).join('')}</div>
    <p class="cichy" style="margin-top:14px">Lat, których tu nie ma, nie szukaj: według NBP zwykłej monety wtedy nie bito. Najrzadszy jest rocznik ${najrzadszy(id)[0]}.</p>
    <button class="drugi" id="innyrok">Mam rocznik spoza listy</button>`;
  $('#innyrok').onclick = async () => { const r = await zapytajORok(); if (r) idz(`#/dodaj/${id}/${r}`); };
}
function ekranMonety(id) {
  const m = monety.find((x) => x.id === id); if (!m) return idz('#/');
  const n = m.nominal && nominal(m.nominal);
  const inne = n ? wRoku(m.nominal, m.rok) : [];
  const d = m.zdjecia.length > 1 ? 136 : 224;
  let fakty;
  if (n) {
    const ile = NAKLADY[m.nominal][m.rok];
    fakty = [['Metal', n.metal(m.rok)], ['Wybito', ile ? `${liczba(ile)} sztuk` : 'jeszcze nie wiadomo'], ['Średnica', `${String(n.mm).replace('.', ',')} mm`], ['Masa', `${String(n.g).replace('.', ',')} g`], ['Brzeg', n.rant], ['Z tyłu', 'nominał i liście dębu']];
  } else fakty = [['Rok', m.rokTekst], ['Kraj', m.kraj], ['Metal', m.metal], ['Średnica', m.srednica]].filter((f) => f[1]);
  const extra = n && m.rok < 1995 ? 'Wybito ją przed 1995 rokiem, ale do sklepów i portfeli trafiła dopiero 1 stycznia 1995.' : n && String(m.rok) === najrzadszy(m.nominal)[0] ? 'To najrzadszy rocznik tej monety na liście NBP. Pilnuj jej!' : '';
  app.innerHTML = `${pasek(n ? `#/nominal/${m.nominal}` : '#/', `<a class="tekstowy" style="display:flex;align-items:center" href="#/edytuj/${esc(m.id)}">Edytuj</a>`)}
    <div class="scena">${m.zdjecia.length ? m.zdjecia.map((z, i) => obraz(z, d, `${nazwaMonety(m)}, zdjęcie ${i + 1}`)).join('') : n ? rysunek(n, 224, m.rok) : wyglad(m, 160)}</div>
    <h1 style="font-size:32px;line-height:38px">${esc(n ? `${n.nazwa} z ${m.rok} roku` : nazwaMonety(m))}</h1>
    ${inne.length > 1 ? `<div class="wybor">${inne.map((x, i) => `<a href="#/moneta/${esc(x.id)}" style="padding:10px 16px;border-radius:12px;background:${x === m ? 'var(--zloto)' : 'var(--dol)'};color:${x === m ? 'var(--ciemny)' : 'inherit'};font-weight:600" ${x === m ? 'aria-current="true"' : ''}>Sztuka ${i + 1}</a>`).join('')}</div>` : ''}
    <div class="notatka"><div class="glowka"><span>Moja notatka</span><span>${esc(dataPl(m.data))}</span></div><p>${m.notatka ? esc(m.notatka) : 'Jeszcze nic tu nie ma. Skąd jest ta moneta?'}</p>${m.skad ? `<span class="metka">${esc(m.skad)}</span>` : ''}</div>
    ${fakty.length || m.opis ? `<h2 style="margin-top:20px">O tej monecie</h2>` : ''}
    ${m.opis ? `<p style="margin:8px 0 0;white-space:pre-wrap;overflow-wrap:anywhere">${esc(m.opis)}</p>` : ''}${extra ? `<p style="margin:8px 0 0">${extra}</p>` : ''}
    ${fakty.length ? `<dl>${fakty.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}
    ${n ? `<a class="drugi" style="margin-top:22px" href="#/dodaj/${m.nominal}/${m.rok}">Mam drugą taką samą</a>` : ''}`;
}
function formularz(m, nowa) {
  const n = m.nominal && nominal(m.nominal), f = { ...m, zdjecia: [...m.zdjecia] };
  const powrot = nowa ? (n ? `#/nominal/${m.nominal}` : '#/') : `#/moneta/${m.id}`;
  const pole = (nazwa, etykieta, podpowiedz, typ = 'text') => `<label class="pole">${etykieta}<input name="${nazwa}" type="${typ}" value="${esc(f[nazwa])}" placeholder="${podpowiedz}" autocomplete="off" maxlength="120"></label>`;
  app.innerHTML = `${pasek(powrot)}<h1>${n ? `${n.nazwa}, ${m.rok}` : nowa ? 'Inna moneta' : 'Edycja monety'}</h1>
    <div class="zdjecia" id="zdjecia"></div>
    ${n ? '' : `<p class="cichy" style="margin-top:10px">Nie szoruj starej monety przed zdjęciem. Łatwo ją porysować.</p>
    <fieldset><legend>Gdzie ją włożyć?</legend><div class="wybor" data-wybor="rodzaj">${[['starsze', 'Starsze'], ['okazjonalne', 'Okazjonalne']].map(([k, t]) => `<button type="button" data-w="${k}" aria-pressed="${f.rodzaj === k}">${t}</button>`).join('')}</div></fieldset>
    ${pole('nazwa', 'Co to za moneta?', 'na przykład 10 fenigów')}${pole('rokTekst', 'Rok na monecie', 'na przykład 1918')}${pole('kraj', 'Kraj', 'na przykład Królestwo Polskie')}`}
    <fieldset><legend>Skąd ją masz?</legend><div class="wybor" data-wybor="skad">${ZRODLA.map((z) => `<button type="button" data-w="${z}" aria-pressed="${f.skad === z}">${z}</button>`).join('')}</div></fieldset>
    ${pole('data', 'Od kiedy ją masz?', '', 'date')}
    <label class="pole">Twoja notatka<textarea name="notatka" maxlength="3000" placeholder="Gdzie ją znalazłaś? Od kogo jest? Czy ma jakąś historię?">${esc(f.notatka)}</textarea></label>
    ${n ? '' : `<label class="pole">Opis monety<textarea name="opis" maxlength="3000" placeholder="Co o niej wiadomo">${esc(f.opis)}</textarea></label>${pole('metal', 'Metal', 'na przykład żelazo')}${pole('srednica', 'Średnica', 'na przykład 21 mm')}`}
    <button class="glowny" id="zapisz">${nowa ? 'Włóż do klasera' : 'Zapisz zmiany'}</button>${nowa ? '' : '<button class="drugi usun" id="usun">Usuń tę monetę</button>'}`;
  const rysujZdjecia = () => { $('#zdjecia').innerHTML = ['Pierwsza strona', 'Druga strona'].map((t, i) => `<label class="zdjecie">${f.zdjecia[i] ? `<img class="kolo" src="${esc(f.zdjecia[i])}" alt="">` : `<span class="kolo">${svg(I.aparat, 30)}</span>`}<span>${f.zdjecia[i] ? 'Zmień zdjęcie' : t}</span><input type="file" accept="image/*" data-i="${i}" aria-label="${t}: ${f.zdjecia[i] ? 'zmień' : 'dodaj'} zdjęcie"></label>`).join(''); };
  rysujZdjecia();
  app.onclick = (e) => { const b = e.target.closest('[data-w]'); if (!b) return; const g = b.parentElement, k = g.dataset.wybor; f[k] = f[k] === b.dataset.w && k === 'skad' ? '' : b.dataset.w; g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.w === f[k])); };
  app.oninput = (e) => { if (e.target.name) f[e.target.name] = e.target.value; };
  app.onchange = async (e) => {
    if (e.target.type !== 'file' || !e.target.files[0]) return;
    const i = Number(e.target.dataset.i), plik = e.target.files[0]; e.target.value = '';
    try { const z = await kadruj(plik); if (z) { f.zdjecia[Math.min(i, f.zdjecia.length)] = z; rysujZdjecia(); } } catch { powiedz('Nie udało się otworzyć tego zdjęcia. Spróbuj innego.'); }
  };
  $('#zapisz').onclick = async (e) => {
    if (!n && !f.nazwa.trim()) { powiedz('Wpisz, co to za moneta'); return $('[name=nazwa]').focus(); }
    e.target.disabled = true;
    try {
      f.mini = f.zdjecia[0] ? await miniatura(f.zdjecia[0]) : '';
      await zmien((s) => s.put(f)); monety = await wczytaj();
      navigator.storage?.persist?.().catch(() => {});
      if (!n) zakladka = f.rodzaj;
      powiedz(nowa ? 'Moneta jest w klaserze' : 'Zapisane'); idz(nowa ? powrot : `#/moneta/${f.id}`, true);
    } catch (err) { console.error(err); e.target.disabled = false; powiedz('Nie udało się zapisać. Sprawdź, czy w telefonie jest wolne miejsce.'); }
  };
  if (!nowa) $('#usun').onclick = async () => {
    if (!await potwierdz('Usunąć tę monetę?', 'Zniknie razem ze zdjęciami i notatką. Tego nie da się cofnąć.', 'Usuń')) return;
    await zmien((s) => s.delete(m.id)); monety = await wczytaj(); powiedz('Moneta usunięta'); idz(n ? `#/nominal/${m.nominal}` : '#/', true);
  };
}
const nowaMoneta = (d) => ({ id: crypto.randomUUID ? crypto.randomUUID() : `m${Date.now()}${Math.random().toString(36).slice(2)}`, dodano: Date.now(), nominal: '', rok: 0, rodzaj: 'starsze', nazwa: '', rokTekst: '', kraj: '', metal: '', srednica: '', opis: '', skad: '', data: dzis(), notatka: '', zdjecia: [], mini: '', ...d });

/* --- okna --- */
function pokazOkno(html, gotowe) { return new Promise((ok) => { okno.innerHTML = html; let w = null; const koniec = (x) => { w = x; okno.close(); }; okno.onclose = () => { okno.innerHTML = ''; ok(w); }; okno.showModal(); gotowe(koniec); }); }
const potwierdz = (tytul, tresc, tak) => pokazOkno(`<h2>${tytul}</h2><p>${tresc}</p><button class="glowny" id="nie">Anuluj</button><button class="drugi usun" id="tak">${tak}</button>`, (k) => { $('#nie').onclick = () => k(false); $('#tak').onclick = () => k(true); });
const zapytajORok = () => pokazOkno('<h2>Jaki rocznik?</h2><p class="cichy">Sprawdź dwa razy cyfry na monecie.</p><label class="pole">Rok<input id="rok" inputmode="numeric" maxlength="4" autocomplete="off"></label><button class="glowny" id="ok">Dalej</button><button class="drugi" id="nie">Anuluj</button>', (k) => { $('#nie').onclick = () => k(null); $('#ok').onclick = () => { const r = Number($('#rok').value); if (Number.isInteger(r) && r >= 1990 && r <= new Date().getFullYear() + 1) k(r); else powiedz('Wpisz rok od 1990 do teraz'); }; });
async function otworzObraz(plik) {
  const url = URL.createObjectURL(plik), im = new Image();
  try { im.src = url; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(url), 60000); }
}
async function kadruj(plik) {
  const im = await otworzObraz(plik), W = im.naturalWidth, H = im.naturalHeight, bok = 800;
  let skala = 1.2, x = W / 2, y = H / 2;
  return pokazOkno(`<h2>Ustaw monetę w kółku</h2><div class="kadr"><canvas width="${bok}" height="${bok}"></canvas></div><label style="display:block;margin-top:12px;font-weight:600;font-size:15px">Przybliż<input type="range" id="zoom" min="1" max="8" step="0.02" value="1.2"></label><button class="glowny" id="ok" style="margin-top:4px">Gotowe</button><button class="drugi" id="nie">Anuluj</button>`, (k) => {
    const c = $('canvas', okno), g = c.getContext('2d'), kadr = $('.kadr', okno), zoom = $('#zoom');
    const rysuj = () => { const s = Math.min(W, H) / skala; x = Math.min(W - s / 2, Math.max(s / 2, x)); y = Math.min(H - s / 2, Math.max(s / 2, y)); g.drawImage(im, x - s / 2, y - s / 2, s, s, 0, 0, bok, bok); };
    const palce = new Map(); let odstep = 0;
    const rozstaw = () => { const [a, b] = [...palce.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    kadr.onpointerdown = (e) => { kadr.setPointerCapture(e.pointerId); palce.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (palce.size === 2) odstep = rozstaw(); };
    kadr.onpointermove = (e) => {
      const p = palce.get(e.pointerId); if (!p) return;
      const ile = Math.min(W, H) / skala / kadr.clientWidth / palce.size;
      x -= (e.clientX - p.x) * ile; y -= (e.clientY - p.y) * ile; p.x = e.clientX; p.y = e.clientY;
      if (palce.size === 2) { const o = rozstaw(); if (odstep) skala = Math.min(8, Math.max(1, skala * o / odstep)); odstep = o; zoom.value = skala; }
      rysuj();
    };
    kadr.onpointerup = kadr.onpointercancel = (e) => { palce.delete(e.pointerId); odstep = 0; };
    zoom.oninput = () => { skala = Number(zoom.value); rysuj(); };
    $('#nie').onclick = () => k(null); $('#ok').onclick = () => k(c.toDataURL('image/jpeg', .85)); rysuj();
  });
}
async function miniatura(src) { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 186; c.getContext('2d').drawImage(im, 0, 0, 186, 186); return c.toDataURL('image/jpeg', .8); }

/* --- kopia zapasowa --- */
const ZDJECIE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
function sprawdz(o) {
  if (!o || typeof o.id !== 'string' || !/^[\w-]{1,80}$/.test(o.id)) return null;
  const m = nowaMoneta({ id: o.id, dodano: Number(o.dodano) || Date.now() });
  for (const k of ['nazwa', 'rokTekst', 'kraj', 'metal', 'srednica', 'opis', 'skad', 'data', 'notatka']) m[k] = typeof o[k] === 'string' ? o[k].slice(0, 3000) : '';
  m.rodzaj = o.rodzaj === 'okazjonalne' ? 'okazjonalne' : 'starsze';
  if (o.nominal) { if (!nominal(o.nominal) || !Number.isInteger(o.rok) || o.rok < 1990 || o.rok > 2200) return null; m.nominal = o.nominal; m.rok = o.rok; } else if (!m.nazwa) return null;
  m.zdjecia = (Array.isArray(o.zdjecia) ? o.zdjecia : []).filter((z) => typeof z === 'string' && ZDJECIE.test(z)).slice(0, 2);
  m.mini = typeof o.mini === 'string' && ZDJECIE.test(o.mini) ? o.mini : m.zdjecia[0] || '';
  return m;
}
function ekranKopii() {
  const kiedy = pamiec.get('kopia-kiedy');
  app.innerHTML = `${pasek('#/')}<h1>Kopia zapasowa</h1>
    <p>Zdjęcia i notatki są tylko w tym telefonie. Jeśli telefon się zgubi albo usuniesz aplikację, przepadną. Dlatego co jakiś czas zapisz kopię, najlepiej w aplikacji Pliki, w iCloud Drive.</p>
    <p class="cichy">${kiedy ? `Ostatnia kopia: ${esc(dataPl(kiedy))}` : 'Nie masz jeszcze żadnej kopii.'}</p>
    <button class="glowny" id="eksport" ${monety.length ? '' : 'disabled'}>Zapisz kopię</button>
    <label class="drugi" style="position:relative;cursor:pointer">Wczytaj kopię<input type="file" id="import" accept=".json,application/json" style="position:absolute;inset:0;opacity:0"></label>
    <p class="cichy" style="margin-top:14px">Wczytanie kopii niczego nie usuwa. Dokłada monety, których nie ma w telefonie.</p>`;
  $('#eksport').onclick = async () => {
    const plik = new File([JSON.stringify({ aplikacja: 'klaser', wersja: 1, monety })], `klaser-kopia-${dzis()}.json`, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [plik] })) await navigator.share({ files: [plik] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(plik); a.download = plik.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
      pamiec.set('kopia-kiedy', dzis()); pamiec.set('kopia-ile', monety.length); ekranKopii(); powiedz('Kopia gotowa');
    } catch (e) { if (e.name !== 'AbortError') powiedz('Nie udało się zapisać kopii'); }
  };
  $('#import').onchange = async (e) => {
    const plik = e.target.files[0]; if (!plik) return;
    try {
      const o = JSON.parse(await plik.text()); if (o.aplikacja !== 'klaser' || !Array.isArray(o.monety)) throw 0;
      const mam = new Set(monety.map((m) => m.id)), nowe = o.monety.map(sprawdz).filter((m) => m && !mam.has(m.id));
      await zmien((s) => nowe.forEach((m) => s.put(m))); monety = await wczytaj(); ekranKopii();
      powiedz(nowe.length ? `Dodano ${nowe.length} ${odmiana(nowe.length, 'monetę', 'monety', 'monet')}` : 'Wszystkie monety z tej kopii już tu są');
    } catch { powiedz('To nie jest kopia z Klasera'); e.target.value = ''; }
  };
}

/* --- nawigacja --- */
const idz = (cel, zamiast) => { if (zamiast) { history.replaceState(null, '', cel); pokaz(); } else location.hash = cel; };
function pokaz() {
  if (okno.open) okno.close();
  app.className = ''; app.onclick = app.oninput = app.onchange = null;
  const [, co, a, b] = location.hash.split('/');
  if (co === 'nominal') ekranNominalu(a);
  else if (co === 'moneta') ekranMonety(a);
  else if (co === 'dodaj' && nominal(a) && Number(b) >= 1990 && Number(b) < 2200) formularz(nowaMoneta({ nominal: a, rok: Number(b) }), true);
  else if (co === 'inna') formularz(nowaMoneta({ rodzaj: zakladka === 'okazjonalne' ? 'okazjonalne' : 'starsze' }), true);
  else if (co === 'edytuj') { const m = monety.find((x) => x.id === a); m ? formularz(m, false) : idz('#/', true); }
  else if (co === 'kopia') ekranKopii();
  else ekranGlowny();
  scrollTo(0, 0);
}
(async () => {
  try { baza = await otworz(); monety = await wczytaj(); addEventListener('hashchange', pokaz); pokaz(); }
  catch (e) { console.error(e); app.innerHTML = '<h1>Klaser</h1><p>Nie mogę otworzyć pamięci telefonu. Zamknij kartę prywatną i otwórz aplikację w zwykłej.</p>'; }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
