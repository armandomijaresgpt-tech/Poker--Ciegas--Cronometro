import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { PersistedPokerState } from '../types/poker';
import { sanitizePersistedState } from '../utils/stateSanitizer';

const CLOUD_META_KEY = 'mesapoker_cloud_meta_v1';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface CloudMeta {
  lastSyncedAt: string | null;
  hasPendingSync: boolean;
  lastSyncedUserId: string | null;
}

function readCloudMeta(): CloudMeta {
  if (typeof window === 'undefined') {
    return { lastSyncedAt: null, hasPendingSync: false, lastSyncedUserId: null };
  }
  try {
    const raw = window.localStorage.getItem(CLOUD_META_KEY);
    if (!raw) return { lastSyncedAt: null, hasPendingSync: false, lastSyncedUserId: null };
    const parsed = JSON.parse(raw) as Partial<CloudMeta>;
    return {
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      hasPendingSync: Boolean(parsed.hasPendingSync),
      lastSyncedUserId:
        typeof parsed.lastSyncedUserId === 'string' ? parsed.lastSyncedUserId : null,
    };
  } catch {
    return { lastSyncedAt: null, hasPendingSync: false, lastSyncedUserId: null };
  }
}

function writeCloudMeta(meta: CloudMeta) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLOUD_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('poker_workspaces')
  );
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Debes confirmar tu correo electrónico antes de iniciar sesión.';
  }
  if (lower.includes('user already registered')) {
    return 'Este correo ya está registrado. Prueba a iniciar sesión.';
  }
  if (lower.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (lower.includes('unable to validate email')) {
    return 'El formato del correo electrónico no es válido.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'No hay conexión con el servidor en este momento. Puedes seguir usando la app offline.';
  }
  if (lower.includes('rate limit')) {
    return 'Demasiados intentos seguidos. Espera unos segundos e inténtalo de nuevo.';
  }
  return 'No se pudo completar la autenticación. Verifica tus datos e inténtalo de nuevo.';
}

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'offline_queued';

export interface RemoteBackupOffer {
  updatedAt: string;
  workspaceName: string;
  state: PersistedPokerState;
}

interface UseSupabaseSyncOptions {
  isOnline: boolean;
  clubRevision: number;
  getPersistedSnapshot: () => PersistedPokerState;
  applyPersistedState: (
    remote: Partial<PersistedPokerState>,
    bannerMessage?: string,
    fromRemote?: boolean
  ) => boolean;
}

