const DB_NAME = "lecturecraft-video-production";
const STORE_NAME = "audio-segments";
const DB_VERSION = 1;
const MAX_CACHE_ENTRIES = 80;
const MAX_SEGMENT_BYTES = 12 * 1024 * 1024;

function openDatabase() {
  if (!globalThis.indexedDB) return Promise.resolve(null);
  return new Promise(resolve => {
    let request;
    try { request = indexedDB.open(DB_NAME, DB_VERSION); }
    catch { resolve(null); return; }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export async function createAudioCacheKey({ text, voice, style }) {
  const source = [String(voice || ""), String(style || ""), String(text || "")].join("\\u0000");
  if (globalThis.crypto?.subtle && globalThis.TextEncoder) {
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
      return "audio-v1:" + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    } catch { /* Use the deterministic fallback below. */ }
  }
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return "audio-v1:fallback:" + (hash >>> 0).toString(16) + ":" + source.length;
}

export async function getCachedAudioSegment(key) {
  const db = await openDatabase();
  if (!db) return null;
  try {
    const record = await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    if (!record || !(record.blob instanceof Blob)) return null;
    if (Date.now() - Number(record.savedAt || 0) > 90 * 24 * 60 * 60 * 1000) {
      await deleteCachedAudioSegment(key);
      return null;
    }
    return record;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function saveCachedAudioSegment(key, blob, mimeType) {
  if (!key || !(blob instanceof Blob) || !blob.size || blob.size > MAX_SEGMENT_BYTES) return false;
  const db = await openDatabase();
  if (!db) return false;
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({ key, blob, mimeType: String(mimeType || blob.type || "audio/mpeg"), savedAt: Date.now(), size: blob.size });
      const trim = store.getAll();
      trim.onsuccess = () => {
        const records = (trim.result || []).sort((a, b) => Number(a.savedAt || 0) - Number(b.savedAt || 0));
        records.slice(0, Math.max(0, records.length - MAX_CACHE_ENTRIES)).forEach(record => store.delete(record.key));
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  } finally {
    db.close();
  }
}

async function deleteCachedAudioSegment(key) {
  const db = await openDatabase();
  if (!db) return;
  try {
    await new Promise(resolve => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
      tx.onabort = resolve;
    });
  } finally {
    db.close();
  }
}
