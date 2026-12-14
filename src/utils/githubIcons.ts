export const DEFAULT_ICONS_REPO = 'DotStefano/SVGlab-icons';
export const BIOICONS_REPO = 'duerrsimon/bioicons';

const REPOS_LIST_STORAGE_KEY = 'svglab_gh_repos_list_v1';
const CACHE_PREFIX = 'svglab_gh_repo_cache_v2::';
const SMALL_REPO_TTL_MS = 10 * 60 * 1000; // 10 minutes
const LARGE_REPO_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface SavedGithubRepo {
  id: string;
  repo: string; // e.g. "DotStefano/SVGlab-icons"
  label: string; // Display tab name
  subfolder?: string; // Optional folder prefix e.g. "static/icons"
  builtin?: boolean;
  accent?: 'blue' | 'green' | 'purple';
}

export interface GithubIconItem {
  id: string;
  name: string;
  category: string;
  path: string;
  url: string;
  ext: string;
  license?: string;
  author?: string;
}

export interface GithubIconsCatalog {
  repo: string;
  branch: string;
  fetchedAt: number;
  items: GithubIconItem[];
  categories: string[];
  hasLicenses: boolean;
}

export const DEFAULT_SAVED_REPOS: SavedGithubRepo[] = [
  {
    id: 'repo-svglab-icons',
    repo: DEFAULT_ICONS_REPO,
    label: 'SVGlab-icons',
    builtin: true,
    accent: 'blue',
  },
  {
    id: 'repo-bioicons',
    repo: BIOICONS_REPO,
    label: 'Bioicons',
    subfolder: 'static/icons',
    builtin: true,
    accent: 'green',
  },
];

const VALID_EXT_RE = /\.(svg|png|jpe?g|webp)$/i;

/**
 * Parses a GitHub repository input like:
 * - "owner/repo"
 * - "https://github.com/owner/repo"
 * - "https://github.com/owner/repo/tree/main/icons/biology"
 */
export function parseGithubRepoUrl(input: string): {
  repo: string;
  subfolder?: string;
} | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const cleaned = trimmed
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');

  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0];
  const repoName = parts[1];
  if (!owner || !repoName) return null;

  let subfolder: string | undefined;
  // Support pasted URLs like github.com/owner/repo/tree/main/path/to/icons
  if (parts.length >= 5 && (parts[2] === 'tree' || parts[2] === 'blob')) {
    subfolder = parts.slice(4).join('/');
  } else if (parts.length >= 3 && parts[2] !== 'tree' && parts[2] !== 'blob') {
    subfolder = parts.slice(2).join('/');
  }

  return {
    repo: `${owner}/${repoName}`,
    subfolder: subfolder?.replace(/^\/+|\/+$/g, '') || undefined,
  };
}

