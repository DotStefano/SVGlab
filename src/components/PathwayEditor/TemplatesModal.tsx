import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Cpu,
  Download,
  FilePlus2,
  FolderGit2,
  LayoutTemplate,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CIRCUIT_TEMPLATE } from '../../data/circuit';
import { GLYCOLYSIS_TEMPLATE } from '../../data/glycolysis';
import { KREBS_TEMPLATE } from '../../data/krebs';
import { buildRespirationUnifiedTemplate } from '../../data/respirationSvgTemplate';
import { SIGNALING_TEMPLATE } from '../../data/signaling';
import { PathwayProject } from '../../types/pathway';
import { CommunityTemplateEntry } from '../../utils/githubIcons';

const CUSTOM_TEMPLATES_KEY = 'svglab_custom_templates_v1';

export interface CustomTemplateItem {
  id: string;
  name: string;
  category: string;
  createdAt: string;
  project: PathwayProject;
}

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: PathwayProject;
  communityTemplates: CommunityTemplateEntry[];
  onApplyTemplate: (template: PathwayProject, mode: 'replace' | 'new-slide') => void;
  onApplyBlank: (mode: 'replace' | 'new-slide') => void;
}

interface BuiltinTemplateCard {
  id: string;
  name: string;
  category: string;
  description: string;
  accent: string;
  build: () => PathwayProject;
}

const BUILTIN_CARDS: BuiltinTemplateCard[] = [
  {
    id: SIGNALING_TEMPLATE.id,
    name: 'Señalización MAPK / PI3K-AKT',
    category: 'Biología Molecular',
    description: 'Receptores RTK/GPCR, membrana lipídica, fosforilaciones y cascadas mTOR/ERK.',
    accent: '#2563eb',
    build: () => SIGNALING_TEMPLATE,
  },
  {
    id: GLYCOLYSIS_TEMPLATE.id,
    name: 'Glucólisis Completa',
    category: 'Metabolismo',
    description: 'Ruta enzimática paso a paso con cofactores ATP/NADH y regulación alostérica.',
    accent: '#15803d',
    build: () => GLYCOLYSIS_TEMPLATE,
  },
  {
    id: KREBS_TEMPLATE.id,
    name: 'Ciclo de Krebs (Ácido Cítrico)',
    category: 'Metabolismo',
    description: 'Ciclo mitocondrial con flujo de carbonos, descarboxilaciones y equivalentes reductores.',
    accent: '#b45309',
    build: () => KREBS_TEMPLATE,
  },
  {
    id: 'template-respiration-svg',
    name: 'Cadena Respiratoria (SVG)',
    category: 'Bioenergética',
    description: 'Complejos I–IV, ATP sintasa y vector SVG integrado con trazos animables.',
    accent: '#7c3aed',
    build: () => buildRespirationUnifiedTemplate(),
  },
  {
    id: CIRCUIT_TEMPLATE.id,
    name: 'Circuito Eléctrico RLC + LED',
    category: 'Electrónica',
    description: 'Batería DC, interruptor interactivo, resistencia, capacitor, inductor y LED con flujo de corriente.',
    accent: '#0e7490',
    build: () => CIRCUIT_TEMPLATE,
  },
];

