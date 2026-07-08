import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const hasSupabaseConfig = () => {
  return (
    import.meta.env.VITE_SUPABASE_URL && 
    import.meta.env.VITE_SUPABASE_URL !== 'https://placeholder.supabase.co' &&
    import.meta.env.VITE_SUPABASE_ANON_KEY &&
    import.meta.env.VITE_SUPABASE_ANON_KEY !== 'placeholder'
  );
};

// ─── Utility Helpers for Case Conversion ───────────────────────────────────

export const toSnakeCase = (obj: any): any => {
  if (Array.isArray(obj)) {
    return obj.map(toSnakeCase);
  }
  if (obj !== null && typeof obj === 'object') {
    const n: any = {};
    for (const k of Object.keys(obj)) {
      const snake = k.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      n[snake] = toSnakeCase(obj[k]);
    }
    return n;
  }
  return obj;
};

export const toCamelCase = (obj: any): any => {
  if (Array.isArray(obj)) {
    return obj.map(toCamelCase);
  }
  if (obj !== null && typeof obj === 'object') {
    const n: any = {};
    for (const k of Object.keys(obj)) {
      const camel = k.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      n[camel] = toCamelCase(obj[k]);
    }
    return n;
  }
  return obj;
};

// ─── Database Sync Operations ──────────────────────────────────────────────

export async function syncItemToSupabase(table: string, oldItems: any[], newItems: any[]) {
  if (!hasSupabaseConfig()) return;

  // 1. Identify deleted items
  const newIds = new Set(newItems.map(item => item.id));
  const deletedIds = oldItems.filter(item => !newIds.has(item.id)).map(item => item.id);

  if (deletedIds.length > 0) {
    const { error: deleteError } = await supabase
      .from(table)
      .delete()
      .in('id', deletedIds);
    
    if (deleteError) {
      console.error(`[Supabase Sync] Error deleting from ${table}:`, deleteError);
    }
  }

  // 2. Identify upserted items (added or modified)
  // We can just upsert the entire new collection, or compare.
  // Upserting the entire array is simple, but comparing is more network efficient.
  // Let's do a simple comparison: find items that are either new or have changed.
  const oldMap = new Map(oldItems.map(item => [item.id, JSON.stringify(item)]));
  const changedItems = newItems.filter(item => {
    const oldStr = oldMap.get(item.id);
    return !oldStr || oldStr !== JSON.stringify(item);
  });

  if (changedItems.length > 0) {
    const dbRecords = toSnakeCase(changedItems);
    const { error: upsertError } = await supabase
      .from(table)
      .upsert(dbRecords);

    if (upsertError) {
      console.error(`[Supabase Sync] Error upserting to ${table}:`, upsertError);
    }
  }
}

export async function fetchCollectionFromSupabase(table: string) {
  if (!hasSupabaseConfig()) return null;

  const { data, error } = await supabase
    .from(table)
    .select('*');

  if (error) {
    console.error(`[Supabase Fetch] Error fetching from ${table}:`, error);
    return null;
  }

  return toCamelCase(data);
}

// ─── Cloud Storage (Supabase Storage) ──────────────────────────────────────

const STORAGE_BUCKET = 'hms-files';

/**
 * Uploads a file to Supabase Storage (or caches to localStorage if not configured).
 *
 * @param path  Storage path, e.g. "documents/tenant-123/lease.pdf"
 * @param file  A File object (from input[type=file]) or base64 data URL string
 * @returns     Public URL of the uploaded file (or local cache key)
 */
export async function uploadFileToSupabase(path: string, file: File | string): Promise<string> {
  // ── Supabase path ────────────────────────────────────────────────────────
  if (hasSupabaseConfig()) {
    try {
      let blob: Blob;

      if (typeof file === 'string') {
        // base64 data URL e.g. "data:image/jpeg;base64,..."
        const [header, data] = file.split(',');
        const mime = header.match(/:(.*?);/)?.[1] || 'application/octet-stream';
        const binary = atob(data);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        blob = new Blob([bytes], { type: mime });
      } else {
        blob = file;
      }

      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, blob, { upsert: true });

      if (error) {
        console.error('[Supabase Storage] Upload error:', error.message);
        // Fall through to localStorage fallback
      } else {
        const { data: urlData } = supabase.storage
          .from(STORAGE_BUCKET)
          .getPublicUrl(path);
        console.info('[Supabase Storage] Uploaded:', urlData.publicUrl);
        return urlData.publicUrl;
      }
    } catch (err) {
      console.error('[Supabase Storage] Exception:', err);
    }
  }

  // ── localStorage fallback ────────────────────────────────────────────────
  const cacheKey = `hms_file_${path.replace(/\//g, '_')}`;
  const dataUrl = typeof file === 'string' ? file : await fileToBase64(file);
  localStorage.setItem(cacheKey, dataUrl);
  console.info('[LocalStorage Cache] File cached under key:', cacheKey);
  return `local://${cacheKey}`;
}

/** Retrieve a locally cached file URL (resolves local:// URIs) */
export function resolveFileUrl(url: string): string {
  if (url?.startsWith('local://')) {
    const key = url.replace('local://', '');
    return localStorage.getItem(key) || '';
  }
  return url;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ─── Notification Sender ────────────────────────────────────────────────────

export interface NotificationPayload {
  type: 'SMS' | 'Email';
  to: string;       // Phone number or email address
  subject?: string; // Email subject (ignored for SMS)
  message: string;
}

/**
 * Sends a real SMS or Email notification via the backend /api/notifications/send endpoint.
 * Falls back to console logging if backend is unreachable or not configured.
 */
export async function sendNotification(payload: NotificationPayload): Promise<boolean> {
  try {
    const res = await fetch('/api/notifications/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Unknown error' }));
      console.warn('[Notification] Backend error:', err);
      return false;
    }

    const result = await res.json();
    console.info('[Notification] Sent successfully:', result);
    return true;
  } catch (err) {
    console.warn('[Notification] Unreachable – logging locally:', payload);
    return false;
  }
}
