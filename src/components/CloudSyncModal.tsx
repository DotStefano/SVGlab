import React, { useCallback, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  FolderOpen,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import {
  clearLocalSupabaseConfig,
  CloudProjectRecord,
  deleteCloudProject,
  getSupabaseClient,
  getSupabaseConfig,
  getUserDisplayName,
  listCloudProjects,
  pullCloudLibrary,
  pushCloudLibrary,
  saveCloudProject,
  saveLocalSupabaseConfig,
} from '../lib/supabase';
import { PathwayProject } from '../types/pathway';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  slides: PathwayProject[];
  activeCloudProjectId: string | null;
  activeCloudProjectTitle: string;
  onLoadedCloudProject: (record: CloudProjectRecord) => void;
  onSavedCloudProject: (record: CloudProjectRecord) => void;
  onUserChanged: (user: User | null) => void;
  onLibraryPulled?: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  user,
  slides,
  activeCloudProjectId,
  activeCloudProjectTitle,
  onLoadedCloudProject,
  onSavedCloudProject,
  onUserChanged,
  onLibraryPulled,
}) => {
  const [configVersion, setConfigVersion] = useState(0);
  const config = getSupabaseConfig();
  const client = getSupabaseClient();

  // Setup inputs (when env vars aren't baked in yet)
  const [urlInput, setUrlInput] = useState(config?.url || '');
  const [keyInput, setKeyInput] = useState(config?.anonKey || '');
  const [showConfigForm, setShowConfigForm] = useState(!config);

  // Auth form
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [usernameInput, setUsernameInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Editable username when signed in
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [editUsernameVal, setEditUsernameVal] = useState('');

  // Projects & status
  const [projects, setProjects] = useState<CloudProjectRecord[]>([]);
  const [saveTitle, setSaveTitle] = useState(
    activeCloudProjectTitle || slides[0]?.name || 'Proyecto SVGlab'
  );
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSaveTitle(activeCloudProjectTitle || slides[0]?.name || 'Proyecto SVGlab');
  }, [activeCloudProjectTitle, slides, isOpen]);

  const refreshProjects = useCallback(async () => {
    const c = getSupabaseClient();
    if (!c || !user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const list = await listCloudProjects(c);
      setProjects(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar tus proyectos (¿ejecutaste supabase_schema.sql?).'
      );
    } finally {
      setBusy(false);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen && user && client) {
      refreshProjects();
    }
  }, [isOpen, user, client, configVersion, refreshProjects]);

  if (!isOpen) return null;

  const handleSaveConfig = () => {
    if (!urlInput.trim().startsWith('https://') || keyInput.trim().length < 20) {
      setErrorMsg('Introduce una Project URL (https://...) y una Anon Public Key válida.');
      return;
    }
    setErrorMsg(null);
    saveLocalSupabaseConfig(urlInput, keyInput);
    setShowConfigForm(false);
    setConfigVersion((v) => v + 1);
    setStatusMsg('Conexión a Supabase guardada en este navegador.');
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = getSupabaseClient();
    if (!c) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (authMode === 'login') {
        const { data, error } = await c.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        onUserChanged(data.user);
        setStatusMsg('Sesión iniciada correctamente.');
      } else {
        const cleanUser = usernameInput.trim();
        const { data, error } = await c.auth.signUp({
          email: email.trim(),
          password,
          options: cleanUser ? { data: { username: cleanUser } } : undefined,
        });
        if (error) throw error;
        if (data.session?.user) {
          onUserChanged(data.session.user);
          setStatusMsg('¡Cuenta creada e iniciada!');
        } else {
          setStatusMsg(
            'Cuenta creada. Revisa tu correo para confirmar tu cuenta y luego inicia sesión.'
          );
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error de autenticación.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    const c = getSupabaseClient();
    if (!c) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      const { error } = await c.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (error) throw error;
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar con Google (actívalo en Supabase → Authentication → Providers).'
      );
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const c = getSupabaseClient();
    if (!c) return;
    await c.auth.signOut();
    onUserChanged(null);
    setProjects([]);
    setStatusMsg('Sesión cerrada.');
  };

  const handleUpdateUsername = async () => {
    const c = getSupabaseClient();
    const nextName = editUsernameVal.trim();
    if (!c || !user || !nextName) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const { data, error } = await c.auth.updateUser({
        data: { username: nextName },
      });
      if (error) throw error;
      if (data.user) onUserChanged(data.user);
      setIsEditingUsername(false);
      setStatusMsg(`Nombre de usuario actualizado a "${nextName}".`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el nombre de usuario.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCurrent = async (asNew = false) => {
    const c = getSupabaseClient();
    if (!c || !user) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const saved = await saveCloudProject(c, {
        id: asNew ? null : activeCloudProjectId,
        userId: user.id,
        title: saveTitle.trim() || 'Proyecto SVGlab',
        slides,
      });
      onSavedCloudProject(saved);
      setStatusMsg(
        asNew
          ? `Guardado como nuevo proyecto "${saved.title}".`
          : `Proyecto "${saved.title}" actualizado en la nube.`
      );
      await refreshProjects();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo guardar en la nube.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProject = async (rec: CloudProjectRecord) => {
    const c = getSupabaseClient();
    if (!c) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteCloudProject(c, rec.id);
      setProjects((prev) => prev.filter((p) => p.id !== rec.id));
      setStatusMsg(`Proyecto "${rec.title}" eliminado.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo eliminar el proyecto.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePushLibrary = async () => {
    const c = getSupabaseClient();
    if (!c || !user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await pushCloudLibrary(c, user.id);
      setStatusMsg('Biblioteca personal (formas, categorías y paletas) subida a la nube.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error subiendo tu biblioteca.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePullLibrary = async () => {
    const c = getSupabaseClient();
    if (!c || !user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const lib = await pullCloudLibrary(c, user.id);
      if (!lib) {
        setStatusMsg('Aún no tienes una biblioteca subida en la nube.');
      } else {
        onLibraryPulled?.();
        setStatusMsg(
          `Biblioteca sincronizada (${lib.custom_shapes.length} formas, ${lib.custom_categories.length} categorías, ${lib.custom_palettes.length} colores).`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Error descargando tu biblioteca.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card cloud-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-wrap">
            <UserCircle2 size={19} className="accent-icon" />
            <div>
              <h3>Mi Cuenta · SVGlab</h3>
              <p className="modal-subtitle">
                Guarda tus proyectos, slides, formas y paletas en tu cuenta para acceder desde cualquier PC
              </p>
            </div>
          </div>
          <div className="inspector-header-actions">
            {config?.source !== 'env' && (
              <button
                className="icon-btn"
                onClick={() => setShowConfigForm((v) => !v)}
                title="Configurar URL y Anon Key de Supabase"
              >
                <Settings size={15} />
              </button>
            )}
            <button className="icon-btn" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        {errorMsg && <div className="video-error-box">{errorMsg}</div>}
        {statusMsg && (
          <div className="cloud-status-ok">
            <CheckCircle2 size={14} />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* 1. SETUP FORM (if no env vars / user wants to enter project URL & anon key) */}
        {showConfigForm || !client ? (
          <div className="cloud-setup-box">
            <div className="cloud-section-title">Conectar tu proyecto de Supabase</div>
            <p className="cloud-help-text">
              Crea un proyecto gratis en <b>supabase.com</b>, ejecuta el archivo{' '}
              <code>supabase_schema.sql</code> en el <b>SQL Editor</b>, y pega aquí tu{' '}
              <b>Project URL</b> y <b>anon public key</b> (o añádelas como Secrets en GitHub Actions para que funcione automático en todos tus PCs).
            </p>
            <div className="field-group">
              <label>Supabase Project URL</label>
              <input
                type="url"
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label>Supabase Anon Public Key</label>
              <input
                type="password"
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              {config?.source === 'local' && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    clearLocalSupabaseConfig();
                    setUrlInput('');
                    setKeyInput('');
                    setConfigVersion((v) => v + 1);
                  }}
                >
                  Desconectar
                </button>
              )}
              <button className="btn-primary" onClick={handleSaveConfig}>
                Guardar conexión
              </button>
            </div>
          </div>
        ) : !user ? (
          /* 2. LOGIN / SIGNUP VIEW */
          <div className="cloud-auth-box">
            <div className="segmented-control full-seg">
              <button
                className={authMode === 'login' ? 'active' : ''}
                onClick={() => setAuthMode('login')}
              >
                Iniciar sesión
              </button>
              <button
                className={authMode === 'signup' ? 'active' : ''}
                onClick={() => setAuthMode('signup')}
              >
                Crear cuenta
              </button>
            </div>

            <form className="cloud-auth-form" onSubmit={handleEmailAuth}>
              {authMode === 'signup' && (
                <div className="field-group">
                  <label>Nombre de usuario</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={32}
                    placeholder="Ej. Stefano / Dr. Simonetti"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                  />
                </div>
              )}
              <div className="field-group">
                <label>Correo electrónico</label>
                <input
                  type="email"
                  required
                  placeholder="tu@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label>Contraseña (mín. 6 caracteres)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button className="btn-primary full-btn" type="submit" disabled={busy}>
                {busy && <Loader2 size={14} className="spin-icon" />}
                {authMode === 'login' ? 'Entrar a mi nube' : 'Registrar cuenta'}
              </button>
            </form>

            <div className="cloud-or-sep">
              <span>o</span>
            </div>

            <button
              className="btn-secondary full-btn"
              disabled={busy}
              onClick={handleGoogleLogin}
            >
              Continuar con Google
            </button>
          </div>
        ) : (
          /* 3. SIGNED-IN CLOUD DASHBOARD */
          <div className="cloud-dashboard">
            <div className="cloud-user-bar">
              <div className="cloud-user-profile">
                <div className="cloud-avatar">
                  {getUserDisplayName(user).slice(0, 1).toUpperCase()}
                </div>
                <div className="cloud-user-details">
                  {isEditingUsername ? (
                    <div className="username-edit-inline">
                      <input
                        type="text"
                        autoFocus
                        maxLength={32}
                        value={editUsernameVal}
                        onChange={(e) => setEditUsernameVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleUpdateUsername();
                          if (e.key === 'Escape') setIsEditingUsername(false);
                        }}
                      />
                      <button
                        className="icon-btn"
                        disabled={busy}
                        onClick={handleUpdateUsername}
                        title="Guardar nombre"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        className="icon-btn"
                        onClick={() => setIsEditingUsername(false)}
                        title="Cancelar"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <div className="username-display-row">
                      <strong>{getUserDisplayName(user)}</strong>
                      <button
                        className="icon-btn mini-edit-user"
                        onClick={() => {
                          setEditUsernameVal(getUserDisplayName(user));
                          setIsEditingUsername(true);
                        }}
                        title="Cambiar nombre de usuario"
                      >
                        <Pencil size={11} />
                      </button>
                    </div>
                  )}
                  <span className="cloud-user-email">{user.email}</span>
                </div>
              </div>
              <button className="chip-btn" onClick={handleSignOut}>
                <LogOut size={12} />
                <span>Salir</span>
              </button>
            </div>

            {/* Save Current Project Card */}
            <div className="cloud-save-card">
              <div className="field-group" style={{ flex: 1 }}>
                <label>Nombre del proyecto actual ({slides.length} slide{slides.length === 1 ? '' : 's'})</label>
                <input
                  type="text"
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  placeholder="Mi ruta metabólica..."
                />
              </div>
              <div className="cloud-save-btns">
                <button
                  className="btn-primary"
                  disabled={busy}
                  onClick={() => handleSaveCurrent(false)}
                >
                  {busy ? (
                    <Loader2 size={14} className="spin-icon" />
                  ) : (
                    <Save size={14} />
                  )}
                  {activeCloudProjectId ? 'Guardar cambios' : 'Guardar en nube'}
                </button>
                {activeCloudProjectId && (
                  <button
                    className="btn-secondary"
                    disabled={busy}
                    onClick={() => handleSaveCurrent(true)}
                    title="Guardar una copia independiente"
                  >
                    <Plus size={14} />
                    Como nuevo
                  </button>
                )}
              </div>
            </div>

            {/* Personal Library Sync Strip */}
            <div className="cloud-library-strip">
              <div className="cloud-lib-text">
                <strong>Biblioteca personal</strong>
                <span>Formas importadas, categorías nuevas y paletas custom</span>
              </div>
              <div className="cloud-lib-btns">
                <button
                  className="chip-btn"
                  disabled={busy}
                  onClick={handlePushLibrary}
                  title="Subir tus formas, categorías y paletas a Supabase"
                >
                  <CloudUpload size={13} />
                  <span>Subir</span>
                </button>
                <button
                  className="chip-btn"
                  disabled={busy}
                  onClick={handlePullLibrary}
                  title="Descargar tu biblioteca guardada a este PC"
                >
                  <CloudDownload size={13} />
                  <span>Descargar</span>
                </button>
              </div>
            </div>

            {/* Saved Cloud Projects List */}
            <div className="cloud-projects-section">
              <div className="cloud-projects-head">
                <span>Mis proyectos en la nube ({projects.length})</span>
                <button
                  className="link-mini-btn"
                  disabled={busy}
                  onClick={refreshProjects}
                >
                  <RefreshCw size={11} /> Actualizar
                </button>
              </div>

              <div className="cloud-projects-list">
                {projects.length === 0 ? (
                  <div className="cloud-empty-list">
                    Aún no has guardado proyectos en tu nube. Pulsa{' '}
                    <b>Guardar en nube</b> arriba para subir el proyecto actual.
                  </div>
                ) : (
                  projects.map((rec) => {
                    const isCurrent = rec.id === activeCloudProjectId;
                    const updated = new Date(rec.updated_at).toLocaleString([], {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    });
                    return (
                      <div
                        key={rec.id}
                        className={`cloud-proj-row ${isCurrent ? 'active' : ''}`}
                      >
                        <div className="cloud-proj-meta">
                          <strong>
                            {rec.title}
                            {isCurrent && (
                              <span className="pill-mini pill-blue" style={{ marginLeft: 6 }}>
                                Abierto
                              </span>
                            )}
                          </strong>
                          <span>
                            {rec.slide_count} slide{rec.slide_count === 1 ? '' : 's'} ·{' '}
                            Actualizado {updated}
                          </span>
                        </div>
                        <div className="cloud-proj-actions">
                          <button
                            className="chip-btn primary-chip"
                            disabled={busy}
                            onClick={() => {
                              onLoadedCloudProject(rec);
                              onClose();
                            }}
                          >
                            <FolderOpen size={12} />
                            <span>Abrir</span>
                          </button>
                          <button
                            className="icon-btn danger"
                            disabled={busy}
                            title="Eliminar proyecto de la nube"
                            onClick={() => handleDeleteProject(rec)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* Transparent Supabase Cloud Disclaimer */}
        <div className="cloud-disclaimer-box">
          <AlertTriangle size={14} className="disclaimer-icon" />
          <p>
            <b>Aviso sobre el servicio en la nube (Supabase):</b> el almacenamiento
            de cuentas y proyectos opera sobre el plan gratuito de Supabase, sujeto
            a sus condiciones de servicio, límites de espacio y posibles pausas
            temporales tras periodos prolongados de inactividad. Aunque cada cuenta
            accede solo a sus propios archivos, para respaldos definitivos o datos
            confidenciales de investigación inédita te recomendamos descargar también
            una copia local en <code>.json</code>.
          </p>
        </div>
      </div>
    </div>
  );
};