export function useSupabaseSync({
  isOnline,
  clubRevision,
  getPersistedSnapshot,
  applyPersistedState,
}: UseSupabaseSyncOptions) {
  const initialMeta = useRef<CloudMeta>(readCloudMeta());
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() =>
    initialMeta.current.hasPendingSync ? 'offline_queued' : 'idle'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    initialMeta.current.lastSyncedAt
  );
  const [hasPendingSync, setHasPendingSync] = useState<boolean>(
    initialMeta.current.hasPendingSync
  );
  const [needsSchemaSetup, setNeedsSchemaSetup] = useState<boolean>(false);
  const [remoteBackupOffer, setRemoteBackupOffer] = useState<RemoteBackupOffer | null>(null);

  const isFirstRevisionRef = useRef<boolean>(true);
  const checkedRemoteForUserRef = useRef<string | null>(null);

  const persistMeta = useCallback((patch: Partial<CloudMeta>) => {
    const next: CloudMeta = {
      lastSyncedAt:
        patch.lastSyncedAt !== undefined
          ? patch.lastSyncedAt
          : initialMeta.current.lastSyncedAt,
      hasPendingSync:
        patch.hasPendingSync !== undefined
          ? patch.hasPendingSync
          : initialMeta.current.hasPendingSync,
      lastSyncedUserId:
        patch.lastSyncedUserId !== undefined
          ? patch.lastSyncedUserId
          : initialMeta.current.lastSyncedUserId,
    };
    initialMeta.current = next;
    writeCloudMeta(next);
  }, []);

  const clearAuthFeedback = useCallback(() => {
    setAuthError(null);
    setAuthInfo(null);
  }, []);

  // Check remote workspace upon authentication (uses ref for online check so listener doesn't re-subscribe)
  const checkRemoteWorkspace = useCallback(async (activeUser: User, offerIfPresent: boolean) => {
    if (!supabase || !isOnlineRef.current) return;
    try {
      const { data, error } = await supabase
        .from('poker_workspaces')
        .select('workspace_name, state_json, client_updated_at, updated_at')
        .eq('user_id', activeUser.id)
        .maybeSingle();

      if (error) {
        if (isMissingTableError(error)) {
          setNeedsSchemaSetup(true);
          setSyncStatus('error');
          setSyncError(
            'Falta crear la tabla «poker_workspaces» en tu proyecto de Supabase.'
          );
          return;
        }
        setSyncStatus('error');
        setSyncError('No se pudo consultar tu copia en la nube.');
        return;
      }

      setNeedsSchemaSetup(false);
      setSyncError(null);

      if (data && data.state_json && offerIfPresent) {
        const cleanRemote = sanitizePersistedState(data.state_json);
        if (!cleanRemote) return;

        const remoteTs = data.client_updated_at || data.updated_at;
        const localTsMs = initialMeta.current.lastSyncedAt
          ? new Date(initialMeta.current.lastSyncedAt).getTime()
          : 0;
        const remoteTsMs = remoteTs ? new Date(remoteTs).getTime() : 0;

        const isNewDeviceOrNewer =
          initialMeta.current.lastSyncedUserId !== activeUser.id ||
          !initialMeta.current.lastSyncedAt ||
          remoteTsMs > localTsMs + 2000;

        if (isNewDeviceOrNewer) {
          setRemoteBackupOffer({
            updatedAt: remoteTs,
            workspaceName: data.workspace_name || 'Mi Club de Póker',
            state: cleanRemote,
          });
        } else {
          setSyncStatus('synced');
        }
      }
    } catch {
      setSyncStatus('error');
      setSyncError('Error de red al comprobar la nube.');
    }
  }, []);

  // Initialize Supabase Auth session listener once
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const sessionUser = data.session?.user ?? null;
        setUser(sessionUser);
        setAuthLoading(false);
        if (sessionUser && checkedRemoteForUserRef.current !== sessionUser.id) {
          checkedRemoteForUserRef.current = sessionUser.id;
          void checkRemoteWorkspace(sessionUser, true);
        }
      })
      .catch(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser && checkedRemoteForUserRef.current !== nextUser.id) {
        checkedRemoteForUserRef.current = nextUser.id;
        void checkRemoteWorkspace(nextUser, true);
      } else if (!nextUser) {
        checkedRemoteForUserRef.current = null;
        setRemoteBackupOffer(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [checkRemoteWorkspace]);

  // Push local state snapshot to Supabase
  const pushToCloud = useCallback(
    async (explicitUser?: User | null): Promise<boolean> => {
      const targetUser = explicitUser ?? user;
      if (!supabase || !targetUser) return false;

      if (!isOnlineRef.current) {
        setHasPendingSync(true);
        setSyncStatus('offline_queued');
        persistMeta({ hasPendingSync: true });
        return false;
      }

      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const snapshot = getPersistedSnapshot();
        const nowIso = new Date().toISOString();
        const safeWorkspaceName = (snapshot.tournamentTitle || 'MesaPoker').trim().slice(0, 120) || 'MesaPoker';

        const { error } = await supabase.from('poker_workspaces').upsert(
          {
            user_id: targetUser.id,
            workspace_name: safeWorkspaceName,
            state_json: snapshot,
            client_updated_at: nowIso,
          },
          { onConflict: 'user_id' }
        );

        if (error) {
          if (isMissingTableError(error)) {
            setNeedsSchemaSetup(true);
            setSyncStatus('error');
            setSyncError(
              'Falta crear la tabla «poker_workspaces» en Supabase para guardar en la nube.'
            );
            return false;
          }
          setSyncStatus('error');
          setSyncError('No se pudo subir el respaldo a la nube.');
          return false;
        }

        setRemoteBackupOffer(null);
        setNeedsSchemaSetup(false);
        setHasPendingSync(false);
        setLastSyncedAt(nowIso);
        setSyncStatus('synced');
        setSyncError(null);
        persistMeta({
          lastSyncedAt: nowIso,
          hasPendingSync: false,
          lastSyncedUserId: targetUser.id,
        });
        return true;
      } catch {
        setHasPendingSync(true);
        setSyncStatus('offline_queued');
        setSyncError('Sin conexión con Supabase. Los cambios se subirán al volver a conectarte.');
        persistMeta({ hasPendingSync: true });
        return false;
      }
    },
    [user, getPersistedSnapshot, persistMeta]
  );

  // Pull latest snapshot from Supabase and apply locally
  const pullFromCloud = useCallback(async (): Promise<boolean> => {
    if (!supabase || !user) return false;
    if (!isOnlineRef.current) {
      setSyncError('Necesitas conexión a internet para descargar desde la nube.');
      return false;
    }

    setSyncStatus('syncing');
    setSyncError(null);

    try {
      const { data, error } = await supabase
        .from('poker_workspaces')
        .select('workspace_name, state_json, client_updated_at, updated_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        if (isMissingTableError(error)) {
          setNeedsSchemaSetup(true);
          setSyncStatus('error');
          setSyncError(
            'Falta crear la tabla «poker_workspaces» en tu proyecto de Supabase.'
          );
          return false;
        }
        setSyncStatus('error');
        setSyncError('Error al descargar los datos de Supabase.');
        return false;
      }

      if (!data || !data.state_json) {
        setSyncStatus('idle');
        setSyncError('Aún no hay ninguna copia guardada en tu cuenta.');
        return false;
      }

      const cleanRemote = sanitizePersistedState(data.state_json);
      if (!cleanRemote) {
        setSyncStatus('error');
        setSyncError('La copia en la nube no tiene una estructura válida.');
        return false;
      }

      const ok = applyPersistedState(cleanRemote, 'Datos descargados desde la nube', true);
      if (!ok) {
        setSyncStatus('error');
        setSyncError('La copia en la nube no se pudo aplicar.');
        return false;
      }

      const syncedTs = data.client_updated_at || data.updated_at || new Date().toISOString();
      setNeedsSchemaSetup(false);
      setRemoteBackupOffer(null);
      setHasPendingSync(false);
      setLastSyncedAt(syncedTs);
      setSyncStatus('synced');
      persistMeta({
        lastSyncedAt: syncedTs,
        hasPendingSync: false,
        lastSyncedUserId: user.id,
      });
      return true;
    } catch {
      setSyncStatus('error');
      setSyncError('Error de red al descargar desde la nube.');
      return false;
    }
  }, [user, applyPersistedState, persistMeta]);

  const acceptRemoteBackupOffer = useCallback(() => {
    if (!remoteBackupOffer || !user) return;
    const ok = applyPersistedState(
      remoteBackupOffer.state,
      'Club restaurado desde la nube',
      true
    );
    if (ok) {
      setLastSyncedAt(remoteBackupOffer.updatedAt);
      setHasPendingSync(false);
      setSyncStatus('synced');
      persistMeta({
        lastSyncedAt: remoteBackupOffer.updatedAt,
        hasPendingSync: false,
        lastSyncedUserId: user.id,
      });
    }
    setRemoteBackupOffer(null);
  }, [remoteBackupOffer, user, applyPersistedState, persistMeta]);

  const dismissRemoteBackupAndPushLocal = useCallback(async () => {
    setRemoteBackupOffer(null);
    await pushToCloud();
  }, [pushToCloud]);

  // Auto-sync debounced on club/settings/league mutations
  useEffect(() => {
    if (isFirstRevisionRef.current) {
      isFirstRevisionRef.current = false;
      return;
    }
    if (!user || !supabase) return;

    if (!isOnline) {
      setHasPendingSync(true);
      setSyncStatus('offline_queued');
      persistMeta({ hasPendingSync: true });
      return;
    }

    if (needsSchemaSetup || remoteBackupOffer) return;

    const timer = window.setTimeout(() => {
      void pushToCloud();
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [
    clubRevision,
    user,
    isOnline,
    needsSchemaSetup,
    remoteBackupOffer,
    pushToCloud,
    persistMeta,
  ]);

  // Flush queued changes when internet returns
  useEffect(() => {
    if (isOnline && user && hasPendingSync && !needsSchemaSetup && !remoteBackupOffer) {
      void pushToCloud();
    }
  }, [isOnline, user, hasPendingSync, needsSchemaSetup, remoteBackupOffer, pushToCloud]);

  // Auth actions
  const signIn = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!supabase) return false;
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
        setAuthError('Introduce un correo electrónico válido.');
        return false;
      }
      if (password.length < 6 || password.length > 128) {
        setAuthError('La contraseña debe tener entre 6 y 128 caracteres.');
        return false;
      }
      if (!isOnlineRef.current) {
        setAuthError('Necesitas conexión a internet para iniciar sesión en la nube.');
        return false;
      }

      setAuthSubmitting(true);
      setAuthError(null);
      setAuthInfo(null);

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setAuthError(translateAuthError(error.message));
          return false;
        }
        if (data.user) {
          checkedRemoteForUserRef.current = data.user.id;
          await checkRemoteWorkspace(data.user, true);
        }
        return true;
      } catch {
        setAuthError('Error de conexión al iniciar sesión.');
        return false;
      } finally {
        setAuthSubmitting(false);
      }
    },
    [checkRemoteWorkspace]
  );

  const signUp = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!supabase) return false;
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
        setAuthError('Introduce un correo electrónico válido.');
        return false;
      }
      if (password.length < 6 || password.length > 128) {
        setAuthError('La contraseña debe tener entre 6 y 128 caracteres.');
        return false;
      }
      if (!isOnlineRef.current) {
        setAuthError('Necesitas conexión a internet para crear una cuenta.');
        return false;
      }

      setAuthSubmitting(true);
      setAuthError(null);
      setAuthInfo(null);

      try {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });
        if (error) {
          setAuthError(translateAuthError(error.message));
          return false;
        }
        if (data.user && !data.session) {
          setAuthInfo(
            'Cuenta creada. Revisa tu bandeja de correo y confirma el enlace antes de iniciar sesión.'
          );
          return true;
        }
        if (data.user && data.session) {
          checkedRemoteForUserRef.current = data.user.id;
          await pushToCloud(data.user);
        }
        return true;
      } catch {
        setAuthError('Error de conexión al crear la cuenta.');
        return false;
      } finally {
        setAuthSubmitting(false);
      }
    },
    [pushToCloud]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setAuthSubmitting(true);
    setAuthError(null);
    setAuthInfo(null);
    try {
      await supabase.auth.signOut();
      setUser(null);
      setRemoteBackupOffer(null);
      setSyncError(null);
      setSyncStatus('idle');
    } catch {
      setAuthError('No se pudo cerrar la sesión.');
    } finally {
      setAuthSubmitting(false);
    }
  }, []);

  const retrySchemaAndSync = useCallback(async () => {
    if (!user) return;
    setNeedsSchemaSetup(false);
    setSyncError(null);
    await pushToCloud(user);
  }, [user, pushToCloud]);

  return {
    isConfigured: isSupabaseConfigured,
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
    signIn,
    signUp,
    signOut,
    clearAuthFeedback,
    pushToCloud: () => pushToCloud(),
    pullFromCloud,
    acceptRemoteBackupOffer,
    dismissRemoteBackupAndPushLocal,
    retrySchemaAndSync,
  };
}