function loadCustomTemplates(): CustomTemplateItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomTemplateItem[]) : [];
  } catch {
    return [];
  }
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  currentProject,
  communityTemplates,
  onApplyTemplate,
  onApplyBlank,
}) => {
  const [activeTab, setActiveTab] = useState<'builtin' | 'custom'>('builtin');
  const [insertMode, setInsertMode] = useState<'replace' | 'new-slide'>('replace');
  const [customTemplates, setCustomTemplates] = useState<CustomTemplateItem[]>(() =>
    loadCustomTemplates()
  );
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Personal');
  const [loadingCommId, setLoadingCommId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNewName(currentProject.name || 'Mi Template');
      setError(null);
    }
  }, [isOpen, currentProject.name]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(customTemplates));
    } catch {
      // Ignore quota errors
    }
  }, [customTemplates]);

  if (!isOpen) return null;

  const handleSaveCurrentAsTemplate = () => {
    const trimmed = newName.trim() || currentProject.name || 'Mi Template';
    const cloned: PathwayProject = JSON.parse(JSON.stringify(currentProject));
    cloned.id = `tpl-${Date.now()}`;
    cloned.name = trimmed;
    const item: CustomTemplateItem = {
      id: `ctpl-${Date.now()}`,
      name: trimmed,
      category: newCategory.trim() || 'Personal',
      createdAt: new Date().toISOString(),
      project: cloned,
    };
    setCustomTemplates((prev) => [item, ...prev]);
    setActiveTab('custom');
  };

  const handleImportJsonTemplate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const proj: PathwayProject | null =
          parsed && Array.isArray(parsed.slides) && parsed.slides[0]
            ? parsed.slides[0]
            : parsed && Array.isArray(parsed.nodes)
            ? parsed
            : null;
        if (!proj) {
          setError('El archivo JSON no contiene un proyecto SVGlab válido.');
          return;
        }
        const item: CustomTemplateItem = {
          id: `ctpl-${Date.now()}`,
          name: proj.name || file.name.replace(/\.json$/i, ''),
          category: 'Importado',
          createdAt: new Date().toISOString(),
          project: proj,
        };
        setCustomTemplates((prev) => [item, ...prev]);
        setActiveTab('custom');
        setError(null);
      } catch {
        setError('No se pudo leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplateJson = (item: CustomTemplateItem) => {
    const blob = new Blob([JSON.stringify(item.project, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleUseCommunityTemplate = async (entry: CommunityTemplateEntry) => {
    setLoadingCommId(entry.id);
    setError(null);
    try {
      const resp = await fetch(entry.url);
      if (!resp.ok) throw new Error('No se pudo descargar la plantilla.');
      const parsed = await resp.json();
      const proj: PathwayProject | null =
        parsed && Array.isArray(parsed.slides) && parsed.slides[0]
          ? parsed.slides[0]
          : parsed && Array.isArray(parsed.nodes)
          ? parsed
          : null;
      if (!proj) throw new Error('Formato JSON de plantilla no válido.');
      onApplyTemplate(proj, insertMode);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error cargando plantilla comunitaria.'
      );
    } finally {
      setLoadingCommId(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card templates-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <LayoutTemplate size={18} className="accent-icon" />
            <div>
              <h3>Templates · Preestablecidos y Propios</h3>
              <p className="modal-subtitle">
                Usa plantillas académicas listas para editar o guarda tus propias figuras reutilizables
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Tab Bar + Insert Mode Switcher */}
        <div className="templates-top-bar">
          <div className="segmented-control">
            <button
              type="button"
              className={activeTab === 'builtin' ? 'active' : ''}
              onClick={() => setActiveTab('builtin')}
            >
              Preestablecidos ({BUILTIN_CARDS.length + communityTemplates.length})
            </button>
            <button
              type="button"
              className={activeTab === 'custom' ? 'active' : ''}
              onClick={() => setActiveTab('custom')}
            >
              Mis Templates ({customTemplates.length})
            </button>
          </div>

          <div className="templates-mode-wrap">
            <span className="small-muted">Al abrir:</span>
            <div className="segmented-control mini-toggle-seg">
              <button
                type="button"
                className={insertMode === 'replace' ? 'active' : ''}
                onClick={() => setInsertMode('replace')}
              >
                Slide actual
              </button>
              <button
                type="button"
                className={insertMode === 'new-slide' ? 'active' : ''}
                onClick={() => setInsertMode('new-slide')}
              >
                + Nuevo slide
              </button>
            </div>
          </div>
        </div>

        {/* Quick Save Current Canvas as Own Template */}
        <div className="template-save-bar">
          <input
            type="text"
            placeholder="Nombre para guardar el lienzo actual como template..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveCurrentAsTemplate();
            }}
          />
          <input
            type="text"
            className="tpl-cat-input"
            placeholder="Categoría"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
          />
          <button
            type="button"
            className="chip-btn primary-chip"
            onClick={handleSaveCurrentAsTemplate}
          >
            <BookmarkPlus size={13} />
            <span>Guardar actual</span>
          </button>
          <label className="chip-btn" title="Importar un archivo .json como template propio">
            <Upload size={13} />
            <span>Subir .json</span>
            <input
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportJsonTemplate}
            />
          </label>
        </div>

        {error && <div className="video-error-box">{error}</div>}

        {/* Templates Grid */}
        <div className="templates-grid">
          {activeTab === 'builtin' ? (
            <>
              {/* Blank Canvas Card */}
              <button
                type="button"
                className="template-card blank-tpl-card"
                onClick={() => {
                  onApplyBlank(insertMode);
                  onClose();
                }}
              >
                <div className="tpl-card-head">
                  <span className="tpl-badge" style={{ background: '#e2e8f0', color: '#334155' }}>
                    En blanco
                  </span>
                  <FilePlus2 size={16} color="#475569" />
                </div>
                <strong>Figura nueva en blanco</strong>
                <p>Lienzo limpio listo para diseñar tu ruta, esquema o espectro desde cero.</p>
              </button>

              {BUILTIN_CARDS.map((card) => {
                const sample = card.build();
                return (
                  <button
                    key={card.id}
                    type="button"
                    className="template-card"
                    onClick={() => {
                      onApplyTemplate(sample, insertMode);
                      onClose();
                    }}
                  >
                    <div className="tpl-card-head">
                      <span
                        className="tpl-badge"
                        style={{
                          background: `${card.accent}18`,
                          color: card.accent,
                        }}
                      >
                        {card.category}
                      </span>
                      {card.id === CIRCUIT_TEMPLATE.id ? (
                        <Cpu size={15} color={card.accent} />
                      ) : (
                        <Sparkles size={15} color={card.accent} />
                      )}
                    </div>
                    <strong>{card.name}</strong>
                    <p>{card.description}</p>
                    <div className="tpl-card-meta">
                      <span>{sample.nodes.length} nodos</span>
                      <span>·</span>
                      <span>{sample.edges.length} flechas</span>
                      {(sample.svgLayers?.length ?? 0) > 0 && (
                        <>
                          <span>·</span>
                          <span>{sample.svgLayers?.length} SVG</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}

              {communityTemplates.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  className="template-card"
                  disabled={loadingCommId === ct.id}
                  onClick={() => handleUseCommunityTemplate(ct)}
                >
                  <div className="tpl-card-head">
                    <span
                      className="tpl-badge"
                      style={{ background: '#ede9fe', color: '#6d28d9' }}
                    >
                      SVGlab-icons
                    </span>
                    {loadingCommId === ct.id ? (
                      <Loader2 size={15} className="spin-icon" />
                    ) : (
                      <FolderGit2 size={15} color="#6d28d9" />
                    )}
                  </div>
                  <strong>{ct.name}</strong>
                  <p>Plantilla comunitaria sincronizada desde <code>Templates/</code>.</p>
                </button>
              ))}
            </>
          ) : customTemplates.length === 0 ? (
            <div className="gallery-empty" style={{ gridColumn: '1 / -1' }}>
              <LayoutTemplate size={24} className="muted-icon" style={{ marginBottom: 6 }} />
              <p>
                Todavía no tienes templates propios guardados.<br />
                Usa <b>Guardar actual</b> arriba para guardar el diseño actual como plantilla reutilizable, o sube un <code>.json</code>.
              </p>
            </div>
          ) : (
            customTemplates.map((item) => (
              <div key={item.id} className="template-card custom-tpl-card">
                <div className="tpl-card-head">
                  <span
                    className="tpl-badge"
                    style={{ background: '#dbeafe', color: '#1e3a8a' }}
                  >
                    {item.category}
                  </span>
                  <div className="tpl-card-actions">
                    <button
                      type="button"
                      className="icon-btn mini-icon"
                      title="Descargar .json (para respaldo o subir a SVGlab-icons/Templates)"
                      onClick={() => handleDownloadTemplateJson(item)}
                    >
                      <Download size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger mini-icon"
                      title="Eliminar template propio"
                      onClick={() =>
                        setCustomTemplates((prev) =>
                          prev.filter((t) => t.id !== item.id)
                        )
                      }
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <strong>{item.name}</strong>
                <div className="tpl-card-meta">
                  <span>{item.project.nodes.length} nodos</span>
                  <span>·</span>
                  <span>{item.project.edges.length} flechas</span>
                  {(item.project.svgLayers?.length ?? 0) > 0 && (
                    <>
                      <span>·</span>
                      <span>{item.project.svgLayers?.length} SVG</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  className="chip-btn primary-chip tpl-use-btn"
                  onClick={() => {
                    onApplyTemplate(item.project, insertMode);
                    onClose();
                  }}
                >
                  <Plus size={12} />
                  <span>
                    {insertMode === 'new-slide' ? 'Añadir como slide' : 'Usar template'}
                  </span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
