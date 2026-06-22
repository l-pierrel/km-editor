// Petit client HTTP : ajoute le jeton JWT et normalise la gestion d'erreur.

const TOKEN_KEY = 'km-editor-token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    // Jeton présent mais rejeté (expiré / compte supprimé) : on déconnecte et
    // on renvoie vers la page de connexion. Les 401 de /auth/* (sans jeton)
    // ne déclenchent pas ce comportement et affichent leur message normalement.
    if (res.status === 401 && token) {
      setToken(null);
      if (window.location.pathname !== '/connexion') window.location.href = '/connexion';
    }
    const message = data?.error || `Erreur ${res.status}`;
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }
  return data;
}

// Envoie un fichier brut (binaire) en POST avec le jeton ; la réponse JSON est
// normalisée comme api(). Content-Type ≠ application/json pour que le middleware
// express.json() laisse passer le corps jusqu'à la route d'import.
export async function uploadFile(path, file) {
  const headers = { 'Content-Type': 'application/octet-stream' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { method: 'POST', headers, body: file });

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      setToken(null);
      if (window.location.pathname !== '/connexion') window.location.href = '/connexion';
    }
    const error = new Error(data?.error || `Erreur ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

// Télécharge un fichier binaire (export PDF/Excel) en transmettant le jeton,
// puis déclenche l'enregistrement côté navigateur.
export async function downloadFile(path) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { headers });
  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try {
      const j = await res.json();
      message = j.error || message;
    } catch {
      /* réponse non-JSON */
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const dispo = res.headers.get('Content-Disposition') || '';
  const match = dispo.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : 'rapport';

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
