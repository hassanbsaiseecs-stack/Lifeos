// Marks vault: everything inside is AES-GCM encrypted with a key derived from your PIN (PBKDF2, 200k rounds).
// Without the PIN the marks cannot be read, even from a backup file.
import { S, save } from './store.js';

const enc = new TextEncoder(), dec = new TextDecoder();
const toB64 = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
const fromB64 = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));

async function derive(pin, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const empty = () => ({ marks: {}, weights: {}, grades: {} });

export const vault = {
  key: null, data: null, fails: 0, lockUntil: 0,
  isSet: () => !!S().vault,
  isOpen: () => !!vault.data,
  async create(pin) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    vault.key = await derive(pin, salt);
    vault.data = empty();
    S().vault = { salt: toB64(salt) };
    await vault.persist();
  },
  async unlock(pin) {
    if (Date.now() < vault.lockUntil) return 'wait';
    const v = S().vault;
    try {
      const key = await derive(pin, fromB64(v.salt));
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(v.iv) }, key, fromB64(v.ct));
      vault.key = key; vault.data = { ...empty(), ...JSON.parse(dec.decode(pt)) }; vault.fails = 0;
      return 'ok';
    } catch {
      vault.fails++;
      if (vault.fails >= 5) { vault.lockUntil = Date.now() + 30000; vault.fails = 0; }
      return 'bad';
    }
  },
  async persist() {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vault.key, enc.encode(JSON.stringify(vault.data)));
    S().vault = { ...S().vault, iv: toB64(iv), ct: toB64(ct) };
    save();
  },
  async changePin(newPin) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    vault.key = await derive(newPin, salt);
    S().vault = { salt: toB64(salt) };
    await vault.persist();
  },
  lock() { vault.key = null; vault.data = null; },
  wipe() { vault.lock(); S().vault = null; save(); },
};
