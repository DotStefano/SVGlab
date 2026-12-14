export const DEFAULT_ICONS_REPO = 'DotStefano/SVGlab-icons';
export const BIOICONS_REPO = 'duerrsimon/bioicons';
const REPO_STORAGE_KEY = 'svglab_gh_icons_repo_v1';
const CACHE_STORAGE_KEY = 'svglab_gh_icons_cache_v1';
const BIOICONS_CACHE_KEY = 'svglab_bioicons_cache_v1';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const BIOICONS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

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
}

const VALID_EXT_RE = /\.(svg|png|jpe?g|webp)$/i;

export function parseGithubRepoInput(input: string): string {
  const cleaned = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return DEFAULT_ICONS_REPO;
}

export function getSavedIconsRepo(): string {
  try {
    const raw = localStorage.getItem(REPO_STORAGE_KEY);
    if (raw && raw.includes('/')) return raw;
  } catch {
    // Ignore
  }
  return DEFAULT_ICONS_REPO;
}

export function saveIconsRepo(repo: string) {
  try {
    localStorage.setItem(REPO_STORAGE_KEY, parseGithubRepoInput(repo));
  } catch {
    // Ignore
  }
}

export function getCachedGithubCatalog(repo: string): GithubIconsCatalog | null {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GithubIconsCatalog;
    if (parsed.repo.toLowerCase() !== repo.toLowerCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function prettifyName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function encodePathSegments(path: string): string {
  return path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

/**
 * Fetches all image/SVG icons from a public GitHub repository, grouping them by top-level folder.
 */
export async function fetchGithubIconsCatalog(
  repoInput: string,
  forceRefresh = false
): Promise<GithubIconsCatalog> {
  const repo = parseGithubRepoInput(repoInput);
  const cached = getCachedGithubCatalog(repo);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  // Try 'main' first, then fallback to 'master'
  const branches = ['main', 'master'];
  let treeData: { tree?: { path: string; type: string }[] } | null = null;
  let usedBranch = 'main';
  let lastError = '';

  for (const br of branches) {
    const apiUrl = `https://api.github.com/repos/${repo}/git/trees/${br}?recursive=1`;
    const resp = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (resp.ok) {
      treeData = (await resp.json()) as { tree?: { path: string; type: string }[] };
      usedBranch = br;
      break;
    }
    if (resp.status === 404) {
      lastError = `No se encontró el repositorio público "${repo}" (o está vacío sin commits todavía).`;
      continue;
    }
    if (resp.status === 409) {
      // Empty repository (no commits yet)
      const emptyCatalog: GithubIconsCatalog = {
        repo,
        branch: br,
        fetchedAt: Date.now(),
        items: [],
        categories: [],
      };
      return emptyCatalog;
    }
    if (resp.status === 403) {
      throw new Error(
        'Límite temporal de consultas de GitHub API alcanzado. Intenta de nuevo en unos minutos.'
      );
    }
    lastError = `Error ${resp.status} al consultar GitHub.`;
  }

  if (!treeData) {
    throw new Error(
      lastError || `No se pudo leer el repositorio "${repo}". Verifica que sea público.`
    );
  }

  const entries = (treeData.tree || []).filter(
    (entry) =>
      entry.type === 'blob' &&
      VALID_EXT_RE.test(entry.path) &&
      !entry.path.startsWith('.')
  );

  const items: GithubIconItem[] = entries.map((entry) => {
    const parts = entry.path.split('/');
    const fileName = parts[parts.length - 1];
    const folder = parts.length > 1 ? prettifyName(parts[0]) : 'General';
    const ext = fileName.split('.').pop()?.toLowerCase() || 'svg';
    const rawUrl = `https://raw.githubusercontent.com/${repo}/${usedBranch}/${encodePathSegments(
      entry.path
    )}`;
    return {
      id: `gh-${entry.path}`,
      name: prettifyName(fileName) || fileName,
      category: folder || 'General',
      path: entry.path,
      url: rawUrl,
      ext,
    };
  });

  items.sort((a, b) => a.name.localeCompare(b.name));
  const categories = Array.from(new Set(items.map((i) => i.category))).sort((a, b) =>
    a.localeCompare(b)
  );

  const catalog: GithubIconsCatalog = {
    repo,
    branch: usedBranch,
    fetchedAt: Date.now(),
    items,
    categories,
  };

  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(catalog));
  } catch {
    // Ignore storage errors
  }

  return catalog;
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

function buildBioiconItem(path: string, branch: string): GithubIconItem | null {
  // Bioicons structure: static/icons/<license>/<category>/<author>/<file>.svg
  const rel = path.replace(/^static\/icons\//i, '');
  const parts = rel.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const fileName = parts[parts.length - 1];
  const ext = fileName.split('.').pop()?.toLowerCase() || 'svg';
  const license = parts.length >= 4 ? prettifyLicense(parts[0]) : undefined;
  const category =
    parts.length >= 4
      ? prettifyName(parts[1])
      : parts.length === 3
      ? prettifyName(parts[1])
      : prettifyName(parts[0]);
  const author = parts.length >= 4 ? prettifyName(parts[2]) : undefined;
  const url = `https://raw.githubusercontent.com/${BIOICONS_REPO}/${branch}/${encodePathSegments(
    path
  )}`;
  return {
    id: `bio-${path}`,
    name: prettifyName(fileName) || fileName,
    category: category || 'General',
    path,
    url,
    ext,
    license,
    author,
  };
}

interface CompactBioiconsCache {
  branch: string;
  fetchedAt: number;
  paths: string[];
}

export function getCachedBioiconsCatalog(): GithubIconsCatalog | null {
  try {
    const raw = localStorage.getItem(BIOICONS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CompactBioiconsCache;
    if (!Array.isArray(parsed.paths) || parsed.paths.length === 0) return null;
    const items = parsed.paths
      .map((p) => buildBioiconItem(p, parsed.branch))
      .filter((x): x is GithubIconItem => Boolean(x));
    items.sort((a, b) => a.name.localeCompare(b.name));
    const categories = Array.from(new Set(items.map((i) => i.category))).sort((a, b) =>
      a.localeCompare(b)
    );
    return {
      repo: BIOICONS_REPO,
      branch: parsed.branch,
      fetchedAt: parsed.fetchedAt,
      items,
      categories,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches the open-source Bioicons scientific vector catalog (duerrsimon/bioicons)
 * directly from GitHub, parsing license, category, and author metadata from static/icons/.
 */
export async function fetchBioiconsCatalog(
  forceRefresh = false
): Promise<GithubIconsCatalog> {
  const cached = getCachedBioiconsCatalog();
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < BIOICONS_TTL_MS) {
    return cached;
  }

  const branches = ['main', 'master'];
  let treeData: { tree?: { path: string; type: string }[] } | null = null;
  let usedBranch = 'main';
  let lastError = '';

  for (const br of branches) {
    const apiUrl = `https://api.github.com/repos/${BIOICONS_REPO}/git/trees/${br}?recursive=1`;
    const resp = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (resp.ok) {
      treeData = (await resp.json()) as { tree?: { path: string; type: string }[] };
      usedBranch = br;
      break;
    }
    if (resp.status === 403) {
      if (cached) return cached;
      throw new Error(
        'Límite temporal de GitHub API alcanzado. Intenta de nuevo en unos minutos.'
      );
    }
    lastError = `Error ${resp.status} al cargar Bioicons desde GitHub.`;
  }

  if (!treeData) {
    if (cached) return cached;
    throw new Error(lastError || 'No se pudo cargar el catálogo de Bioicons.');
  }

  const paths = (treeData.tree || [])
    .filter(
      (entry) =>
        entry.type === 'blob' &&
        /^static\/icons\/.+\.svg$/i.test(entry.path)
    )
    .map((entry) => entry.path);

  const items = paths
    .map((p) => buildBioiconItem(p, usedBranch))
    .filter((x): x is GithubIconItem => Boolean(x));

  items.sort((a, b) => a.name.localeCompare(b.name));
  const categories = Array.from(new Set(items.map((i) => i.category))).sort((a, b) =>
    a.localeCompare(b)
  );

  const catalog: GithubIconsCatalog = {
    repo: BIOICONS_REPO,
    branch: usedBranch,
    fetchedAt: Date.now(),
    items,
    categories,
  };

  try {
    const compact: CompactBioiconsCache = {
      branch: usedBranch,
      fetchedAt: catalog.fetchedAt,
      paths,
    };
    localStorage.setItem(BIOICONS_CACHE_KEY, JSON.stringify(compact));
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
