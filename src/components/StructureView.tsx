import React, { useMemo, useState } from 'react';
import {
  Plus,
  Minus,
  Coffee,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  CopyPlus,
  Clock,
  Star,
  Wand2,
  Trophy,
  Coins,
  Layers,
  BookmarkCheck,
  Copy,
  Pencil,
  Check,
  X,
  Save,
  Calendar,
  Users,
  UserPlus,
  Shuffle,
  UserX,
  RotateCcw,
} from 'lucide-react';
import {
  ActivePlayerEntry,
  AnteMode,
  BlindLevel,
  ChipDefinition,
  PlayerProfile,
  SavedTournament,
  StructurePreset,
  TableStats,
  ThemeColorId,
  TournamentMoneyConfig,
} from '../types/poker';
import {
  calculateChipDistribution,
  QuickSetupInput,
  THEME_PALETTES,
} from '../data/presets';
import { formatChipValue } from '../hooks/usePokerClock';
import { ChipBadge } from './ChipBadge';
import { QuickSetupModal } from './QuickSetupModal';
import { NumericInput } from './NumericInput';
import { Tooltip } from './Tooltip';

interface StructureViewProps {
  tournamentTitle: string;
  presets: StructurePreset[];
  activePreset: StructurePreset;
  savedTournaments: SavedTournament[];
  activeSavedTournamentId: string | null;
  activeSavedTournament: SavedTournament | null;
  hasUnsavedTournamentChanges: boolean;
  currentLevelIndex: number;
  anteMode: AnteMode;
  moneyConfig: TournamentMoneyConfig;
  prizePool: number;
  calculatedPrizePool: number;
  payoutBreakdown: { place: number; percentage: number | null; amount: number }[];
  chips: ChipDefinition[];
  startingStack: number;
  themeColor: ThemeColorId;
  onSelectPreset: (presetId: string) => void;
  onToggleFavorite: (presetId: string) => void;
  onApplyQuickSetup: (input: QuickSetupInput, customTitle?: string) => void;
  onSaveCurrentAsTournament: (name: string, scheduleNote?: string) => string;
  onUpdateActiveSavedTournament: () => void;
  onLaunchSavedTournament: (tournamentId: string) => void;
  onDuplicateSavedTournament: (tournamentId: string) => void;
  onUpdateSavedTournamentMeta: (
    tournamentId: string,
    patch: { name?: string; scheduleNote?: string }
  ) => void;
  onToggleFavoriteSavedTournament: (tournamentId: string) => void;
  onDeleteSavedTournament: (tournamentId: string) => void;
  onChangeAnteMode: (mode: AnteMode) => void;
  onUpdateLevel: (levelId: string, patch: Partial<BlindLevel>) => void;
  onAddLevel: (type: 'level' | 'break') => void;
  onRemoveLevel: (levelId: string) => void;
  onMoveLevel: (index: number, direction: -1 | 1) => void;
  onApplyGlobalDuration: (minutes: number) => void;
  onCreateCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (presetId: string) => void;
  onUpdateMoneyConfig: (patch: Partial<TournamentMoneyConfig>) => void;
  onUpdateChip: (chipId: string, patch: Partial<ChipDefinition>) => void;
  onAddChip: () => void;
  onRemoveChip: (chipId: string) => void;
  tableStats: TableStats;
  activePlayers: ActivePlayerEntry[];
  playerDatabase: PlayerProfile[];
  onAddPlayerToActiveGame: (nameOrId: string, isExistingId?: boolean) => void;
  onRenamePlayer: (entryId: string, newName: string) => void;
  onRemovePlayerFromActiveGame: (entryId: string) => void;
  onUpdateActivePlayer: (entryId: string, patch: Partial<ActivePlayerEntry>) => void;
  onEliminatePlayer: (entryId: string) => void;
  onReinstatePlayer: (entryId: string) => void;
  onAssignRandomSeats: () => void;
  onUpdateTableStats: (patch: Partial<TableStats>) => void;
  onUpdateStartingStack: (stack: number) => void;
  onStartPlaying: () => void;
}

type StructureSubTab = 'tournaments' | 'levels' | 'money' | 'chips' | 'players';

