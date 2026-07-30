(() => {
  'use strict';

  const LS_KEYS = {
    acts: 'rg_acts_v1',
    favorites: 'rg_favorites_v1',
    mapImage: 'rg_map_image_v1',
    pins: 'rg_pins_v1',
    operatingDates: 'rg_operating_dates_v1',
    selectedDate: 'rg_selected_date_v1',
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // ---------- storage helpers ----------
  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage failed', e);
      return false;
    }
  }

  // ---------- state ----------
  let acts = load(LS_KEYS.acts, null);
  let operatingDates = load(LS_KEYS.operatingDates, []);
  let favorites = new Set(load(LS_KEYS.favorites, []));
  let pins = load(LS_KEYS.pins, []);
  let searchTerm = '';
  let selectedDate = load(LS_KEYS.selectedDate, 'all');
  let categoryData = {};
  let activeCategory = 'all';

  async function ensureSeedActs() {
    if (acts && operatingDates.length) return;
    try {
      const res = await fetch('data/schedule.json');
      const json = await res.json();
      if (!acts) acts = json.acts || [];
      if (!operatingDates.length) operatingDates = json.operatingDates || [];
    } catch (e) {
      if (!acts) acts = [];
    }
    save(LS_KEYS.acts, acts);
    save(LS_KEYS.operatingDates, operatingDates);
  }

  function persistActs() { save(LS_KEYS.acts, acts); }
  function persistFavorites() { save(LS_KEYS.favorites, Array.from(favorites)); }
  function persistPins() { save(LS_KEYS.pins, pins); }

  // ---------- tabs ----------
  function showTab(name) {
    $$('.view').forEach(v => v.classList.remove('active'));
    $(`#view-${name}`).classList.add('active');
    $$('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $('#fab-add-act').style.display = name === 'schedule' ? 'flex' : 'none';
    if (name === 'map') requestAnimationFrame(fitMapToWrap);
  }
  $$('.tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  function actMatchesDate(act) {
    if (selectedDate === 'all') return true;
    if (!act.dateStart || !act.dateEnd) return true; // runs every operating day
    return selectedDate >= act.dateStart && selectedDate <= act.dateEnd;
  }

  function populateDateSelect() {
    const sel = $('#date-select');
    // rebuild options (keep "All Dates" first)
    sel.innerHTML = '<option value="all">All Dates</option>';
    operatingDates.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.code;
      opt.textContent = d.label;
      sel.appendChild(opt);
    });
    sel.value = operatingDates.some(d => d.code === selectedDate) ? selectedDate : 'all';
  }

  $('#date-select').addEventListener('change', (e) => {
    selectedDate = e.target.value;
    save(LS_KEYS.selectedDate, selectedDate);
    renderSchedule();
    renderFavorites();
  });

  $('#btn-reset-schedule').addEventListener('click', async () => {
    if (!confirm('Reload the bundled schedule data? This replaces the current acts list with whatever ships in the app (any acts you added by hand will be lost). Your favorites and map pins are not affected.')) return;
    try {
      const res = await fetch('data/schedule.json', { cache: 'reload' });
      const json = await res.json();
      acts = json.acts || [];
      operatingDates = json.operatingDates || [];
      selectedDate = 'all';
      favorites = new Set([...favorites].filter(id => acts.some(a => a.id === id)));
      persistActs();
      save(LS_KEYS.operatingDates, operatingDates);
      save(LS_KEYS.selectedDate, selectedDate);
      persistFavorites();
      populateDateSelect();
      renderSchedule();
      renderFavorites();
    } catch (e) {
      alert('Could not reload the schedule data. Make sure you have a connection and try again.');
    }
  });

  // ---------- time helpers ----------
  function nowHM() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
  function toMinutes(hm) {
    const [h, m] = hm.split(':').map(Number);
    return h * 60 + m;
  }
  function fmtTime(hm) {
    const [h, m] = hm.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = ((h + 11) % 12) + 1;
    return `${h12}:${String(m).padStart(2, '0')} ${period}`;
  }

  // ---------- schedule rendering ----------
  function renderCrier() {
    const n = nowHM();
    const sorted = [...acts].filter(actMatchesDate).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    const live = sorted.find(a => toMinutes(a.start) <= n && n < toMinutes(a.end));
    const upcoming = sorted.filter(a => toMinutes(a.start) > n).sort((a, b) => toMinutes(a.start) - toMinutes(b.start))[0];

    if (live) {
      $('#crier-now').textContent = `Now: ${live.name} — ${live.stage}`;
    } else if (sorted.length) {
      $('#crier-now').textContent = `No act on right now`;
    } else {
      $('#crier-now').textContent = `Nothing on the bill yet — tap + to add one`;
    }
    $('#crier-next').textContent = upcoming
      ? `Next up: ${upcoming.name} at ${fmtTime(upcoming.start)}, ${upcoming.stage}`
      : (sorted.length ? 'That\'s the last act of the day' : '');
  }

  function actCard(act, n) {
    const isLive = toMinutes(act.start) <= n && n < toMinutes(act.end);
    const starred = favorites.has(act.id);
    const el = document.createElement('div');
    el.className = 'act-card' + (isLive ? ' live' : '');
    const dateNote = (act.notes && act.notes !== 'Every operating day')
      ? `<div class="act-datenote">${escapeHtml(act.notes)}</div>`
      : '';
    el.innerHTML = `
      <div class="act-time">${fmtTime(act.start)}</div>
      <div class="act-body">
        <div class="act-name">${escapeHtml(act.name)}</div>
        <div class="act-stage">${escapeHtml(act.stage)} &middot; until ${fmtTime(act.end)}</div>
        ${dateNote}
      </div>
      <button class="star-btn ${starred ? 'on' : ''}" data-id="${act.id}" aria-label="Favorite">${starred ? '★' : '☆'}</button>
    `;
    el.querySelector('.act-body').addEventListener('click', () => openActModal(act));
    el.querySelector('.star-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(act.id);
    });
    return el;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toggleFavorite(id) {
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    persistFavorites();
    renderSchedule();
    renderFavorites();
  }

  function renderSchedule() {
    const n = nowHM();
    const list = $('#schedule-list');
    list.innerHTML = '';

    const term = searchTerm.trim().toLowerCase();
    let sorted = [...acts].filter(actMatchesDate).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    if (term) {
      sorted = sorted.filter(a => a.name.toLowerCase().includes(term));
    }

    const eyebrow = $('#schedule-eyebrow');
    const dateLabel = selectedDate === 'all' ? null : (operatingDates.find(d => d.code === selectedDate) || {}).label;
    if (term) {
      const count = sorted.length;
      const suffix = dateLabel ? ` on ${dateLabel}` : '';
      eyebrow.textContent = count
        ? `${count} showing${count === 1 ? '' : 's'} match "${searchTerm.trim()}"${suffix}`
        : `No matches for "${searchTerm.trim()}"${suffix}`;
    } else {
      eyebrow.textContent = dateLabel ? `Full Bill \u2014 ${dateLabel}` : 'Full Bill \u2014 All Dates';
    }

    if (!acts.length) {
      list.innerHTML = `<div class="empty-state"><h3>No acts yet</h3><p>Tap the + button to add the first one from the printed program.</p></div>`;
    } else if (term && !sorted.length) {
      list.innerHTML = `<div class="empty-state"><h3>Nothing found</h3><p>No act names match "${escapeHtml(searchTerm.trim())}". Check the spelling or clear the search to see everything.</p></div>`;
    } else {
      sorted.forEach(act => list.appendChild(actCard(act, n)));
    }
    renderCrier();
  }

  $('#act-search').addEventListener('input', (e) => {
    searchTerm = e.target.value;
    $('#act-search-clear').style.display = searchTerm ? 'block' : 'none';
    renderSchedule();
  });
  $('#act-search-clear').addEventListener('click', () => {
    searchTerm = '';
    $('#act-search').value = '';
    $('#act-search-clear').style.display = 'none';
    renderSchedule();
    $('#act-search').focus();
  });

  function renderFavorites() {
    const n = nowHM();
    const list = $('#favorites-list');
    list.innerHTML = '';
    const starred = acts.filter(a => favorites.has(a.id) && actMatchesDate(a)).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    if (!starred.length) {
      list.innerHTML = `<div class="empty-state"><h3>No favorites yet</h3><p>Tap the star on any act in the Schedule tab to pin it here.</p></div>`;
    } else {
      starred.forEach(act => list.appendChild(actCard(act, n)));
    }
  }

  async function ensureCategoryData() {
    if (Object.keys(categoryData).length) return;
    try {
      const res = await fetch('data/map-categories.json');
      categoryData = await res.json();
    } catch (e) {
      categoryData = {};
    }
  }

  const CATEGORY_COLORS = {
    shops: '#D32F2F',
    stages: '#c9b800',
    beerwine: '#6325b0',
    food: '#4653CB',
  };

  function renderCategoryDots() {
    const layer = $('#category-layer');
    layer.innerHTML = '';
    if (!naturalW || activeCategory === 'clear') return;
    const cats = activeCategory === 'all' ? Object.keys(CATEGORY_COLORS) : [activeCategory];
    cats.forEach(cat => {
      (categoryData[cat] || []).forEach(p => {
        const px = (p.xPct / 100) * naturalW;
        const py = (p.yPct / 100) * naturalH;
        const dot = document.createElement('div');
        dot.className = 'category-dot';
        dot.style.left = px + 'px';
        dot.style.top = py + 'px';
        dot.style.background = CATEGORY_COLORS[cat];
        layer.appendChild(dot);
      });
    });
  }

  $$('.map-filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      $$('.map-filter-chip').forEach(b => b.classList.toggle('active', b === btn));
      renderCategoryDots();
    });
  });

  // ---------- act editor ----------
  const actModal = $('#act-modal');
  function openActModal(act) {
    $('#act-modal-title').textContent = act ? 'Edit Act' : 'Add an Act';
    $('#act-id').value = act ? act.id : '';
    $('#act-name').value = act ? act.name : '';
    $('#act-stage').value = act ? act.stage : '';
    $('#act-start').value = act ? act.start : '';
    $('#act-end').value = act ? act.end : '';
    $('#act-delete').style.display = act ? 'block' : 'none';
    actModal.classList.add('open');
  }
  function closeActModal() { actModal.classList.remove('open'); }
  $('#fab-add-act').addEventListener('click', () => openActModal(null));
  $('#act-cancel').addEventListener('click', closeActModal);
  $('#act-save').addEventListener('click', () => {
    const id = $('#act-id').value || 'a' + Date.now();
    const name = $('#act-name').value.trim();
    const stage = $('#act-stage').value.trim();
    const start = $('#act-start').value;
    const end = $('#act-end').value;
    if (!name || !start || !end) { alert('Name, start time, and end time are required.'); return; }
    const idx = acts.findIndex(a => a.id === id);
    const existing = idx >= 0 ? acts[idx] : null;
    const record = {
      id, name, stage, start, end,
      notes: existing ? existing.notes : '',
      dateStart: existing ? existing.dateStart : null,
      dateEnd: existing ? existing.dateEnd : null,
    };
    if (idx >= 0) acts[idx] = record; else acts.push(record);
    persistActs();
    closeActModal();
    renderSchedule();
    renderFavorites();
  });
  $('#act-delete').addEventListener('click', () => {
    const id = $('#act-id').value;
    acts = acts.filter(a => a.id !== id);
    favorites.delete(id);
    persistActs(); persistFavorites();
    closeActModal();
    renderSchedule();
    renderFavorites();
  });

  // ---------- map ----------
  const mapWrap = $('#map-wrap');
  const holder = $('#map-canvas-holder');
  const mapImg = $('#map-img');
  const pinsLayer = $('#pins-layer');
  let mapScale = 1, mapX = 0, mapY = 0;
  let addingPin = false;
  let naturalW = 0, naturalH = 0;

  function applyTransform() {
    holder.style.transform = `translate(${mapX}px, ${mapY}px) scale(${mapScale})`;
  }

  function fitMapToWrap() {
    if (!naturalW || !naturalH) return;
    const wrapRect = mapWrap.getBoundingClientRect();
    const fit = Math.min(wrapRect.width / naturalW, wrapRect.height / naturalH);
    mapScale = fit;
    mapX = (wrapRect.width - naturalW * fit) / 2;
    mapY = (wrapRect.height - naturalH * fit) / 2;
    applyTransform();
  }

  function loadMapImage(dataUrl) {
    mapImg.src = dataUrl;
    mapImg.onload = () => {
      naturalW = mapImg.naturalWidth;
      naturalH = mapImg.naturalHeight;
      $('#map-empty').style.display = 'none';
      $('#map-toolbar').style.display = 'flex';
      $('#map-hint').style.display = 'block';
      const isCustom = !!load(LS_KEYS.mapImage, null);
      $('#btn-reset-map').style.display = isCustom ? 'block' : 'none';
      $('#map-filter-bar').style.display = isCustom ? 'none' : 'flex';
      fitMapToWrap();
      renderPins();
      renderCategoryDots();
    };
    mapImg.onerror = () => {
      // Bundled map failed to load (e.g. very first load with no connection at all
      // and the service worker hasn't cached it yet) — fall back to the upload prompt.
      $('#map-empty').style.display = 'flex';
      $('#map-toolbar').style.display = 'none';
      $('#map-hint').style.display = 'none';
    };
  }

  function renderPins() {
    pinsLayer.innerHTML = '';
    pins.forEach(p => {
      const px = (p.xPct / 100) * naturalW;
      const py = (p.yPct / 100) * naturalH;
      const el = document.createElement('div');
      el.className = 'pin';
      el.style.left = px + 'px';
      el.style.top = py + 'px';
      el.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2C7.6 2 4 5.6 4 10c0 6 8 12 8 12s8-6 8-12c0-4.4-3.6-8-8-8z" fill="#8C2F39" stroke="#EDE6D6" stroke-width="1.2"/><circle cx="12" cy="10" r="3" fill="#EDE6D6"/></svg><span class="pin-label">${escapeHtml(p.label)}</span>`;
      el.addEventListener('click', (e) => { e.stopPropagation(); openPinModal(p); });
      pinsLayer.appendChild(el);
    });
  }

  $('#btn-add-map').addEventListener('click', () => $('#map-file-input').click());
  $('#btn-replace-map').addEventListener('click', () => $('#map-file-input').click());
  $('#map-file-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (save(LS_KEYS.mapImage, reader.result)) {
        loadMapImage(reader.result);
      } else {
        alert('That image was too large to store on this device. Try a smaller screenshot.');
      }
    };
    reader.readAsDataURL(file);
  });

  $('#btn-reset-map').addEventListener('click', () => {
    if (!confirm('Switch back to the official village map? Any pins you dropped will stay, but may land in the wrong spot if your custom photo was framed differently.')) return;
    localStorage.removeItem(LS_KEYS.mapImage);
    loadMapImage('data/village-map.jpg');
  });

  $('#btn-add-pin').addEventListener('click', () => {
    addingPin = true;
    $('#btn-add-pin').textContent = 'Tap the map to place\u2026';
  });

  // pan / zoom via pointer events
  const activePointers = new Map();
  let lastDist = null, lastMid = null;

  holder.parentElement.addEventListener('pointerdown', (e) => {
    if (!naturalW) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId);
  });

  mapWrap.addEventListener('pointerup', (e) => {
    activePointers.delete(e.pointerId);
    lastDist = null; lastMid = null;
    if (addingPin && e.target === mapImg) {
      const rect = mapImg.getBoundingClientRect();
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;
      addingPin = false;
      $('#btn-add-pin').textContent = '+ Drop a Pin';
      openPinModal({ id: null, label: '', xPct, yPct });
    }
  });

  mapWrap.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    const prev = activePointers.get(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1 && !addingPin) {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      mapX += dx; mapY += dy;
      applyTransform();
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      if (lastDist) {
        const scaleDelta = dist / lastDist;
        const wrapRect = mapWrap.getBoundingClientRect();
        const focalX = mid.x - wrapRect.left;
        const focalY = mid.y - wrapRect.top;
        const newScale = Math.min(6, Math.max(0.2, mapScale * scaleDelta));
        mapX = focalX - ((focalX - mapX) / mapScale) * newScale;
        mapY = focalY - ((focalY - mapY) / mapScale) * newScale;
        mapScale = newScale;
        applyTransform();
      }
      lastDist = dist; lastMid = mid;
    }
  });

  mapWrap.addEventListener('wheel', (e) => {
    if (!naturalW) return;
    e.preventDefault();
    const wrapRect = mapWrap.getBoundingClientRect();
    const focalX = e.clientX - wrapRect.left;
    const focalY = e.clientY - wrapRect.top;
    const newScale = Math.min(6, Math.max(0.2, mapScale * (e.deltaY < 0 ? 1.1 : 0.9)));
    mapX = focalX - ((focalX - mapX) / mapScale) * newScale;
    mapY = focalY - ((focalY - mapY) / mapScale) * newScale;
    mapScale = newScale;
    applyTransform();
  }, { passive: false });

  window.addEventListener('resize', () => { if (naturalW) fitMapToWrap(); });

  // ---------- pin editor ----------
  const pinModal = $('#pin-modal');
  let editingPin = null;
  function openPinModal(p) {
    editingPin = p;
    $('#pin-label').value = p.label || '';
    $('#pin-delete').style.display = p.id ? 'block' : 'none';
    pinModal.classList.add('open');
  }
  function closePinModal() { pinModal.classList.remove('open'); editingPin = null; }
  $('#pin-cancel').addEventListener('click', closePinModal);
  $('#pin-save').addEventListener('click', () => {
    const label = $('#pin-label').value.trim();
    if (!label) { alert('Give the pin a label.'); return; }
    if (editingPin.id) {
      const rec = pins.find(p => p.id === editingPin.id);
      rec.label = label;
    } else {
      pins.push({ id: 'p' + Date.now(), label, xPct: editingPin.xPct, yPct: editingPin.yPct });
    }
    persistPins();
    closePinModal();
    renderPins();
  });
  $('#pin-delete').addEventListener('click', () => {
    pins = pins.filter(p => p.id !== editingPin.id);
    persistPins();
    closePinModal();
    renderPins();
  });

  // ---------- boot ----------
  async function boot() {
    await ensureSeedActs();
    await ensureCategoryData();
    populateDateSelect();
    renderSchedule();
    renderFavorites();
    setInterval(renderCrier, 30000);

    const savedMap = load(LS_KEYS.mapImage, null);
    if (savedMap) {
      loadMapImage(savedMap);
    } else {
      // Ship with the official village map baked in — works offline immediately,
      // no upload needed. Replace Image still lets you swap in your own photo.
      loadMapImage('data/village-map.jpg');
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('service-worker.js').catch(() => {});
    }
    window.addEventListener('online', () => $('#net-pill').textContent = 'ONLINE');
    window.addEventListener('offline', () => $('#net-pill').textContent = 'OFFLINE READY');
    $('#net-pill').textContent = navigator.onLine ? 'ONLINE' : 'OFFLINE READY';
  }

  boot();
})();
