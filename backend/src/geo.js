// Géocodage et calcul d'itinéraire via des services publics gratuits, sans clé.
// Géocodage : Base Adresse Nationale (api-adresse.data.gouv.fr) — officiel, France.
// Itinéraire : OSRM (router.project-osrm.org) — distance routière.

const GEOCODER = process.env.GEOCODER_URL || 'https://api-adresse.data.gouv.fr';
const OSRM = process.env.OSRM_URL || 'https://router.project-osrm.org';
const TIMEOUT_MS = Number(process.env.GEO_TIMEOUT_MS) || 8000;

// fetch avec timeout : évite qu'une requête réseau qui pend ne bloque le serveur.
async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`délai dépassé (${TIMEOUT_MS} ms)`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function geocode(query) {
  let data;
  try {
    data = await fetchJson(`${GEOCODER}/search/?limit=1&q=${encodeURIComponent(query)}`);
  } catch (e) {
    throw new Error(`Service de géocodage injoignable : ${e.message}`);
  }
  const feature = data.features?.[0];
  if (!feature?.geometry?.coordinates) return null;
  const [lon, lat] = feature.geometry.coordinates;
  return { lat, lon, display_name: feature.properties?.label };
}

// Suggestions d'adresses pour l'autocomplétion (BAN, mode autocomplete).
// Renvoie une liste de libellés complets normalisés.
export async function suggestAddresses(query, limit = 5) {
  let data;
  try {
    data = await fetchJson(
      `${GEOCODER}/search/?autocomplete=1&limit=${limit}&q=${encodeURIComponent(query)}`,
    );
  } catch (e) {
    throw new Error(`Service de géocodage injoignable : ${e.message}`);
  }
  return (data.features || []).map((f) => f.properties?.label).filter(Boolean);
}

export async function routeDistanceKm(from, to) {
  const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;
  let data;
  try {
    data = await fetchJson(`${OSRM}/route/v1/driving/${coords}?overview=false`);
  } catch (e) {
    throw new Error(`Service d'itinéraire injoignable : ${e.message}`);
  }
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error('Itinéraire introuvable entre ces deux adresses');
  // distance en mètres -> km arrondi au dixième
  return Math.round((data.routes[0].distance / 1000) * 10) / 10;
}