export function getSavedGithubRepos(): SavedGithubRepo[] {
  try {
    const raw = localStorage.getItem(REPOS_LIST_STORAGE_KEY);
    if (!raw) return DEFAULT_SAVED_REPOS;
    const parsed = JSON.parse(raw) as SavedGithubRepo[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SAVED_REPOS;
    // Ensure builtins exist
    const existingIds = new Set(parsed.map((r) => r.id));
    const merged = [...parsed];
    for (const def of DEFAULT_SAVED_REPOS) {
      if (!existingIds.has(def.id)) {
        merged.unshift(def);
      }
    }
    return merged;
  } catch {
    return DEFAULT_SAVED_REPOS;
  }
}

export function saveGithubRepos(repos: SavedGithubRepo[]) {
  try {
    localStorage.setItem(REPOS_LIST_STORAGE_KEY, JSON.stringify(repos));
  } catch {
    // Ignore storage quota errors
  }
}

function prettifyName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function prettifyLicense(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (s === 'cc-0' || s === 'cc0') return 'CC0';
  if (s === 'mit') return 'MIT';
  if (s === 'bsd') return 'BSD';
  return raw
    .replace(/^cc-by-sa-/i, 'CC BY-SA ')
    .replace(/^cc-by-/i, 'CC BY ')
    .replace(/^cc-/i, 'CC ')
    .replace(/[_-]+/g, ' ')
    .toUpperCase()
    .trim();
}

function encodePathSegments(path: string): string {
  return path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function getCacheKey(repo: string, subfolder?: string): string {
  return `${CACHE_PREFIX}${repo.toLowerCase()}::${(subfolder || '').toLowerCase()}`;
}

function isBioiconsLayout(repo: string, relParts: string[]): boolean {
  if (repo.toLowerCase() === BIOICONS_REPO.toLowerCase() && relParts.length >= 4) {
    return true;
  }
  const first = (relParts[0] || '').toLowerCase();
  return (
    relParts.length >= 4 &&
    (first === 'cc-0' ||
      first === 'cc0' ||
      first.startsWith('cc-by') ||
      first === 'mit' ||
      first === 'bsd')
  );
}

function buildRepoItemsFromPaths(
  repo: string,
  branch: string,
  paths: string[],
  subfolder?: string
): GithubIconItem[] {
  const prefix = subfolder
    ? `${subfolder.replace(/^\/+|\/+$/g, '').toLowerCase()}/`
    : '';

  const items: GithubIconItem[] = [];
  for (const path of paths) {
    const rel =
      prefix && path.toLowerCase().startsWith(prefix)
        ? path.slice(prefix.length)
        : path;
    const parts = rel.split('/').filter(Boolean);
    if (parts.length === 0) continue;

    const fileName = parts[parts.length - 1];
    const ext = fileName.split('.').pop()?.toLowerCase() || 'svg';
    const url = `https://raw.githubusercontent.com/${repo}/${branch}/${encodePathSegments(
      path
    )}`;

    if (isBioiconsLayout(repo, parts)) {
      items.push({
        id: `gh-${repo}-${path}`,
        name: prettifyName(fileName) || fileName,
        category: prettifyName(parts[1]) || 'General',
        path,
        url,
        ext,
        license: prettifyLicense(parts[0]),
        author: prettifyName(parts[2]),
      });
    } else {
      const folder = parts.length > 1 ? prettifyName(parts[0]) : 'General';
      items.push({
        id: `gh-${repo}-${path}`,
        name: prettifyName(fileName) || fileName,
        category: folder || 'General',
        path,
        url,
        ext,
      });
    }
  }

  items.sort((a, b) => a.name.localeCompare(b.name));
  return items;
}

interface CompactRepoCache {
  branch: string;
  fetchedAt: number;
  paths: string[];
}

export function getCachedRepoCatalog(
  entry: SavedGithubRepo
): GithubIconsCatalog | null {
  try {
    const raw = localStorage.getItem(getCacheKey(entry.repo, entry.subfolder));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CompactRepoCache;
    if (!Array.isArray(parsed.paths)) return null;
    const items = buildRepoItemsFromPaths(
      entry.repo,
      parsed.branch,
      parsed.paths,
      entry.subfolder
    );
    const categories = Array.from(new Set(items.map((i) => i.category))).sort((a, b) =>
      a.localeCompare(b)
    );
    return {
      repo: entry.repo,
      branch: parsed.branch,
      fetchedAt: parsed.fetchedAt,
      items,
      categories,
      hasLicenses: items.some((i) => Boolean(i.license)),
    };
  } catch {
    return null;
  }
}

/**
 * Fetches all SVG / image icons from any public GitHub repository (with optional subfolder),
 * grouping them automatically by folder (or Bioicons license/category/author structure).
 */
export async function fetchRepoCatalog(
  entry: SavedGithubRepo,
  forceRefresh = false
): Promise<GithubIconsCatalog> {
  const cached = getCachedRepoCatalog(entry);
  if (!forceRefresh && cached) {
    const ttl = cached.items.length > 200 ? LARGE_REPO_TTL_MS : SMALL_REPO_TTL_MS;
    if (Date.now() - cached.fetchedAt < ttl) {
      return cached;
    }
  }

  const branches = ['main', 'master'];
  let treeData: { tree?: { path: string; type: string }[] } | null = null;
  let usedBranch = 'main';
  let lastError = '';

  for (const br of branches) {
    const apiUrl = `https://api.github.com/repos/${entry.repo}/git/trees/${br}?recursive=1`;
    const resp = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (resp.ok) {
      treeData = (await resp.json()) as { tree?: { path: string; type: string }[] };
      usedBranch = br;
      break;
    }
    if (resp.status === 404) {
      lastError = `No se encontró el repositorio público "${entry.repo}" (o está vacío sin commits).`;
      continue;
    }
    if (resp.status === 409) {
      return {
        repo: entry.repo,
        branch: br,
        fetchedAt: Date.now(),
        items: [],
        categories: [],
        hasLicenses: false,
      };
    }
    if (resp.status === 403) {
      if (cached) return cached;
      throw new Error(
        'Límite temporal de GitHub API alcanzado. Intenta de nuevo en unos minutos.'
      );
    }
    lastError = `Error ${resp.status} al consultar GitHub.`;
  }

  if (!treeData) {
    if (cached) return cached;
    throw new Error(
      lastError ||
        `No se pudo leer el repositorio "${entry.repo}". Verifica que sea público.`
    );
  }

  const cleanSub = entry.subfolder?.replace(/^\/+|\/+$/g, '').toLowerCase();
  const isBioRepo = entry.repo.toLowerCase() === BIOICONS_REPO.toLowerCase();

  const paths = (treeData.tree || [])
    .filter((item) => {
      if (item.type !== 'blob') return false;
      if (item.path.startsWith('.')) return false;
      if (isBioRepo && !item.path.toLowerCase().endsWith('.svg')) return false;
      if (!VALID_EXT_RE.test(item.path)) return false;
      if (cleanSub) {
        return item.path.toLowerCase().startsWith(`${cleanSub}/`);
      }
      return true;
    })
    .map((item) => item.path);

  const items = buildRepoItemsFromPaths(
    entry.repo,
    usedBranch,
    paths,
    entry.subfolder
  );
  const categories = Array.from(new Set(items.map((i) => i.category))).sort((a, b) =>
    a.localeCompare(b)
  );

  const catalog: GithubIconsCatalog = {
    repo: entry.repo,
    branch: usedBranch,
    fetchedAt: Date.now(),
    items,
    categories,
    hasLicenses: items.some((i) => Boolean(i.license)),
  };

  try {
    const compact: CompactRepoCache = {
      branch: usedBranch,
      fetchedAt: catalog.fetchedAt,
      paths,
    };
    localStorage.setItem(
      getCacheKey(entry.repo, entry.subfolder),
      JSON.stringify(compact)
    );
  } catch {
    // Ignore storage quota errors
  }

  return catalog;
}

/**
 * Fetches raw SVG markup from a remote GitHub raw URL so it can be imported as a
 * fully editable SVG layer (recolorable paths, strokes, opacity, and animations).
 */
export async function fetchIconAsSvgText(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const text = await resp.text();
    if (!text.includes('<svg')) return null;
    return text;
  } catch {
    return null;
  }
}

/**
 * Fetches a remote icon image/SVG and converts it to a self-contained data URL
 * so exported .svg, video, and .pptx files work 100% offline.
 */
export async function fetchIconAsDataUrl(url: string): Promise<string> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return url;
    const blob = await resp.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || url));
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

