// Client minimal pour l'API Jellyfin (aucune dépendance, utilise fetch de Node 20+).
import { randomUUID } from 'node:crypto';

const CLIENT = 'Adark Setup';
const VERSION = '0.1.0';

export class JellyfinError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export class Jellyfin {
  constructor(baseUrl, { deviceId = randomUUID(), token = null } = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.deviceId = deviceId;
    this.token = token;
  }

  authHeader() {
    const parts = [
      `Client="${CLIENT}"`,
      `Device="adark-setup"`,
      `DeviceId="${this.deviceId}"`,
      `Version="${VERSION}"`,
    ];
    if (this.token) parts.push(`Token="${this.token}"`);
    return `MediaBrowser ${parts.join(', ')}`;
  }

  async request(method, path, { query, body } = {}) {
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v === undefined || v === null) continue;
      if (Array.isArray(v)) v.forEach((x) => url.searchParams.append(k, String(x)));
      else url.searchParams.set(k, String(v));
    }
    const headers = { Authorization: this.authHeader() };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new JellyfinError(`${method} ${path} -> HTTP ${res.status} ${text.slice(0, 300)}`, res.status, text);
    }
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  /** Envoie une image : l'API Jellyfin attend son contenu encodé en base64. */
  async upload(path, buffer, contentType) {
    const res = await fetch(this.baseUrl + path, {
      method: 'POST',
      headers: { Authorization: this.authHeader(), 'Content-Type': contentType },
      body: buffer.toString('base64'),
    });
    if (!res.ok) throw new JellyfinError(`POST ${path} -> HTTP ${res.status} ${(await res.text()).slice(0, 300)}`, res.status);
  }

  get(path, opts) { return this.request('GET', path, opts); }
  post(path, opts) { return this.request('POST', path, opts); }

  /** Attend que le serveur réponde sur /health (utile juste après l'installation). */
  async waitUntilReady({ timeoutMs = 120_000, intervalMs = 2_000 } = {}) {
    const end = Date.now() + timeoutMs;
    let lastError;
    while (Date.now() < end) {
      try {
        const res = await fetch(this.baseUrl + '/health');
        if (res.ok) return;
        lastError = new Error(`HTTP ${res.status}`);
      } catch (e) {
        lastError = e;
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    throw new Error(`Le serveur Jellyfin ne répond pas sur ${this.baseUrl} (${lastError?.message ?? 'délai dépassé'})`);
  }

  async login(username, password) {
    const res = await this.post('/Users/AuthenticateByName', { body: { Username: username, Pw: password } });
    this.token = res.AccessToken;
    return res.User;
  }
}
