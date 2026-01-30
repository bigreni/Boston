const routeSelect = document.getElementById('routeSelect');
const directionSelect = document.getElementById('directionSelect');
const stopSelect = document.getElementById('stopSelect');
const arrivalBody = document.getElementById('arrivalBody');
const addFavoriteBtn = document.getElementById('addFavoriteBtn');
const favoriteMessage = document.getElementById('favoriteMessage');

const defaultApiBase = 'http://via-node-api-env.eba-g22ysqxn.us-east-2.elasticbeanstalk.com';
const API_BASE = localStorage.getItem('apiBase') || defaultApiBase;

const FAVORITES_KEY = 'favorites';

function showMessage(message) {
  if (!favoriteMessage) return;
  favoriteMessage.textContent = message;
  favoriteMessage.classList.remove('hidden');
  setTimeout(() => favoriteMessage.classList.add('hidden'), 2000);
}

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

function resetSelect(select, placeholder, disabled = true) {
  select.innerHTML = '';
  const opt = document.createElement('option');
  opt.value = '';
  opt.textContent = placeholder;
  select.appendChild(opt);
  select.disabled = disabled;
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

async function loadRoutes() {
  resetSelect(routeSelect, 'Loading routes...', true);
  resetSelect(directionSelect, 'Select a route first', true);
  resetSelect(stopSelect, 'Select a direction first', true);
  if (addFavoriteBtn) addFavoriteBtn.classList.add('hidden');

  try {
    const data = await fetchJSON('/api/mbta/routes');
    resetSelect(routeSelect, 'Select a route', false);
        data.routes.forEach(route => {
          const opt = document.createElement('option');
          opt.value = route.route_id;
          const label = route.display_name || route.route_short_name || route.route_long_name || route.route_id;
          opt.textContent = label;
          routeSelect.appendChild(opt);
        });
  } catch (e) {
    resetSelect(routeSelect, 'Unable to load routes', true);
  }
}

async function loadDirections(routeId) {
  resetSelect(directionSelect, 'Loading directions...', true);
  resetSelect(stopSelect, 'Select a direction first', true);
  renderArrivals([]);
  if (addFavoriteBtn) addFavoriteBtn.classList.add('hidden');

  try {
    const data = await fetchJSON(`/api/mbta/directions?route_id=${encodeURIComponent(routeId)}`);
    resetSelect(directionSelect, 'Select a direction', false);
    data.directions.forEach(dir => {
      const opt = document.createElement('option');
      opt.value = dir.direction_id;
      opt.textContent = dir.name;
      directionSelect.appendChild(opt);
    });
  } catch (e) {
    resetSelect(directionSelect, 'Unable to load directions', true);
  }
}

async function loadStops(routeId, directionId) {
  resetSelect(stopSelect, 'Loading stops...', true);
  renderArrivals([]);
  if (addFavoriteBtn) addFavoriteBtn.classList.add('hidden');

  try {
    const data = await fetchJSON(`/api/mbta/stops?route_id=${encodeURIComponent(routeId)}&direction_id=${encodeURIComponent(directionId)}`);
    resetSelect(stopSelect, 'Select a stop', false);
    data.stops.forEach(stop => {
      const opt = document.createElement('option');
      opt.value = stop.stop_id;
      opt.textContent = stop.stop_name || stop.stop_id;
      stopSelect.appendChild(opt);
    });
  } catch (e) {
    resetSelect(stopSelect, 'Unable to load stops', true);
  }
}

async function loadArrivals(stopId, routeId, directionId) {
  try {
    const data = await fetchJSON(`/api/mbta/arrivals?stop_id=${encodeURIComponent(stopId)}&route_id=${encodeURIComponent(routeId)}&direction_id=${encodeURIComponent(directionId)}`);
    renderArrivals(data.arrivals || []);
    if (addFavoriteBtn) addFavoriteBtn.classList.remove('hidden');
  } catch (e) {
    renderArrivals([]);
    if (addFavoriteBtn) addFavoriteBtn.classList.add('hidden');
  }
}

routeSelect.addEventListener('change', () => {
  const routeId = routeSelect.value;
  if (!routeId) {
    resetSelect(directionSelect, 'Select a route first', true);
    resetSelect(stopSelect, 'Select a direction first', true);
    renderArrivals([]);
    if (addFavoriteBtn) addFavoriteBtn.classList.add('hidden');
    return;
  }
  loadDirections(routeId);
});

directionSelect.addEventListener('change', () => {
  const routeId = routeSelect.value;
  const directionId = directionSelect.value;
  if (!routeId || !directionId) {
    resetSelect(stopSelect, 'Select a direction first', true);
    renderArrivals([]);
    if (addFavoriteBtn) addFavoriteBtn.classList.add('hidden');
    return;
  }
  loadStops(routeId, directionId);
});

stopSelect.addEventListener('change', () => {
  const stopId = stopSelect.value;
  const routeId = routeSelect.value;
  const directionId = directionSelect.value;
  if (!stopId) {
    renderArrivals([]);
    if (addFavoriteBtn) addFavoriteBtn.classList.add('hidden');
    return;
  }
  loadArrivals(stopId, routeId, directionId);
});

if (addFavoriteBtn) {
  addFavoriteBtn.addEventListener('click', () => {
    const routeId = routeSelect.value;
    const directionId = directionSelect.value;
    const stopId = stopSelect.value;
    if (!routeId || !directionId || !stopId) return;

    const routeLabel = routeSelect.options[routeSelect.selectedIndex]?.textContent || routeId;
    const directionLabel = directionSelect.options[directionSelect.selectedIndex]?.textContent || directionId;
    const stopLabel = stopSelect.options[stopSelect.selectedIndex]?.textContent || stopId;

    const favorites = getFavorites();
    const exists = favorites.some(f => f.route_id === routeId && f.direction_id === directionId && f.stop_id === stopId);
    if (exists) {
      showMessage('Stop is already in Favorites');
      return;
    }

    favorites.push({
      route_id: routeId,
      direction_id: directionId,
      stop_id: stopId,
      route_label: routeLabel,
      direction_label: directionLabel,
      stop_label: stopLabel
    });
    saveFavorites(favorites);
    showMessage('Added to favorites');
  });
}


   function onLoad() {
        if ((/(ipad|iphone|ipod|android|windows phone)/i.test(navigator.userAgent)) || (navigator.userAgent.includes("Mac") && "ontouchend" in document)) {
            document.addEventListener('deviceready', checkFirstUse, false);
        } else {
            notFirstUse();
        }
    }

  function initApp() {
    if (/(android)/i.test(navigator.userAgent)){
        interstitial = new admob.InterstitialAd({
            //dev
            adUnitId: 'ca-app-pub-3940256099942544/1033173712'
            //prod
            //adUnitId: 'ca-app-pub-9249695405712287/2015538523'
          });
        }
        else if(/(ipod|iphone|ipad)/i.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document)) {
            interstitial = new admob.InterstitialAd({
                //dev
                adUnitId: 'ca-app-pub-3940256099942544/4411468910'
                //prod
                //adUnitId: 'ca-app-pub-9249695405712287/3169612175'
              });
        }
        registerAdEvents();
        interstitial.load();
}

    // optional, in case respond to events or handle error
    function registerAdEvents() {
        // new events, with variable to differentiate: adNetwork, adType, adEvent
        document.addEventListener('admob.ad.load', function (data) {
            document.getElementById("screen").style.display = 'none';    
        });
        document.addEventListener('admob.ad.loadfail', function (data) {
            document.getElementById("screen").style.display = 'none'; 
        });
        document.addEventListener('admob.ad.show', function (data) { 
            document.getElementById("screen").style.display = 'none';     
        });
        document.addEventListener('admob.ad.dismiss', function (data) {
            document.getElementById("screen").style.display = 'none';     
        });
    }

  function checkFirstUse()
    {
        $("#message").text('WRTA is upgrading to a new bus tracking system. Thank you for your patience as we update the app to work with the new system.');
        $(".dropList").select2();
        loadRoutes();
        initApp();
        // checkSubscription();        
        checkPermissions();
        askRating();
        //document.getElementById("divSubscribe").style.display = "block";
        //document.getElementById("screen").style.display = 'none';     
    }

  function notFirstUse()
    {
        $("#message").text('WRTA is upgrading to a new bus tracking system. Thank you for your patience as we update the app to work with the new system.');
        $(".dropList").select2();
        loadRoutes();
        document.getElementById("screen").style.display = 'none';     
    }

    function checkPermissions(){
        const idfaPlugin = cordova.plugins.idfa;
    
        idfaPlugin.getInfo()
            .then(info => {
                if (!info.trackingLimited) {
                    return info.idfa || info.aaid;
                } else if (info.trackingPermission === idfaPlugin.TRACKING_PERMISSION_NOT_DETERMINED) {
                    return idfaPlugin.requestPermission().then(result => {
                        if (result === idfaPlugin.TRACKING_PERMISSION_AUTHORIZED) {
                            return idfaPlugin.getInfo().then(info => {
                                return info.idfa || info.aaid;
                            });
                        }
                    });
                }
            });
    }

function askRating()
{
    const appRatePlugin = AppRate;
    appRatePlugin.setPreferences({
        reviewType: {
            ios: 'AppStoreReview',
            android: 'InAppBrowser'
            },
    useLanguage:  'en',
    usesUntilPrompt: 10,
    promptAgainForEachNewVersion: true,
    storeAppURL: {
                ios: '1431626230',
                android: 'market://details?id=com.boston.free'
               }
    });

    AppRate.promptForRating(false);
}

function showAd()
{
    if ((/(ipad|iphone|ipod|android|windows phone)/i.test(navigator.userAgent)) || (navigator.userAgent.includes("Mac") && "ontouchend" in document)) {
        document.getElementById("screen").style.display = 'block';     
        interstitial.show();
        document.getElementById("screen").style.display = 'none';
    }
}
