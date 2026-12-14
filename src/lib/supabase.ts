import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  CustomShapeCategory,
  CustomShapeItem,
  PathwayProject,
} from '../types/pathway';

export function getUserDisplayName(user: User | null): string {
  if (!user) return '';
  const meta = user.user_metadata as
    | { username?: string; full_name?: string; name?: string }
    | undefined;
  const candidate =
    meta?.username?.trim() ||
    meta?.full_name?.trim() ||
    meta?.name?.trim();
  if (candidate) return candidate;
  if (user.email) return user.email.split('@')[0];
  return 'Cuenta';
}

function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

const CONFIG_STORAGE_KEY = 'svglab_supabase_config_v1';

// Existing localStorage keys for personal library items
export const LIB_SHAPES_KEY = 'metaboflow_custom_shapes_v1';
export const LIB_CATS_KEY = 'metaboflow_custom_categories_v1';
export const LIB_PALETTES_KEY = 'metaboflow_custom_palettes_v1';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'local';
}

export interface CloudProjectRecord {
  id: string;
  user_id: string;
  title: string;
  slides: PathwayProject[];
  slide_count: number;
  created_at: string;
  updated_at: string;
}

export interface CloudLibraryPayload {
  custom_shapes: CustomShapeItem[];
  custom_categories: CustomShapeCategory[];
  custom_palettes: string[];
  updated_at?: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function getSupabaseConfig(): SupabaseRuntimeConfig | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (envUrl && envKey) {
    return {
      url: normalizeSupabaseUrl(envUrl),
      anonKey: envKey,
      source: 'env',
    };
  }

  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: string; anonKey?: string };
    if (parsed.url?.trim() && parsed.anonKey?.trim()) {
      return {
        url: normalizeSupabaseUrl(parsed.url),
        anonKey: parsed.anonKey.trim(),
        source: 'local',
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveLocalSupabaseConfig(url: string, anonKey: string) {
  localStorage.setItem(
    CONFIG_STORAGE_KEY,
    JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() })
  );
  cachedClient = null;
  cachedSignature = '';
}

export function clearLocalSupabaseConfig() {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
  cachedClient = null;
  cachedSignature = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedSignature = sig;
  return cachedClient;
}

export async function listCloudProjects(
  client: SupabaseClient
): Promise<CloudProjectRecord[]> {
  const { data, error } = await client
    .from('svglab_projects')
    .select('id, user_id, title, slides, slide_count, created_at, updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as CloudProjectRecord[];
}

export async function saveCloudProject(
  client: SupabaseClient,
  opts: {
    id?: string | null;
    userId: string;
    title: string;
    slides: PathwayProject[];
  }
): Promise<CloudProjectRecord> {
  const now = new Date().toISOString();
  if (opts.id) {
    const { data, error } = await client
      .from('svglab_projects')
      .update({
        title: opts.title,
        slides: opts.slides,
        slide_count: opts.slides.length,
        updated_at: now,
      })
      .eq('id', opts.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as CloudProjectRecord;
  }

  const { data, error } = await client
    .from('svglab_projects')
    .insert({
      user_id: opts.userId,
      title: opts.title,
      slides: opts.slides,
      slide_count: opts.slides.length,
      updated_at: now,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as CloudProjectRecord;
}

export async function deleteCloudProject(
  client: SupabaseClient,
  id: string
): Promise<void> {
  const { error } = await client.from('svglab_projects').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

const GH_REPOS_SENTINEL_ID = '__svglab_gh_repos_v1__';
const GH_REPOS_LOCAL_KEY = 'svglab_gh_repos_list_v1';

export function readLocalLibrary(): CloudLibraryPayload {
  const safeParse = <T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  };
  const cats = safeParse<CustomShapeCategory[]>(LIB_CATS_KEY, []).filter(
    (c) => c.id !== GH_REPOS_SENTINEL_ID
  );
  const savedReposRaw = localStorage.getItem(GH_REPOS_LOCAL_KEY);
  const packedCats: CustomShapeCategory[] = savedReposRaw
    ? [...cats, { id: GH_REPOS_SENTINEL_ID, name: savedReposRaw }]
    : cats;

  return {
    custom_shapes: safeParse<CustomShapeItem[]>(LIB_SHAPES_KEY, []),
    custom_categories: packedCats,
    custom_palettes: safeParse<string[]>(LIB_PALETTES_KEY, []),
  };
}

export function writeLocalLibrary(lib: CloudLibraryPayload) {
  try {
    if (Array.isArray(lib.custom_shapes)) {
      localStorage.setItem(LIB_SHAPES_KEY, JSON.stringify(lib.custom_shapes));
    }
    if (Array.isArray(lib.custom_categories)) {
      const repoEntry = lib.custom_categories.find(
        (c) => c.id === GH_REPOS_SENTINEL_ID
      );
      if (repoEntry?.name) {
        try {
          const parsed = JSON.parse(repoEntry.name);
          if (Array.isArray(parsed) && parsed.length > 0) {
            localStorage.setItem(GH_REPOS_LOCAL_KEY, JSON.stringify(parsed));
          }
        } catch {
          // Ignore malformed repo list
        }
      }
      const cleanCats = lib.custom_categories.filter(
        (c) => c.id !== GH_REPOS_SENTINEL_ID
      );
      localStorage.setItem(LIB_CATS_KEY, JSON.stringify(cleanCats));
    }
    if (Array.isArray(lib.custom_palettes) && lib.custom_palettes.length > 0) {
      localStorage.setItem(LIB_PALETTES_KEY, JSON.stringify(lib.custom_palettes));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function pushCloudLibrary(
  client: SupabaseClient,
  userId: string
): Promise<void> {
  const local = readLocalLibrary();
  const { error } = await client.from('svglab_library').upsert(
    {
      user_id: userId,
      custom_shapes: local.custom_shapes,
      custom_categories: local.custom_categories,
      custom_palettes: local.custom_palettes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw new Error(error.message);
}

export async function pullCloudLibrary(
  client: SupabaseClient,
  userId: string
): Promise<CloudLibraryPayload | null> {
  const { data, error } = await client
    .from('svglab_library')
    .select('custom_shapes, custom_categories, custom_palettes, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const payload: CloudLibraryPayload = {
    custom_shapes: (data.custom_shapes || []) as CustomShapeItem[],
    custom_categories: (data.custom_categories || []) as CustomShapeCategory[],
    custom_palettes: (data.custom_palettes || []) as string[],
    updated_at: data.updated_at,
  };
  writeLocalLibrary(payload);
  return payload;
}
