import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Cloud,
  CloudOff,
  CloudUpload,
  CloudDownload,
  LogIn,
  UserPlus,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { SUPABASE_SETUP_SQL } from '../data/supabaseSchema';
import { CloudSyncStatus, RemoteBackupOffer } from '../hooks/useSupabaseSync';
import { Tooltip } from './Tooltip';

interface SupabaseSyncCardProps {
  accentHex: string;
  isOnline: boolean;
  isConfigured: boolean;
  user: User | null;
  authLoading: boolean;
  authSubmitting: boolean;
  authError: string | null;
  authInfo: string | null;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  hasPendingSync: boolean;
  needsSchemaSetup: boolean;
  remoteBackupOffer: RemoteBackupOffer | null;
  onSignIn: (email: string, password: string) => Promise<boolean>;
  onSignUp: (email: string, password: string) => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onPushToCloud: () => Promise<boolean>;
  onPullFromCloud: () => Promise<boolean>;
  onAcceptRemoteBackup: () => void;
  onDismissRemoteBackupAndPush: () => Promise<void>;
  onRetrySchema: () => Promise<void>;
  onClearAuthFeedback: () => void;
}

function formatSyncDate(iso: string | null): string {
  if (!iso) return 'Nunca';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const SupabaseSyncCard: React.FC<SupabaseSyncCardProps> = ({
  accentHex,
  isOnline,
  isConfigured,
  user,
  authLoading,
  authSubmitting,
  authError,
  authInfo,
  syncStatus,
  syncError,
  lastSyncedAt,
  hasPendingSync,
  needsSchemaSetup,
  remoteBackupOffer,
  onSignIn,
  onSignUp,
  onSignOut,
  onPushToCloud,
  onPullFromCloud,
  onAcceptRemoteBackup,
  onDismissRemoteBackupAndPush,
  onRetrySchema,
  onClearAuthFeedback,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [copiedSql, setCopiedSql] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'login') {
      await onSignIn(email, password);
    } else {
      await onSignUp(email, password);
    }
  };

  const handleCopySql = async () => {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = SUPABASE_SETUP_SQL;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) {
          setCopiedSql(true);
          window.setTimeout(() => setCopiedSql(false), 2500);
        } else {
          setCopyError(true);
        }
      } catch {
        setCopyError(true);
      }
    }
  };

  return (
    <section
      data-tour="settings-cloud"
      className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-base font-semibold text-white">
          {isOnline ? (
            <Cloud className="w-5 h-5" style={{ color: accentHex }} />
          ) : (
            <CloudOff className="w-5 h-5 text-amber-400" />
          )}
          <h2>Sincronización en la nube (Supabase)</h2>
        </div>

        <span className="text-xs font-medium text-slate-400">
          {!isConfigured
            ? 'Nube no configurada'
            : !isOnline
              ? hasPendingSync
                ? 'Offline · Cambios en cola'
                : 'Offline · Guardado local activo'
              : user
                ? syncStatus === 'syncing'
                  ? 'Sincronizando...'
                  : syncStatus === 'synced'
                    ? 'Sincronizado'
                    : 'Conectado a la nube'
                : 'Opcional · Solo local'}
        </span>
      </div>

      <p className="text-sm text-slate-300 leading-relaxed">
        Conecta tu cuenta para respaldar y sincronizar estructuras, jugadores, historial y ligas entre tu teléfono, tablet y PC. Si no hay internet, todo sigue funcionando offline y se sincroniza al recuperar la conexión.
      </p>

      {!isConfigured ? (
        <div className="rounded-xl bg-[#181C26] border border-white/[0.08] p-4 text-xs sm:text-sm text-slate-300">
          La configuración de entorno de Supabase no está activa en esta compilación. La aplicación sigue funcionando al 100 % de forma local y con respaldos JSON.
        </div>
      ) : authLoading ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-[#181C26] border border-white/[0.06] p-4 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: accentHex }} />
          <span>Comprobando sesión en la nube...</span>
        </div>
      ) : !user ? (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-[#181C26] border border-white/[0.06] p-4 sm:p-5">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0A0C10] border border-white/[0.08] w-fit">
            <Tooltip
              title="Iniciar sesión"
              content="Entra con tu correo y contraseña para recuperar tu club de póker desde la nube."
            >
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  onClearAuthFeedback();
                }}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  authMode === 'login'
                    ? 'text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
                style={authMode === 'login' ? { backgroundColor: accentHex } : undefined}
              >
                Iniciar sesión
              </button>
            </Tooltip>
            <Tooltip
              title="Crear cuenta"
              content="Registra una cuenta nueva para guardar tus torneos y ligas en Supabase."
            >
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  onClearAuthFeedback();
                }}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  authMode === 'register'
                    ? 'text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
                style={authMode === 'register' ? { backgroundColor: accentHex } : undefined}
              >
                Crear cuenta
              </button>
            </Tooltip>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="supabase-email" className="block text-xs font-medium text-slate-300">
                Correo electrónico
              </label>
              <input
                id="supabase-email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (authError || authInfo) onClearAuthFeedback();
                }}
                placeholder="director@tuclub.com"
                className="w-full min-h-[42px] rounded-xl bg-[#0A0C10] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/40"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="supabase-password" className="block text-xs font-medium text-slate-300">
                Contraseña (mín. 6 caracteres)
              </label>
              <input
                id="supabase-password"
                type="password"
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (authError || authInfo) onClearAuthFeedback();
                }}
                placeholder="••••••"
                className="w-full min-h-[42px] rounded-xl bg-[#0A0C10] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/40"
              />
            </div>
          </div>

          {authError && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-950/50 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {authInfo && (
            <div className="flex items-start gap-2 rounded-xl bg-emerald-950/50 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{authInfo}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-400">
              {!isOnline
                ? 'Conéctate a internet para iniciar sesión o crear una cuenta.'
                : 'Tus datos locales actuales se conservarán al entrar.'}
            </span>

            <Tooltip
              title={authMode === 'login' ? 'Entrar en la nube' : 'Registrar cuenta'}
              content={
                authMode === 'login'
                  ? 'Inicia sesión para habilitar el respaldo automático en Supabase.'
                  : 'Crea tu usuario privado con seguridad Row Level Security.'
              }
            >
              <button
                type="submit"
                disabled={authSubmitting || !isOnline}
                className="min-h-[42px] flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-opacity disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: accentHex }}
              >
                {authSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : authMode === 'login' ? (
                  <LogIn className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  {authSubmitting
                    ? 'Procesando...'
                    : authMode === 'login'
                      ? 'Conectar cuenta'
                      : 'Crear cuenta'}
                </span>
              </button>
            </Tooltip>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Authenticated Session Header */}
          <div className="rounded-xl bg-[#181C26] border border-white/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-slate-400">Cuenta conectada</div>
              <div className="text-sm font-semibold text-white truncate">{user.email}</div>
              <div className="text-xs text-slate-400 mt-1">
                Última sincronización:{' '}
                <span className="text-slate-200 font-medium">{formatSyncDate(lastSyncedAt)}</span>
                {hasPendingSync && (
                  <span className="ml-2 text-amber-300">· Cambios pendientes</span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Tooltip
                title="Subir ahora a la nube"
                content="Guarda inmediatamente en Supabase tus estructuras, jugadores, historial y ligas actuales."
              >
                <button
                  type="button"
                  disabled={!isOnline || syncStatus === 'syncing'}
                  onClick={() => void onPushToCloud()}
                  className="min-h-[40px] flex items-center gap-2 rounded-xl px-3.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: accentHex }}
                >
                  {syncStatus === 'syncing' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  <span>Subir ahora</span>
                </button>
              </Tooltip>

              <Tooltip
                title="Descargar de la nube"
                content="Restaura en este dispositivo la última copia guardada en tu cuenta de Supabase."
              >
                <button
                  type="button"
                  disabled={!isOnline || syncStatus === 'syncing'}
                  onClick={() => void onPullFromCloud()}
                  className="min-h-[40px] flex items-center gap-2 rounded-xl bg-[#0A0C10] hover:bg-white/[0.06] border border-white/[0.1] px-3.5 text-xs font-medium text-slate-200 disabled:opacity-50 cursor-pointer"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
                  <span>Descargar</span>
                </button>
              </Tooltip>

              <Tooltip
                title="Cerrar sesión"
                content="Desconecta tu cuenta de este dispositivo manteniendo intactos todos los datos locales offline."
              >
                <button
                  type="button"
                  disabled={authSubmitting}
                  onClick={() => void onSignOut()}
                  className="min-h-[40px] flex items-center gap-1.5 rounded-xl bg-[#0A0C10] hover:bg-white/[0.06] border border-white/[0.1] px-3 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </Tooltip>
            </div>
          </div>

          {/* Remote Backup Conflict / New Device Offer */}
          {remoteBackupOffer && (
            <div className="rounded-xl bg-amber-950/35 border border-amber-500/40 p-4 space-y-3">
              <div className="text-sm font-semibold text-amber-200">
                Se encontró una copia en la nube ({formatSyncDate(remoteBackupOffer.updatedAt)})
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Torneo guardado: <strong className="text-white">{remoteBackupOffer.workspaceName}</strong>. ¿Deseas cargar los datos de la nube en este dispositivo o conservar los locales y subirlos?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Tooltip
                  title="Cargar copia de la nube"
                  content="Reemplaza los datos locales de este dispositivo por la copia guardada en Supabase."
                >
                  <button
                    type="button"
                    onClick={onAcceptRemoteBackup}
                    className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: accentHex }}
                  >
                    Cargar copia de la nube
                  </button>
                </Tooltip>
                <Tooltip
                  title="Conservar datos locales"
                  content="Mantiene lo que tienes ahora en este dispositivo y lo sube a Supabase."
                >
                  <button
                    type="button"
                    onClick={() => void onDismissRemoteBackupAndPush()}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#181C26] border border-white/[0.1] text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
                  >
                    Conservar locales y subir
                  </button>
                </Tooltip>
              </div>
            </div>
          )}

          {/* Sync Status / Error Banner */}
          {syncError && !needsSchemaSetup && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-950/50 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{syncError}</span>
            </div>
          )}

          {syncStatus === 'synced' && !syncError && !remoteBackupOffer && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Tus estructuras, jugadores, historial y ligas están sincronizados en Supabase.</span>
            </div>
          )}

          {/* One-Click SQL Setup Helper if poker_workspaces table doesn't exist yet */}
          {needsSchemaSetup && (
            <div className="rounded-xl bg-[#181C26] border border-amber-500/40 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-amber-200">
                    Falta crear la tabla en tu base de datos Supabase
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Tu cuenta ya está conectada, pero tu proyecto Supabase aún no tiene la tabla{' '}
                    <code className="text-amber-200">poker_workspaces</code>. Copia este SQL seguro (incluye políticas RLS), ejecútalo una sola vez en{' '}
                    <strong className="text-white">SQL Editor</strong> de Supabase y pulsa Reintentar:
                  </p>
                </div>
              </div>

              <pre className="max-h-40 overflow-auto rounded-lg bg-[#0A0C10] border border-white/[0.08] p-3 text-[11px] text-slate-300 font-mono leading-relaxed">
                {SUPABASE_SETUP_SQL}
              </pre>

              <div className="flex flex-wrap items-center gap-2">
                <Tooltip
                  title="Copiar SQL de configuración"
                  content="Copia el script SQL completo para pegarlo en el SQL Editor de Supabase."
                >
                  <button
                    type="button"
                    onClick={() => void handleCopySql()}
                    className="min-h-[38px] flex items-center gap-1.5 rounded-xl bg-[#0A0C10] hover:bg-white/[0.06] border border-white/[0.12] px-3.5 text-xs font-medium text-white cursor-pointer"
                  >
                    {copiedSql ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>SQL copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar SQL</span>
                      </>
                    )}
                  </button>
                </Tooltip>

                <Tooltip
                  title="Reintentar sincronización"
                  content="Comprueba que la tabla ya existe y sube tus datos a Supabase."
                >
                  <button
                    type="button"
                    disabled={syncStatus === 'syncing' || !isOnline}
                    onClick={() => void onRetrySchema()}
                    className="min-h-[38px] flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: accentHex }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reintentar sincronización</span>
                  </button>
                </Tooltip>
              </div>
              {copyError && (
                <p className="text-xs text-amber-300">
                  No se pudo copiar automáticamente; selecciona el bloque SQL y cópialo manualmente.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