export const StructureView: React.FC<StructureViewProps> = ({
  tournamentTitle,
  presets,
  activePreset,
  savedTournaments,
  activeSavedTournamentId,
  activeSavedTournament,
  hasUnsavedTournamentChanges,
  currentLevelIndex,
  anteMode,
  moneyConfig,
  prizePool,
  calculatedPrizePool,
  payoutBreakdown,
  chips,
  startingStack,
  themeColor,
  onSelectPreset,
  onToggleFavorite,
  onApplyQuickSetup,
  onSaveCurrentAsTournament,
  onUpdateActiveSavedTournament,
  onLaunchSavedTournament,
  onDuplicateSavedTournament,
  onUpdateSavedTournamentMeta,
  onToggleFavoriteSavedTournament,
  onDeleteSavedTournament,
  onChangeAnteMode,
  onUpdateLevel,
  onAddLevel,
  onRemoveLevel,
  onMoveLevel,
  onApplyGlobalDuration,
  onCreateCustomPreset,
  onDeleteCustomPreset,
  onUpdateMoneyConfig,
  onUpdateChip,
  onAddChip,
  onRemoveChip,
  tableStats,
  activePlayers,
  playerDatabase,
  onAddPlayerToActiveGame,
  onRenamePlayer,
  onRemovePlayerFromActiveGame,
  onUpdateActivePlayer,
  onEliminatePlayer,
  onReinstatePlayer,
  onAssignRandomSeats,
  onUpdateTableStats,
  onUpdateStartingStack,
  onStartPlaying,
}) => {
  const [subTab, setSubTab] = useState<StructureSubTab>('tournaments');
  const [showQuickSetup, setShowQuickSetup] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [showNewPresetInput, setShowNewPresetInput] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [customMinutes, setCustomMinutes] = useState('15');
  const [newTourneyName, setNewTourneyName] = useState('');
  const [newTourneySchedule, setNewTourneySchedule] = useState('');
  const [editingTourneyId, setEditingTourneyId] = useState<string | null>(null);
  const [editTourneyName, setEditTourneyName] = useState('');
  const [editTourneySchedule, setEditTourneySchedule] = useState('');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editPlayerName, setEditPlayerName] = useState('');

  const palette = THEME_PALETTES[themeColor];
  const levels = activePreset.levels;
  const totalMinutes = levels.reduce((acc, l) => acc + l.durationMinutes, 0);
  const playLevelsCount = levels.filter((l) => l.type === 'level').length;
  const breaksCount = levels.filter((l) => l.type === 'break').length;

  const visiblePresets = useMemo(() => {
    if (!onlyFavorites) return presets;
    const favs = presets.filter((p) => p.isFavorite);
    return favs.length > 0 ? favs : presets;
  }, [presets, onlyFavorites]);

  const lowestChip = useMemo(
    () => chips.reduce((min, c) => Math.min(min, c.value), chips[0]?.value || 25),
    [chips]
  );

  const startingBreakdown = useMemo(
    () => calculateChipDistribution(startingStack, lowestChip, chips),
    [startingStack, lowestChip, chips]
  );

  const availableSavedPlayers = useMemo(() => {
    const activeIds = new Set(activePlayers.map((p) => p.playerId));
    return playerDatabase.filter((pl) => !activeIds.has(pl.id));
  }, [activePlayers, playerDatabase]);

  const handleAddPlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlayerName.trim();
    if (!clean) return;
    onAddPlayerToActiveGame(clean, false);
    setNewPlayerName('');
  };

  const startEditPlayer = (p: ActivePlayerEntry) => {
    setEditingPlayerId(p.id);
    setEditPlayerName(p.name);
  };

  const commitEditPlayer = (entryId: string) => {
    if (editPlayerName.trim()) {
      onRenamePlayer(entryId, editPlayerName.trim());
    }
    setEditingPlayerId(null);
  };

  const handleCreatePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPresetName.trim()) return;
    onCreateCustomPreset(newPresetName.trim());
    setNewPresetName('');
    setShowNewPresetInput(false);
  };

  const handleCreateSavedTournament = (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackName = newTourneyName.trim() || tournamentTitle.trim() || 'Torneo Semanal';
    onSaveCurrentAsTournament(fallbackName, newTourneySchedule.trim());
    setNewTourneyName('');
    setNewTourneySchedule('');
  };

  const startEditTournamentMeta = (t: SavedTournament) => {
    setEditingTourneyId(t.id);
    setEditTourneyName(t.name);
    setEditTourneySchedule(t.scheduleNote);
  };

  const commitEditTournamentMeta = (id: string) => {
    onUpdateSavedTournamentMeta(id, {
      name: editTourneyName,
      scheduleNote: editTourneySchedule,
    });
    setEditingTourneyId(null);
  };

  const stepBlind = (val: number, dir: 1 | -1) => {
    const step = val >= 1000 ? 100 : val >= 200 ? 50 : val >= 50 ? 25 : 5;
    return Math.max(1, val + step * dir);
  };

  const handleAddPayoutSlot = () => {
    if (moneyConfig.payoutPercentages.length >= 8) return;
    onUpdateMoneyConfig({
      payoutPercentages: [...moneyConfig.payoutPercentages, 0],
      manualPayouts: [...(moneyConfig.manualPayouts || []), 0],
    });
  };

  const handleRemovePayoutSlot = () => {
    if (moneyConfig.payoutPercentages.length <= 1) return;
    const nextPct = moneyConfig.payoutPercentages.slice(0, -1);
    const nextManual = (moneyConfig.manualPayouts || []).slice(0, nextPct.length);
    onUpdateMoneyConfig({
      payoutPercentages: nextPct,
      manualPayouts: nextManual,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tabs */}
      <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                {tournamentTitle}
              </h1>
              {activeSavedTournament && (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/[0.08] text-slate-300">
                  Torneo guardado
                </span>
              )}
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              {playLevelsCount} niveles{breaksCount > 0 ? ` · ${breaksCount} desc.` : ''} · {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m total · Guardado automático
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeSavedTournament && hasUnsavedTournamentChanges && (
              <Tooltip
                title="Actualizar torneo guardado"
                content={`Guarda los cambios recientes de niveles, entradas o premios dentro de «${activeSavedTournament.name}».`}
              >
                <button
                  type="button"
                  onClick={onUpdateActiveSavedTournament}
                  className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 px-4 py-2 text-xs sm:text-sm font-semibold text-amber-200 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Guardar cambios</span>
                </button>
              </Tooltip>
            )}

            <Tooltip
              title="Asistente Quick Setup"
              content="Responde 4 datos rápidos (estilo, duración, ficha menor y stack) y crea automáticamente toda la estructura de ciegas y descansos."
            >
              <button
                type="button"
                onClick={() => setShowQuickSetup(true)}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#181C26] hover:bg-[#222735] border border-white/[0.08] px-4 py-2 text-sm font-medium text-white transition-all whitespace-nowrap cursor-pointer"
              >
                <Wand2 className="w-4 h-4 text-amber-300" />
                <span>Quick Setup</span>
              </button>
            </Tooltip>

            <Tooltip
              title="Ir al reloj"
              content="Vuelve inmediatamente al cronómetro en vivo con este torneo aplicado."
            >
              <button
                type="button"
                onClick={onStartPlaying}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl active:scale-[0.98] px-5 py-2 text-sm font-semibold text-white transition-all whitespace-nowrap cursor-pointer"
                style={{ backgroundColor: palette.primaryHex }}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Ir al reloj</span>
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Sub-tab switcher */}
        <div data-tour="structure-subtabs" className="mt-5 flex flex-wrap gap-2">
          {(
            [
              {
                id: 'tournaments',
                label: `Mis Torneos (${savedTournaments.length})`,
                icon: BookmarkCheck,
                tip: 'Guarda torneos completos (ciegas, descansos, entrada, stack y premios) para lanzarlos el día del evento con un solo toque.',
              },
              {
                id: 'levels',
                label: 'Niveles y Ciegas',
                icon: Layers,
                tip: 'Elige una plantilla o edita una a una las ciegas, antes, descansos y duración.',
              },
              {
                id: 'money',
                label: 'Entradas y Premios',
                icon: Trophy,
                tip: 'Define entradas, recompras, bolsa de premios y elige reparto automático (%) o cantidades fijas manuales.',
              },
              {
                id: 'chips',
                label: 'Fichas y Stack',
                icon: Coins,
                tip: 'Personaliza los colores y valores de tu maletín y calcula el reparto inicial.',
              },
              {
                id: 'players',
                label: `Jugadores${activePlayers.length > 0 ? ` (${activePlayers.length})` : ''}`,
                icon: Users,
                tip: 'Añade, edita, elimina o sortea asientos de los jugadores antes y durante el torneo.',
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <Tooltip key={tab.id} title={tab.label} content={tab.tip}>
                <button
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`min-h-[40px] flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-slate-950 font-semibold'
                      : 'bg-[#181C26] text-slate-300 hover:text-white border border-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              </Tooltip>
            );
          })}
        </div>
      </section>

      {/* SUB-TAB 0: SAVED COMPLETE TOURNAMENTS (1-TAP LAUNCH) */}
      {subTab === 'tournaments' && (
        <div data-tour="structure-presets" className="space-y-5">
          {/* Save current configuration as complete tournament */}
          <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Guardar torneo completo para lanzarlo en 1 toque
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Guarda juntas la estructura de ciegas, descansos, stack inicial, entrada y premios. El día de la partida solo tendrás que pulsar «Cargar y jugar».
              </p>
            </div>

            <form
              onSubmit={handleCreateSavedTournament}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3"
            >
              <div className="sm:col-span-5">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Nombre del torneo
                </label>
                <input
                  type="text"
                  value={newTourneyName}
                  onChange={(e) => setNewTourneyName(e.target.value)}
                  placeholder={tournamentTitle || 'Ej. Viernes Bounty 50'}
                  className="min-h-[44px] w-full rounded-xl bg-[#0A0C10] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/40"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Día / etiqueta (opcional)
                </label>
                <input
                  type="text"
                  value={newTourneySchedule}
                  onChange={(e) => setNewTourneySchedule(e.target.value)}
                  placeholder="Ej. Viernes 21:00 · Deep"
                  className="min-h-[44px] w-full rounded-xl bg-[#0A0C10] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/40"
                />
              </div>

              <div className="sm:col-span-3 flex items-end">
                <button
                  type="submit"
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: palette.primaryHex }}
                >
                  <BookmarkCheck className="w-4 h-4 shrink-0" />
                  <span>Guardar torneo</span>
                </button>
              </div>
            </form>
          </section>

          {/* List of saved tournaments */}
          <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Torneos listos ({savedTournaments.length})
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Los marcados con estrella aparecen también en la barra rápida encima del reloj.
                </p>
              </div>
            </div>

            {savedTournaments.length === 0 ? (
              <div className="rounded-xl bg-[#0A0C10] border border-dashed border-white/15 p-6 sm:p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-white">
                  Todavía no tienes torneos guardados
                </p>
                <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                  Configura primero tus niveles en «Niveles y Ciegas» y tus premios en «Entradas y Premios» (o usa Quick Setup) y luego pulsa «Guardar torneo» arriba. Así cada día de juego solo pulsas un botón.
                </p>
                <div className="pt-1 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSubTab('levels')}
                    className="min-h-[40px] px-4 rounded-xl bg-[#181C26] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-white cursor-pointer"
                  >
                    Configurar niveles ahora
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {savedTournaments.map((t) => {
                  const isActive = t.id === activeSavedTournamentId;
                  const tLevels = t.levels.filter((l) => l.type === 'level').length;
                  const tBreaks = t.levels.filter((l) => l.type === 'break').length;
                  const tMinutes = t.levels.reduce((s, l) => s + l.durationMinutes, 0);
                  const isEditing = editingTourneyId === t.id;

                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl p-4 border transition-colors flex flex-col justify-between gap-4 ${
                        isActive
                          ? 'bg-white/[0.06] border-white/30'
                          : 'bg-[#181C26] border-white/[0.06]'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          {isEditing ? (
                            <div className="flex-1 space-y-2">
                              <input
                                type="text"
                                value={editTourneyName}
                                onChange={(e) => setEditTourneyName(e.target.value)}
                                aria-label="Editar nombre del torneo"
                                className="min-h-[38px] w-full rounded-lg bg-[#0A0C10] border border-white/20 px-2.5 text-sm text-white"
                              />
                              <input
                                type="text"
                                value={editTourneySchedule}
                                onChange={(e) => setEditTourneySchedule(e.target.value)}
                                placeholder="Etiqueta o día..."
                                aria-label="Editar etiqueta del torneo"
                                className="min-h-[36px] w-full rounded-lg bg-[#0A0C10] border border-white/15 px-2.5 text-xs text-slate-200"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => commitEditTournamentMeta(t.id)}
                                  className="min-h-[34px] px-3 rounded-lg bg-emerald-600 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Guardar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTourneyId(null)}
                                  className="min-h-[34px] px-2.5 rounded-lg bg-white/[0.06] text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancelar</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-base font-bold text-white truncate">
                                  {t.name}
                                </h3>
                                {isActive && (
                                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                                    Activo
                                  </span>
                                )}
                              </div>
                              {t.scheduleNote && (
                                <div className="mt-1 flex items-center gap-1.5 text-xs text-amber-300">
                                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                                  <span>{t.scheduleNote}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {!isEditing && (
                            <div className="flex items-center gap-1 shrink-0">
                              <Tooltip
                                title="Acceso rápido en el reloj"
                                content="Muestra este torneo en la barra superior del Reloj para lanzarlo con 1 toque."
                              >
                                <button
                                  type="button"
                                  onClick={() => onToggleFavoriteSavedTournament(t.id)}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-slate-400 cursor-pointer"
                                  aria-label={`Marcar ${t.name} como acceso rápido`}
                                >
                                  <Star
                                    className={`w-4 h-4 ${
                                      t.isFavorite ? 'fill-amber-300 text-amber-300' : ''
                                    }`}
                                  />
                                </button>
                              </Tooltip>
                              <Tooltip
                                title="Editar nombre y día"
                                content="Cambia el título o el día habitual de este torneo."
                              >
                                <button
                                  type="button"
                                  onClick={() => startEditTournamentMeta(t)}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-white cursor-pointer"
                                  aria-label={`Editar nombre de ${t.name}`}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </Tooltip>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono-tabular">
                          <div className="rounded-lg bg-[#0A0C10] px-2.5 py-2">
                            <span className="block text-[10px] font-sans text-slate-400">
                              Niveles
                            </span>
                            <span className="text-white font-semibold">
                              {tLevels} niv. {tBreaks > 0 ? `+ ${tBreaks} desc.` : ''}
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#0A0C10] px-2.5 py-2">
                            <span className="block text-[10px] font-sans text-slate-400">
                              Stack inicial
                            </span>
                            <span className="text-white font-semibold">
                              {formatChipValue(t.startingStack)}
                            </span>
                          </div>
                          <div className="rounded-lg bg-[#0A0C10] px-2.5 py-2 col-span-2 sm:col-span-1">
                            <span className="block text-[10px] font-sans text-slate-400">
                              Entrada / Premios
                            </span>
                            <span className="text-white font-semibold">
                              {formatChipValue(t.moneyConfig.buyIn)} ·{' '}
                              {t.moneyConfig.payoutMode === 'manual' ? 'Manual' : 'Auto %'}
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-400">
                          Duración aprox.: {Math.floor(tMinutes / 60)}h {tMinutes % 60}m ·{' '}
                          {t.anteMode === 'none'
                            ? 'Sin Ante'
                            : t.anteMode === 'big_blind'
                              ? 'Big Blind Ante'
                              : 'Ante por jugador'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => {
                            onLaunchSavedTournament(t.id);
                            onStartPlaying();
                          }}
                          className="flex-1 min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-semibold text-white cursor-pointer active:scale-[0.98]"
                          style={{ backgroundColor: palette.primaryHex }}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Cargar y jugar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onLaunchSavedTournament(t.id);
                            setSubTab('levels');
                          }}
                          className="min-h-[42px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-slate-200 cursor-pointer"
                        >
                          Editar estructura
                        </button>

                        <Tooltip title="Duplicar torneo" content="Crea una copia exacta para ajustarla sin tocar la original.">
                          <button
                            type="button"
                            onClick={() => onDuplicateSavedTournament(t.id)}
                            className="min-h-[42px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 cursor-pointer"
                            aria-label={`Duplicar ${t.name}`}
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </Tooltip>

                        <Tooltip title="Eliminar torneo" content="Borra este torneo guardado de la lista.">
                          <button
                            type="button"
                            onClick={() => onDeleteSavedTournament(t.id)}
                            className="min-h-[42px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/[0.05] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                            aria-label={`Eliminar ${t.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Tooltip>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 1: LEVELS & PRESETS */}
      {subTab === 'levels' && (
        <>
          <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-white">Plantillas base de ciegas</span>
              <Tooltip
                title="Filtrar favoritos"
                content="Muestra únicamente las estructuras que hayas marcado con una estrella."
              >
                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={`min-h-[36px] flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    onlyFavorites
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-[#181C26] text-slate-400 border-white/[0.06] hover:text-white'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-amber-300' : ''}`} />
                  <span>Solo favoritos</span>
                </button>
              </Tooltip>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {visiblePresets.map((preset) => {
                const isActive = preset.id === activePreset.id;
                return (
                  <div key={preset.id} className="flex items-center">
                    <Tooltip
                      title={`Cargar "${preset.name}"`}
                      content={preset.description}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectPreset(preset.id)}
                        className={`min-h-[42px] px-3.5 py-2 text-sm font-medium rounded-l-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'text-white font-semibold'
                            : 'bg-[#181C26] text-slate-300 hover:text-white border border-white/[0.06]'
                        }`}
                        style={isActive ? { backgroundColor: palette.primaryHex } : undefined}
                      >
                        {preset.name}
                      </button>
                    </Tooltip>
                    <Tooltip
                      title="Favorito"
                      content="Marca o desmarca esta estructura como favorita para encontrarla más rápido."
                    >
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(preset.id)}
                        className={`min-h-[42px] px-2.5 rounded-r-xl border-l border-black/20 transition-colors cursor-pointer ${
                          isActive
                            ? 'text-white'
                            : 'bg-[#181C26] text-slate-400 hover:text-amber-300 border-y border-r border-white/[0.06]'
                        }`}
                        style={isActive ? { backgroundColor: palette.primaryHex } : undefined}
                        aria-label={`Marcar ${preset.name} como favorita`}
                        title="Favorito"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            preset.isFavorite ? 'fill-amber-300 text-amber-300' : ''
                          }`}
                        />
                      </button>
                    </Tooltip>
                    {!preset.isBuiltIn && isActive && (
                      <Tooltip
                        title="Eliminar estructura"
                        content="Borra esta estructura personalizada."
                      >
                        <button
                          type="button"
                          onClick={() => onDeleteCustomPreset(preset.id)}
                          className="ml-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-white/[0.06] cursor-pointer"
                          aria-label={`Eliminar estructura ${preset.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </Tooltip>
                    )}
                  </div>
                );
              })}

              {!showNewPresetInput ? (
                <Tooltip
                  title="Guardar copia"
                  content="Duplica la estructura actual con un nombre propio para crear tu torneo personalizado."
                >
                  <button
                    type="button"
                    onClick={() => setShowNewPresetInput(true)}
                    className="min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl border border-dashed border-white/20 text-slate-300 hover:text-white hover:border-white/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CopyPlus className="w-4 h-4" />
                    <span>Guardar como nueva</span>
                  </button>
                </Tooltip>
              ) : (
                <form onSubmit={handleCreatePreset} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="Nombre del torneo..."
                    autoFocus
                    className="min-h-[42px] w-44 rounded-xl bg-[#0A0C10] border border-white/20 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-3.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: palette.primaryHex }}
                  >
                    Crear
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewPresetInput(false)}
                    className="min-h-[42px] px-3 rounded-xl text-sm text-slate-400 hover:text-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                </form>
              )}
            </div>

            {/* Ante Mode & Global Duration Row */}
            <div className="pt-4 border-t border-white/[0.08] grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs sm:text-sm text-slate-300 mr-1">Modo de Ante:</span>
                {(
                  [
                    {
                      id: 'none',
                      label: 'Sin Ante',
                      tip: 'Oculta el Ante en el reloj y en los niveles.',
                    },
                    {
                      id: 'per_player',
                      label: 'Por jugador',
                      tip: 'Ante clásico: todos los jugadores en la mano pagan el Ante.',
                    },
                    {
                      id: 'big_blind',
                      label: 'Big Blind Ante',
                      tip: 'Formato moderno: solo la Ciega Grande paga el Ante único de la mesa.',
                    },
                  ] as const
                ).map((mode) => (
                  <Tooltip key={mode.id} title={mode.label} content={mode.tip}>
                    <button
                      type="button"
                      onClick={() => onChangeAnteMode(mode.id)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        anteMode === mode.id
                          ? 'bg-white text-slate-950 font-semibold'
                          : 'bg-[#181C26] text-slate-300 border border-white/[0.06] hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  </Tooltip>
                ))}
              </div>

              <div className="flex flex-wrap items-center lg:justify-end gap-2">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-xs sm:text-sm text-slate-300">Minutos/nivel:</span>
                {[10, 15, 20, 30].map((min) => (
                  <Tooltip
                    key={min}
                    title={`Aplicar ${min} minutos`}
                    content={`Cambia la duración de todos los niveles de juego a ${min} minutos de un solo toque.`}
                  >
                    <button
                      type="button"
                      onClick={() => onApplyGlobalDuration(min)}
                      className="min-h-[36px] px-2.5 rounded-lg bg-[#181C26] hover:bg-white/[0.1] border border-white/[0.06] text-xs font-mono-tabular font-medium text-slate-200 cursor-pointer"
                    >
                      {min}m
                    </button>
                  </Tooltip>
                ))}
                <Tooltip
                  title="Duración personalizada"
                  content="Escribe los minutos que quieres asignar a todos los niveles de esta estructura."
                >
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={180}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    aria-label="Minutos personalizados"
                    className="min-h-[36px] w-14 rounded-lg bg-[#0A0C10] border border-white/15 px-2 text-center text-xs font-mono-tabular text-white"
                  />
                </Tooltip>
                <Tooltip
                  title="Aplicar a todos los niveles"
                  content="Aplica el número de minutos escrito a todos los niveles activos."
                >
                  <button
                    type="button"
                    onClick={() => {
                      const val = parseInt(customMinutes, 10);
                      if (!Number.isNaN(val) && val > 0) onApplyGlobalDuration(val);
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-xs font-medium text-white cursor-pointer"
                  >
                    Aplicar
                  </button>
                </Tooltip>
              </div>
            </div>
          </section>

          {/* Editable Levels Table */}
          <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] overflow-hidden">
            <div className="hidden md:grid grid-cols-12 gap-3 px-5 py-3.5 border-b border-white/[0.08] text-xs font-medium text-slate-400">
              <div className="col-span-2">Nivel</div>
              <div className="col-span-3">Ciega pequeña</div>
              <div className="col-span-3">Ciega grande</div>
              <div className="col-span-1">Ante</div>
              <div className="col-span-1">Min</div>
              <div className="col-span-2 text-right">Acciones</div>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {levels.map((lvl, idx) => {
                const isCurrent = idx === currentLevelIndex;
                let playIdx = 0;
                for (let j = 0; j <= idx; j++) {
                  if (levels[j].type === 'level') playIdx++;
                }

                return (
                  <div
                    key={lvl.id}
                    className={`px-4 py-3.5 sm:px-5 transition-colors ${
                      lvl.type === 'break'
                        ? 'bg-amber-500/[0.11] border-y-2 border-amber-500/40'
                        : isCurrent
                          ? 'bg-white/[0.04]'
                          : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    {lvl.type === 'break' ? (
                      <div className="space-y-3 md:space-y-0 md:grid md:grid-cols-12 md:gap-3 md:items-center">
                        <div className="flex items-center justify-between gap-2 md:col-span-9 md:justify-start">
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-400/40 text-amber-200 font-bold text-[11px] uppercase tracking-wider shrink-0">
                              <Coffee className="w-3.5 h-3.5 shrink-0" />
                              <span>Descanso</span>
                            </span>
                            <Tooltip
                              title="Nombre del descanso"
                              content="Personaliza la etiqueta que aparecerá en el reloj durante esta pausa."
                              className="flex-1 min-w-0 max-w-xs"
                            >
                              <input
                                type="text"
                                value={lvl.label || 'Descanso'}
                                onChange={(e) => onUpdateLevel(lvl.id, { label: e.target.value })}
                                aria-label="Nombre del descanso"
                                className="min-h-[40px] w-full rounded-xl bg-[#0A0C10] border border-amber-500/30 px-3 text-sm text-amber-100"
                              />
                            </Tooltip>
                          </div>

                          <div className="flex md:hidden items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onMoveLevel(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Subir descanso"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-amber-200/80 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveLevel(idx, 1)}
                              disabled={idx === levels.length - 1}
                              aria-label="Bajar descanso"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-amber-200/80 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveLevel(lvl.id)}
                              disabled={levels.length <= 1}
                              aria-label="Eliminar descanso"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-amber-200/80 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="md:col-span-1 flex items-center gap-2">
                          <span className="md:hidden text-xs text-amber-200/80 shrink-0">
                            Duración (min):
                          </span>
                          <Tooltip
                            title="Duración del descanso"
                            content="Minutos que durará esta pausa antes de reanudar el siguiente nivel."
                            className="w-24 md:w-full"
                          >
                            <NumericInput
                              min={1}
                              max={180}
                              value={lvl.durationMinutes}
                              onChange={(val) =>
                                onUpdateLevel(lvl.id, { durationMinutes: val })
                              }
                              aria-label="Duración descanso"
                              className="min-h-[40px] w-full rounded-xl bg-[#0A0C10] border border-amber-500/30 px-2 text-center text-sm font-mono-tabular text-amber-200"
                            />
                          </Tooltip>
                        </div>

                        <div className="hidden md:flex md:col-span-2 items-center justify-end gap-1">
                          <Tooltip title="Subir descanso" content="Mueve este descanso una posición arriba.">
                            <button
                              type="button"
                              onClick={() => onMoveLevel(idx, -1)}
                              disabled={idx === 0}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                          </Tooltip>
                          <Tooltip title="Bajar descanso" content="Mueve este descanso una posición abajo.">
                            <button
                              type="button"
                              onClick={() => onMoveLevel(idx, 1)}
                              disabled={idx === levels.length - 1}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                          </Tooltip>
                          <Tooltip title="Eliminar descanso" content="Quita este descanso de la estructura.">
                            <button
                              type="button"
                              onClick={() => onRemoveLevel(lvl.id)}
                              disabled={levels.length <= 1}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-300 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </Tooltip>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-2 md:col-span-2 flex items-center justify-between md:justify-start gap-2">
                          <span className="font-mono-tabular font-semibold text-sm text-white">
                            Nivel {playIdx}
                            {isCurrent && (
                              <span className="ml-2 text-xs font-medium text-amber-300">
                                · Activo
                              </span>
                            )}
                          </span>

                          <div className="flex md:hidden items-center gap-1">
                            <Tooltip title="Subir nivel" content="Sube este nivel una posición en el orden.">
                              <button
                                type="button"
                                onClick={() => onMoveLevel(idx, -1)}
                                disabled={idx === 0}
                                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-4 h-4" />
                              </button>
                            </Tooltip>
                            <Tooltip title="Bajar nivel" content="Baja este nivel una posición en el orden.">
                              <button
                                type="button"
                                onClick={() => onMoveLevel(idx, 1)}
                                disabled={idx === levels.length - 1}
                                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-4 h-4" />
                              </button>
                            </Tooltip>
                            <Tooltip title="Eliminar nivel" content="Quita este nivel de la lista.">
                              <button
                                type="button"
                                onClick={() => onRemoveLevel(lvl.id)}
                                disabled={levels.length <= 1}
                                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </Tooltip>
                          </div>
                        </div>

                        {/* Small Blind with -/+ Steppers */}
                        <div className="md:col-span-3">
                          <label className="block md:hidden text-[11px] text-slate-400 mb-1">
                            Ciega pequeña
                          </label>
                          <div className="flex items-center gap-1.5">
                            <Tooltip title="Bajar Ciega Pequeña" content="Reduce un paso el valor estándar de la ciega pequeña.">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateLevel(lvl.id, {
                                    smallBlind: stepBlind(lvl.smallBlind, -1),
                                  })
                                }
                                className="min-h-[42px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#181C26] hover:bg-white/[0.1] text-slate-300 cursor-pointer shrink-0"
                                aria-label="Disminuir ciega pequeña"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip title="Ciega Pequeña (SB)" content="Apuesta obligatoria del jugador sentado a la izquierda del botón." className="flex-1 min-w-0">
                              <NumericInput
                                min={1}
                                value={lvl.smallBlind}
                                onChange={(val) =>
                                  onUpdateLevel(lvl.id, { smallBlind: val })
                                }
                                aria-label={`Ciega pequeña nivel ${playIdx}`}
                                className="min-h-[42px] w-full rounded-xl bg-[#0A0C10] border border-white/10 px-2 text-center text-sm font-mono-tabular text-white"
                              />
                            </Tooltip>
                            <Tooltip title="Subir Ciega Pequeña" content="Aumenta un paso el valor estándar de la ciega pequeña.">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateLevel(lvl.id, {
                                    smallBlind: stepBlind(lvl.smallBlind, 1),
                                  })
                                }
                                className="min-h-[42px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#181C26] hover:bg-white/[0.1] text-slate-300 cursor-pointer shrink-0"
                                aria-label="Aumentar ciega pequeña"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                          </div>
                        </div>

                        {/* Big Blind with -/+ Steppers */}
                        <div className="md:col-span-3">
                          <label className="block md:hidden text-[11px] text-slate-400 mb-1">
                            Ciega grande
                          </label>
                          <div className="flex items-center gap-1.5">
                            <Tooltip title="Bajar Ciega Grande" content="Reduce un paso el valor estándar de la ciega grande.">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateLevel(lvl.id, {
                                    bigBlind: stepBlind(lvl.bigBlind, -1),
                                  })
                                }
                                className="min-h-[42px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#181C26] hover:bg-white/[0.1] text-slate-300 cursor-pointer shrink-0"
                                aria-label="Disminuir ciega grande"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip title="Ciega Grande (BB)" content="Apuesta mínima de entrada en la mano; normalmente el doble de la SB." className="flex-1 min-w-0">
                              <NumericInput
                                min={1}
                                value={lvl.bigBlind}
                                onChange={(val) =>
                                  onUpdateLevel(lvl.id, { bigBlind: val })
                                }
                                aria-label={`Ciega grande nivel ${playIdx}`}
                                className="min-h-[42px] w-full rounded-xl bg-[#0A0C10] border border-white/10 px-2 text-center text-sm font-mono-tabular text-white"
                              />
                            </Tooltip>
                            <Tooltip title="Subir Ciega Grande" content="Aumenta un paso el valor estándar de la ciega grande.">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateLevel(lvl.id, {
                                    bigBlind: stepBlind(lvl.bigBlind, 1),
                                  })
                                }
                                className="min-h-[42px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#181C26] hover:bg-white/[0.1] text-slate-300 cursor-pointer shrink-0"
                                aria-label="Aumentar ciega grande"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </Tooltip>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:contents">
                          {/* Ante */}
                          <div className={`md:col-span-1 ${anteMode === 'none' ? 'opacity-40' : ''}`}>
                            <label className="block md:hidden text-[11px] text-slate-400 mb-1">
                              Ante
                            </label>
                            <Tooltip
                              title="Ante del nivel"
                              content="Apuesta obligatoria adicional en este nivel (si el modo Ante está activado arriba)."
                              className="w-full"
                            >
                              <NumericInput
                                min={0}
                                value={lvl.ante}
                                onChange={(val) => onUpdateLevel(lvl.id, { ante: val })}
                                aria-label={`Ante nivel ${playIdx}`}
                                className="min-h-[42px] w-full rounded-xl bg-[#0A0C10] border border-white/10 px-2 text-center text-sm font-mono-tabular text-slate-200"
                              />
                            </Tooltip>
                          </div>

                          {/* Minutes */}
                          <div className="md:col-span-1">
                            <label className="block md:hidden text-[11px] text-slate-400 mb-1">
                              Minutos
                            </label>
                            <Tooltip
                              title="Minutos del nivel"
                              content="Duración individual de este nivel en minutos."
                              className="w-full"
                            >
                              <NumericInput
                                min={1}
                                max={180}
                                value={lvl.durationMinutes}
                                onChange={(val) =>
                                  onUpdateLevel(lvl.id, { durationMinutes: val })
                                }
                                aria-label={`Duración nivel ${playIdx}`}
                                className="min-h-[42px] w-full rounded-xl bg-[#0A0C10] border border-white/10 px-2 text-center text-sm font-mono-tabular text-slate-200"
                              />
                            </Tooltip>
                          </div>
                        </div>

                        {/* Desktop row actions */}
                        <div className="hidden md:flex md:col-span-2 items-center justify-end gap-1">
                          <Tooltip title="Subir nivel" content="Sube este nivel una posición en el orden.">
                            <button
                              type="button"
                              onClick={() => onMoveLevel(idx, -1)}
                              disabled={idx === 0}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                          </Tooltip>
                          <Tooltip title="Bajar nivel" content="Baja este nivel una posición en el orden.">
                            <button
                              type="button"
                              onClick={() => onMoveLevel(idx, 1)}
                              disabled={idx === levels.length - 1}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                          </Tooltip>
                          <Tooltip title="Eliminar nivel" content="Elimina este nivel de la estructura.">
                            <button
                              type="button"
                              onClick={() => onRemoveLevel(lvl.id)}
                              disabled={levels.length <= 1}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </Tooltip>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-4 sm:p-5 border-t border-white/[0.08] flex flex-wrap items-center gap-3 bg-[#0E1117]">
              <Tooltip
                title="Añadir nivel"
                content="Agrega una nueva ronda al final sugiriendo automáticamente las siguientes ciegas."
              >
                <button
                  type="button"
                  onClick={() => onAddLevel('level')}
                  className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all cursor-pointer"
                  style={{ backgroundColor: palette.primaryHex }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Añadir nivel</span>
                </button>
              </Tooltip>

              <Tooltip
                title="Añadir descanso"
                content="Inserta una pausa de descanso que puedes mover a cualquier posición con las flechas ↑ / ↓."
              >
                <button
                  type="button"
                  onClick={() => onAddLevel('break')}
                  className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-[#181C26] hover:bg-[#222735] border border-white/[0.08] px-5 py-2.5 text-sm font-medium text-slate-200 transition-all cursor-pointer"
                >
                  <Coffee className="w-4 h-4 text-amber-300" />
                  <span>Añadir descanso</span>
                </button>
              </Tooltip>
            </div>
          </section>
        </>
      )}

      {/* SUB-TAB 2: ENTRIES, REBUYS & PRIZES */}
      {subTab === 'money' && (
        <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Entradas, Rebuys y Bolsa de premios
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Configura el valor de inscripción y decide si los premios se calculan solos (%) o se introducen manualmente.
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0C10] border border-white/[0.08] px-3.5 py-2 text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Bolsa de premios actual
              </div>
              <div className="font-mono-tabular text-base font-bold text-white">
                {formatChipValue(prizePool)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <NumberField
              label="Entrada inicial (Buy-in)"
              tooltip="Cantidad aportada por cada jugador al inscribirse en el torneo. Admite cualquier cifra."
              value={moneyConfig.buyIn}
              step={1}
              onChange={(v) => onUpdateMoneyConfig({ buyIn: v })}
            />
            <NumberField
              label="Reserva / Organización (Fee)"
              tooltip="Cantidad reservada aparte de la bolsa de premios (para organización, liga o mesa)."
              value={moneyConfig.tableFee}
              step={1}
              onChange={(v) => onUpdateMoneyConfig({ tableFee: v })}
            />
            <NumberField
              label="Nivel límite de rebuys (0 = sin rebuys)"
              tooltip="Hasta qué nivel de juego se permiten recompras. En el reloj verás la cuenta atrás para el fin de rebuys."
              value={moneyConfig.rebuyMaxLevel}
              onChange={(v) => onUpdateMoneyConfig({ rebuyMaxLevel: v })}
            />
            <NumberField
              label="Coste de Rebuy (por defecto)"
              tooltip="Aportación sumada a la bolsa de premios por cada recompra. También puedes cambiarla en vivo desde el reloj si varía."
              value={moneyConfig.rebuyCost}
              step={1}
              onChange={(v) => onUpdateMoneyConfig({ rebuyCost: v })}
            />
            <NumberField
              label="Stack entregado por Rebuy"
              tooltip="Puntos iniciales en mesa que recibe el jugador al hacer un Rebuy (actualiza el stack promedio)."
              value={moneyConfig.rebuyStack}
              step={500}
              onChange={(v) => onUpdateMoneyConfig({ rebuyStack: v })}
            />
            <NumberField
              label="Coste de Add-on (por defecto)"
              tooltip="Aportación sumada a la bolsa de premios por cada Add-on realizado. También puedes cambiarla en vivo desde el reloj si varía."
              value={moneyConfig.addOnCost}
              step={1}
              onChange={(v) => onUpdateMoneyConfig({ addOnCost: v })}
            />
            <NumberField
              label="Stack entregado por Add-on"
              tooltip="Puntos extra añadidos al stack en mesa tras un Add-on."
              value={moneyConfig.addOnStack}
              step={500}
              onChange={(v) => onUpdateMoneyConfig({ addOnStack: v })}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Consejo: si en mitad del torneo un Rebuy o Add-on tiene una cifra distinta a la entrada inicial, puedes escribir el importe exacto directamente en <strong className="text-slate-200">Reloj → Precios rápidos</strong> antes de pulsar <strong className="text-slate-200">+</strong>.
          </p>

          {/* Payout Mode Selector & Breakdown */}
          <div className="pt-5 border-t border-white/[0.08] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Cálculo de premios por puesto
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {moneyConfig.payoutMode === 'manual'
                    ? 'Modo Manual: tú escribes la cantidad exacta para cada puesto.'
                    : `Modo Automático: se calcula solo sobre la bolsa acumulada (${formatChipValue(calculatedPrizePool)}).`}
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0A0C10] border border-white/[0.08] w-fit">
                <button
                  type="button"
                  onClick={() => onUpdateMoneyConfig({ payoutMode: 'percentage' })}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    moneyConfig.payoutMode !== 'manual'
                      ? 'text-white font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  style={
                    moneyConfig.payoutMode !== 'manual'
                      ? { backgroundColor: palette.primaryHex }
                      : undefined
                  }
                >
                  Automático (%)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateMoneyConfig({ payoutMode: 'manual' })}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    moneyConfig.payoutMode === 'manual'
                      ? 'text-white font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  style={
                    moneyConfig.payoutMode === 'manual'
                      ? { backgroundColor: palette.primaryHex }
                      : undefined
                  }
                >
                  Manual (fijos)
                </button>
              </div>
            </div>

            {moneyConfig.payoutMode !== 'manual' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {(() => {
                    const totalPct = moneyConfig.payoutPercentages.reduce((a, b) => a + b, 0);
                    return (
                      <span
                        className={`text-xs font-mono-tabular font-semibold ${
                          totalPct === 100 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        Suma de porcentajes: {totalPct}%
                      </span>
                    );
                  })()}
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: '1 puesto (100%)', arr: [100] },
                      { label: '2 puestos (65/35)', arr: [65, 35] },
                      { label: '3 puestos (50/30/20)', arr: [50, 30, 20] },
                      { label: '4 puestos (45/25/18/12)', arr: [45, 25, 18, 12] },
                    ].map((preset) => (
                      <Tooltip
                        key={preset.label}
                        title={preset.label}
                        content="Aplica al instante esta plantilla de reparto porcentual a la bolsa de premios."
                      >
                        <button
                          type="button"
                          onClick={() => onUpdateMoneyConfig({ payoutPercentages: preset.arr })}
                          className="min-h-[36px] px-3 rounded-lg bg-[#181C26] hover:bg-white/[0.1] border border-white/[0.06] text-xs text-slate-200 cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      </Tooltip>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {moneyConfig.payoutPercentages.map((pct, idx) => (
                    <Tooltip
                      key={idx}
                      title={`Premio ${idx + 1}.º puesto (%)`}
                      content="Porcentaje de la bolsa de premios asignado a esta posición final."
                      className="w-full"
                    >
                      <div className="w-full space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <label className="text-slate-400">{idx + 1}.º puesto (%)</label>
                          <span className="font-mono-tabular text-slate-300 font-semibold">
                            → {formatChipValue(payoutBreakdown[idx]?.amount ?? 0)}
                          </span>
                        </div>
                        <NumericInput
                          min={0}
                          max={100}
                          value={pct}
                          onChange={(val) => {
                            const next = [...moneyConfig.payoutPercentages];
                            next[idx] = val;
                            onUpdateMoneyConfig({ payoutPercentages: next });
                          }}
                          className="min-h-[42px] w-full rounded-xl bg-[#0A0C10] border border-white/15 px-3 text-sm font-mono-tabular text-white"
                        />
                      </div>
                    </Tooltip>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {moneyConfig.payoutPercentages.map((_, idx) => (
                    <div key={idx} className="w-full space-y-1">
                      <label className="block text-xs text-slate-400">
                        {idx + 1}.º puesto (cantidad fija)
                      </label>
                      <NumericInput
                        min={0}
                        step={50}
                        value={moneyConfig.manualPayouts?.[idx] ?? 0}
                        onChange={(val) => {
                          const base = moneyConfig.payoutPercentages.map(
                            (__, i) => moneyConfig.manualPayouts?.[i] ?? 0
                          );
                          base[idx] = val;
                          onUpdateMoneyConfig({ manualPayouts: base });
                        }}
                        className="min-h-[42px] w-full rounded-xl bg-[#0A0C10] border border-white/15 px-3 text-sm font-mono-tabular text-white"
                      />
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  Suma de premios fijos:{' '}
                  <strong className="text-white font-mono-tabular">
                    {formatChipValue(prizePool)}
                  </strong>{' '}
                  (el reloj mostrará estas cantidades exactas sin recalcular porcentajes).
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Tooltip
                title="Añadir puesto premiado"
                content="Agrega una posición más a la lista de premios (hasta 8 puestos)."
              >
                <button
                  type="button"
                  onClick={handleAddPayoutSlot}
                  disabled={moneyConfig.payoutPercentages.length >= 8}
                  className="min-h-[38px] px-3 rounded-lg bg-[#181C26] hover:bg-white/[0.1] disabled:opacity-35 border border-white/[0.06] text-xs font-medium text-slate-200 cursor-pointer"
                >
                  + Añadir puesto
                </button>
              </Tooltip>
              <Tooltip
                title="Quitar último puesto"
                content="Elimina la última posición de premios configurada."
              >
                <button
                  type="button"
                  onClick={handleRemovePayoutSlot}
                  disabled={moneyConfig.payoutPercentages.length <= 1}
                  className="min-h-[38px] px-3 rounded-lg bg-[#181C26] hover:bg-white/[0.1] disabled:opacity-35 border border-white/[0.06] text-xs font-medium text-slate-200 cursor-pointer"
                >
                  - Quitar último puesto
                </button>
              </Tooltip>
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 3: CHIP SET & STARTING STACK */}
      {subTab === 'chips' && (
        <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Set de fichas y reparto inicial
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Personaliza los colores y valores de tu maletín de fichas
              </p>
            </div>
            <Tooltip
              title="Añadir nueva ficha"
              content="Agrega otro color/valor de ficha a tu maletín para incluirlo en el reloj y el reparto."
            >
              <button
                type="button"
                onClick={onAddChip}
                className="min-h-[40px] flex items-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: palette.primaryHex }}
              >
                <Plus className="w-4 h-4" />
                <span>Añadir ficha</span>
              </button>
            </Tooltip>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {chips.map((chip) => (
              <div
                key={chip.id}
                className="flex items-center gap-3 rounded-xl bg-[#181C26] border border-white/[0.06] p-3"
              >
                <ChipBadge value={chip.value} color={chip.color} />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-2">
                    <Tooltip title="Valor de la ficha" content="Cantidad de puntos o ciegas que representa esta ficha física.">
                      <NumericInput
                        min={1}
                        value={chip.value}
                        onChange={(val) => onUpdateChip(chip.id, { value: val })}
                        aria-label="Valor de ficha"
                        className="min-h-[36px] w-24 rounded-lg bg-[#0A0C10] border border-white/10 px-2.5 text-sm font-mono-tabular text-white"
                      />
                    </Tooltip>
                    <Tooltip title="Color de la ficha" content="Elige el color real de tu maletín para identificarla visualmente en la mesa.">
                      <input
                        type="color"
                        value={chip.color}
                        onChange={(e) => onUpdateChip(chip.id, { color: e.target.value })}
                        aria-label="Color de ficha"
                        className="h-9 w-10 rounded-lg bg-transparent cursor-pointer"
                      />
                    </Tooltip>
                  </div>
                </div>
                <Tooltip title="Eliminar ficha" content="Quita este tipo de ficha del set configurado.">
                  <button
                    type="button"
                    onClick={() => onRemoveChip(chip.id)}
                    disabled={chips.length <= 1}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 disabled:opacity-25 cursor-pointer"
                    aria-label="Eliminar ficha"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </Tooltip>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">Stack inicial por jugador</div>
                <div className="text-xs text-slate-400">
                  Reparto automático sugerido con tus fichas actuales
                </div>
              </div>
              <Tooltip title="Stack inicial (fichas)" content="Total de puntos que recibe cada jugador al sentarse. Recalcula al instante el reparto sugerido abajo.">
                <NumericInput
                  min={100}
                  step={500}
                  value={startingStack}
                  onChange={(val) => onUpdateStartingStack(val)}
                  className="min-h-[42px] w-32 rounded-xl bg-[#0A0C10] border border-white/15 px-3 text-center text-sm font-mono-tabular text-white"
                />
              </Tooltip>
            </div>

            <Tooltip
              title="Desglose recomendado"
              content="Cuántas fichas físicas de cada color entregar a cada jugador para sumar su stack inicial."
              className="w-full block"
            >
              <div className="w-full flex flex-wrap items-center gap-4 rounded-xl bg-[#0A0C10] border border-white/[0.06] p-4">
                {startingBreakdown.map((b) => (
                  <ChipBadge key={b.value} value={b.value} color={b.color} count={b.count} />
                ))}
              </div>
            </Tooltip>
          </div>
        </section>
      )}

      {/* SUB-TAB 4: PLAYERS ROSTER (BEFORE & DURING TOURNAMENT) */}
      {subTab === 'players' && (
        <section className="rounded-2xl bg-[#12151C] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Jugadores del torneo
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Añade, edita nombres, gestiona rebuys, add-ons, KOs o quita jugadores antes y durante la partida. Todo se sincroniza con el Reloj y la Liga.
              </p>
            </div>

            {activePlayers.length > 0 && (
              <button
                type="button"
                onClick={onAssignRandomSeats}
                className="min-h-[40px] flex items-center justify-center gap-2 rounded-xl bg-[#181C26] hover:bg-[#222735] border border-white/[0.08] px-3.5 py-2 text-xs font-medium text-slate-200 cursor-pointer shrink-0"
              >
                <Shuffle className="w-4 h-4 text-slate-300" />
                <span>Sortear asientos</span>
              </button>
            )}
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-mono-tabular">
            <div className="rounded-xl bg-[#0A0C10] border border-white/[0.06] py-2.5 px-3">
              <div className="text-[11px] font-sans text-slate-400">En juego</div>
              <div className="text-base font-bold text-white">
                {tableStats.playersRemaining} / {tableStats.totalEntries}
              </div>
            </div>
            <div className="rounded-xl bg-[#0A0C10] border border-white/[0.06] py-2.5 px-3">
              <div className="text-[11px] font-sans text-slate-400">Rebuys</div>
              <div className="text-base font-bold text-white">{tableStats.totalRebuys}</div>
            </div>
            <div className="rounded-xl bg-[#0A0C10] border border-white/[0.06] py-2.5 px-3">
              <div className="text-[11px] font-sans text-slate-400">Add-ons</div>
              <div className="text-base font-bold text-white">{tableStats.totalAddOns}</div>
            </div>
            <div className="rounded-xl bg-[#0A0C10] border border-white/[0.06] py-2.5 px-3">
              <div className="text-[11px] font-sans text-slate-400">Bolsa de premios</div>
              <div className="text-base font-bold text-emerald-400">
                {formatChipValue(prizePool)}
              </div>
            </div>
          </div>

          {/* Add Player Form */}
          <form onSubmit={handleAddPlayerSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="Nombre del jugador (ej. Carlos Méndez)..."
              maxLength={80}
              className="flex-1 min-h-[44px] rounded-xl bg-[#0A0C10] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-white/35"
            />
            <button
              type="submit"
              disabled={!newPlayerName.trim()}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-40 cursor-pointer shrink-0 transition-all"
              style={{ backgroundColor: palette.primaryHex }}
            >
              <UserPlus className="w-4 h-4" />
              <span>Añadir jugador</span>
            </button>
          </form>

          {/* Quick-add saved club players */}
          {availableSavedPlayers.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-slate-400">
                Añadir rápido desde tu base de jugadores:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableSavedPlayers.slice(0, 18).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onAddPlayerToActiveGame(pl.id, true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#181C26] hover:bg-[#222735] border border-white/[0.08] px-2.5 py-1.5 text-xs text-slate-200 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3 h-3 text-emerald-400" />
                    <span>{pl.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active Roster List */}
          {activePlayers.length === 0 ? (
            <div className="rounded-xl bg-[#0A0C10]/80 border border-dashed border-white/10 p-5 space-y-4">
              <div className="text-center space-y-1">
                <p className="text-sm font-medium text-slate-200">
                  Aún no has registrado jugadores con nombre
                </p>
                <p className="text-xs text-slate-400">
                  Puedes añadirlos arriba uno a uno, o ajustar aquí el conteo rápido numérico.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto">
                <div className="rounded-xl bg-[#12151C] border border-white/[0.08] p-3 space-y-2">
                  <div className="text-xs text-slate-400 text-center">Jugadores en juego</div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTableStats({
                          playersRemaining: Math.max(1, tableStats.playersRemaining - 1),
                        })
                      }
                      className="w-10 h-10 rounded-lg bg-[#181C26] hover:bg-[#222735] border border-white/10 flex items-center justify-center text-rose-300 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <NumericInput
                      min={1}
                      value={tableStats.playersRemaining}
                      onChange={(val) =>
                        onUpdateTableStats({
                          playersRemaining: Math.max(1, val),
                          totalEntries: Math.max(tableStats.totalEntries, val),
                        })
                      }
                      className="w-20 h-10 rounded-lg bg-[#0A0C10] border border-white/15 text-center font-mono-tabular text-sm font-bold text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTableStats({
                          playersRemaining: tableStats.playersRemaining + 1,
                          totalEntries: Math.max(
                            tableStats.totalEntries,
                            tableStats.playersRemaining + 1
                          ),
                        })
                      }
                      className="w-10 h-10 rounded-lg bg-[#181C26] hover:bg-[#222735] border border-white/10 flex items-center justify-center text-emerald-300 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-[#12151C] border border-white/[0.08] p-3 space-y-2">
                  <div className="text-xs text-slate-400 text-center">Entradas totales</div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTableStats({
                          totalEntries: Math.max(
                            tableStats.playersRemaining,
                            tableStats.totalEntries - 1
                          ),
                        })
                      }
                      className="w-10 h-10 rounded-lg bg-[#181C26] hover:bg-[#222735] border border-white/10 flex items-center justify-center text-rose-300 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <NumericInput
                      min={1}
                      value={tableStats.totalEntries}
                      onChange={(val) =>
                        onUpdateTableStats({
                          totalEntries: Math.max(tableStats.playersRemaining, val),
                        })
                      }
                      className="w-20 h-10 rounded-lg bg-[#0A0C10] border border-white/15 text-center font-mono-tabular text-sm font-bold text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTableStats({ totalEntries: tableStats.totalEntries + 1 })
                      }
                      className="w-10 h-10 rounded-lg bg-[#181C26] hover:bg-[#222735] border border-white/10 flex items-center justify-center text-emerald-300 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {activePlayers.map((p) => {
                const isEliminated = p.eliminatedOrder !== null;
                const isEditing = editingPlayerId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-3 sm:p-3.5 transition-colors ${
                      isEliminated
                        ? 'bg-[#0A0C10]/60 border-white/[0.05] opacity-75'
                        : 'bg-[#0A0C10] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Name & Seat */}
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <input
                              type="text"
                              value={editPlayerName}
                              onChange={(e) => setEditPlayerName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitEditPlayer(p.id);
                                if (e.key === 'Escape') setEditingPlayerId(null);
                              }}
                              maxLength={80}
                              autoFocus
                              className="flex-1 min-w-0 h-9 rounded-lg bg-[#12151C] border border-white/25 px-2.5 text-sm text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitEditPlayer(p.id)}
                              aria-label="Guardar nombre"
                              className="w-9 h-9 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 flex items-center justify-center text-emerald-300 cursor-pointer shrink-0"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPlayerId(null)}
                              aria-label="Cancelar edición"
                              className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span
                              className={`text-sm font-semibold truncate ${
                                isEliminated ? 'text-slate-400 line-through' : 'text-white'
                              }`}
                            >
                              {p.name}
                            </span>
                            {p.tableNumber && p.seatNumber && (
                              <span className="text-[11px] font-mono-tabular px-2 py-0.5 rounded-md bg-white/[0.06] text-slate-300 shrink-0">
                                M{p.tableNumber} · A{p.seatNumber}
                              </span>
                            )}
                            {isEliminated && (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 shrink-0">
                                Eliminado
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditPlayer(p)}
                              aria-label={`Editar nombre de ${p.name}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>

                      {/* Controls: Rebuy / Add-on / KO / Eliminate / Remove */}
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Rebuy stepper */}
                        <div className="inline-flex items-center rounded-lg bg-[#181C26] border border-white/[0.08] overflow-hidden text-xs">
                          <span className="px-2 text-slate-400">RB</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateActivePlayer(p.id, {
                                rebuys: Math.max(0, p.rebuys - 1),
                              })
                            }
                            disabled={p.rebuys <= 0}
                            aria-label="Restar rebuy"
                            className="w-7 h-8 flex items-center justify-center text-rose-300 hover:bg-rose-600/20 disabled:opacity-30 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono-tabular font-semibold text-white">
                            {p.rebuys}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateActivePlayer(p.id, { rebuys: p.rebuys + 1 })
                            }
                            aria-label="Sumar rebuy"
                            className="w-7 h-8 flex items-center justify-center text-emerald-300 hover:bg-emerald-600/20 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Add-on toggle */}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateActivePlayer(p.id, { addOn: !p.addOn })
                          }
                          className={`h-8 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                            p.addOn
                              ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                              : 'bg-[#181C26] border-white/[0.08] text-slate-400 hover:text-white'
                          }`}
                        >
                          Add-on {p.addOn ? '✓' : '+'}
                        </button>

                        {/* KO stepper */}
                        <div className="inline-flex items-center rounded-lg bg-[#181C26] border border-white/[0.08] overflow-hidden text-xs">
                          <span className="px-2 text-slate-400">KO</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateActivePlayer(p.id, {
                                knockouts: Math.max(0, p.knockouts - 1),
                              })
                            }
                            disabled={p.knockouts <= 0}
                            aria-label="Restar knockout"
                            className="w-7 h-8 flex items-center justify-center text-rose-300 hover:bg-rose-600/20 disabled:opacity-30 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono-tabular font-semibold text-white">
                            {p.knockouts}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateActivePlayer(p.id, { knockouts: p.knockouts + 1 })
                            }
                            aria-label="Sumar knockout"
                            className="w-7 h-8 flex items-center justify-center text-emerald-300 hover:bg-emerald-600/20 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Eliminate / Reinstate */}
                        {isEliminated ? (
                          <button
                            type="button"
                            onClick={() => onReinstatePlayer(p.id)}
                            className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-xs font-medium text-emerald-300 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reincorporar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEliminatePlayer(p.id)}
                            className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-medium text-amber-200 cursor-pointer"
                          >
                            <UserX className="w-3 h-3" />
                            <span>Eliminar</span>
                          </button>
                        )}

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => onRemovePlayerFromActiveGame(p.id)}
                          aria-label={`Quitar a ${p.name} del torneo`}
                          className="w-8 h-8 rounded-lg bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/25 flex items-center justify-center text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Quick Setup Wizard Modal */}
      <QuickSetupModal
        isOpen={showQuickSetup}
        chips={chips}
        currentTitle={tournamentTitle}
        themeColor={themeColor}
        onClose={() => setShowQuickSetup(false)}
        onApply={onApplyQuickSetup}
      />
    </div>
  );
};

const NumberField: React.FC<{
  label: string;
  tooltip: string;
  value: number;
  step?: number;
  onChange: (val: number) => void;
}> = ({ label, tooltip, value, step = 1, onChange }) => (
  <Tooltip title={label} content={tooltip} className="w-full">
    <div className="w-full">
      <label className="block text-xs text-slate-400 mb-1.5">{label}</label>
      <NumericInput
        min={0}
        step={step}
        value={value}
        onChange={onChange}
        className="min-h-[42px] w-full rounded-xl bg-[#0A0C10] border border-white/15 px-3 text-sm font-mono-tabular text-white"
      />
    </div>
  </Tooltip>
);
