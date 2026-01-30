const favoritesList = document.getElementById('favoritesList');
const favoritesEmpty = document.getElementById('favoritesEmpty');
const arrivalBody = document.getElementById('arrivalBody');

const defaultApiBase = 'http://via-node-api-env.eba-g22ysqxn.us-east-2.elasticbeanstalk.com';
const API_BASE = localStorage.getItem('apiBase') || defaultApiBase;
const FAVORITES_KEY = 'favorites';

function getFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveFavorites(list) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
}

function formatTime(epochMs) {
  const date = new Date(epochMs);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function minutesAway(epochMs) {
  const diff = Math.max(0, Math.round((epochMs - Date.now()) / 60000));
  return diff;
}

async function fetchJSON(path) {
  const resp = await fetch(`${API_BASE}${path}`);
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(text || `HTTP ${resp.status}`);
  }
  return resp.json();
}

function renderArrivals(arrivals) {
  arrivalBody.innerHTML = '';
  if (!arrivals.length) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="4" class="empty">No arrivals found yet.</td>';
    arrivalBody.appendChild(row);
    return;
  }

  arrivals.forEach(a => {
    const row = document.createElement('tr');
    const routeLabel = a.route_short_name || a.route_long_name || a.route_id || '-';
    const destinationLabel =
      a.trip_headsign ||
      a.direction_name ||
      a.direction_label ||
      (a.direction_id != null ? `Direction ${a.direction_id}` : '-');
    const etaLabel = formatTime(a.eta_epoch);
    const mins = minutesAway(a.eta_epoch);
    row.innerHTML = `
      <td>${routeLabel}</td>
      <td>${destinationLabel}</td>
      <td>${etaLabel}</td>
      <td>${mins} min</td>
    `;
    arrivalBody.appendChild(row);
  });
}

async function loadArrivals(fav) {
  try {
    const data = await fetchJSON(`/api/mbta/arrivals?stop_id=${encodeURIComponent(fav.stop_id)}&route_id=${encodeURIComponent(fav.route_id)}&direction_id=${encodeURIComponent(fav.direction_id)}`);
    renderArrivals(data.arrivals || []);
  } catch (e) {
    renderArrivals([]);
  }
}

function renderFavorites() {
  const favorites = getFavorites();
  favoritesList.innerHTML = '';

  if (!favorites.length) {
    favoritesEmpty.classList.remove('hidden');
    return;
  }

  favoritesEmpty.classList.add('hidden');

  favorites.forEach((fav, index) => {
    const row = document.createElement('div');
    row.className = 'favorite-row';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'favorite-btn';
    btn.textContent = `${fav.route_label} > ${fav.direction_label} > ${fav.stop_label}`;
    btn.addEventListener('click', () => loadArrivals(fav));

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'delete-btn';
    del.textContent = 'Delete';
    del.addEventListener('click', () => {
      const next = getFavorites().filter((_, i) => i !== index);
      saveFavorites(next);
      renderFavorites();
      renderArrivals([]);
    });

    row.appendChild(btn);
    row.appendChild(del);
    favoritesList.appendChild(row);
  });
}

renderFavorites();