// ==================== COMMUNITY TEMPLATES FROM SVGLAB-ICONS REPO ====================

export interface CommunityTemplateEntry {
  id: string;
  name: string;
  path: string;
  url: string;
  /** 'json' = saved SVGlab project, 'svg' = editable SVG figure */
  kind?: 'json' | 'svg';
}

const COMMUNITY_TPL_CACHE_KEY = 'svglab_community_templates_v2';
const COMMUNITY_TPL_TTL_MS = 15 * 60 * 1000;

/**
 * Discovers community JSON templates placed in `Templates/*.json` inside DotStefano/SVGlab-icons.
 * Returns an empty array gracefully if the folder does not exist yet.
 */
export async function fetchCommunityTemplates(
  repo = DEFAULT_ICONS_REPO,
  forceRefresh = false
): Promise<CommunityTemplateEntry[]> {
  try {
    if (!forceRefresh) {
      const raw = localStorage.getItem(COMMUNITY_TPL_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          fetchedAt: number;
          items: CommunityTemplateEntry[];
        };
        if (Date.now() - parsed.fetchedAt < COMMUNITY_TPL_TTL_MS) {
          return parsed.items;
        }
      }
    }
  } catch {
    // Ignore cache errors
  }

  for (const br of ['main', 'master']) {
    try {
      const resp = await fetch(
        `https://api.github.com/repos/${repo}/git/trees/${br}?recursive=1`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (!resp.ok) continue;
      const data = (await resp.json()) as {
        tree?: { path: string; type: string }[];
      };
      const items: CommunityTemplateEntry[] = (data.tree || [])
        .filter(
          (e) =>
            e.type === 'blob' &&
            /^templates\/.+\.(json|svg)$/i.test(e.path)
        )
        .map((e) => {
          const fname = e.path.split('/').pop() || e.path;
          return {
            id: `comm-tpl-${e.path}`,
            name: prettifyName(fname) || fname,
            path: e.path,
            kind: /\.svg$/i.test(e.path) ? ('svg' as const) : ('json' as const),
            url: `https://raw.githubusercontent.com/${repo}/${br}/${encodePathSegments(
              e.path
            )}`,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));

      try {
        localStorage.setItem(
          COMMUNITY_TPL_CACHE_KEY,
          JSON.stringify({ fetchedAt: Date.now(), items })
        );
      } catch {
        // Ignore storage errors
      }
      return items;
    } catch {
      // Ignore network errors
    }
  }
  return [];
}
