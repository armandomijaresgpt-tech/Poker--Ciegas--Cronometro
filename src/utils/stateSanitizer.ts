import {
  cloneDefaultPresets,
  DEFAULT_CHIPS,
  DEFAULT_LEAGUE,
  DEFAULT_MONEY_CONFIG,
  DEFAULT_SETTINGS,
  DEFAULT_TABLE_STATS,
} from '../data/presets';
import {
  ActivePlayerEntry,
  AnteMode,
  BlindLevel,
  ChipDefinition,
  ClockDisplayMode,
  CompletedGame,
  GameResultRecord,
  LeagueSeason,
  PayoutMode,
  PersistedPokerState,
  PlayerProfile,
  PokerSettings,
  SavedTournament,
  SoundProfile,
  StructurePreset,
  TableStats,
  ThemeColorId,
  TournamentMoneyConfig,
} from '../types/poker';

const VALID_THEMES: ReadonlySet<ThemeColorId> = new Set([
  'crimson',
  'blue',
  'emerald',
  'amber',
  'purple',
  'slate',
]);
const VALID_SOUND_PROFILES: ReadonlySet<SoundProfile> = new Set([
  'casino',
  'modern',
  'classic',
]);
const VALID_ANTE_MODES: ReadonlySet<AnteMode> = new Set([
  'none',
  'per_player',
  'big_blind',
]);
const VALID_CLOCK_MODES: ReadonlySet<ClockDisplayMode> = new Set([
  'standard',
  'minimal',
]);

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

function safeString(val: unknown, fallback: string, maxLen = 120): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function safeNumber(
  val: unknown,
  fallback: number,
  min = 0,
  max = 1_000_000_000
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function safeInt(
  val: unknown,
  fallback: number,
  min = 0,
  max = 1_000_000_000
): number {
  return Math.round(safeNumber(val, fallback, min, max));
}

function safeColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

/**
 * Parses JSON text while stripping prototype-pollution keys (__proto__, constructor, prototype).
 */
export function safeJsonParse<T = unknown>(jsonText: string): T | null {
  try {
    const parsed = JSON.parse(jsonText, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    });
    return parsed as T;
  } catch {
    return null;
  }
}

function sanitizeLevel(raw: unknown, idx: number): BlindLevel | null {
  if (!isPlainRecord(raw)) return null;
  const type = raw.type === 'break' ? 'break' : 'level';
  const id = safeString(raw.id, `lvl-${idx}-${Date.now()}`, 80);
  const durationMinutes = safeInt(raw.durationMinutes, type === 'break' ? 10 : 20, 1, 180);

  if (type === 'break') {
    return {
      id,
      type: 'break',
      smallBlind: 0,
      bigBlind: 0,
      ante: 0,
      durationMinutes,
      label: safeString(raw.label, 'Descanso', 60),
    };
  }

  return {
    id,
    type: 'level',
    smallBlind: safeInt(raw.smallBlind, 25, 1, 100_000_000),
    bigBlind: safeInt(raw.bigBlind, 50, 1, 200_000_000),
    ante: safeInt(raw.ante, 0, 0, 100_000_000),
    durationMinutes,
  };
}

function sanitizePresets(raw: unknown): StructurePreset[] {
  const fallback = cloneDefaultPresets();
  if (!Array.isArray(raw)) return fallback;

  const clean: StructurePreset[] = [];
  for (let i = 0; i < Math.min(raw.length, 50); i++) {
    const item = raw[i];
    if (!isPlainRecord(item) || !Array.isArray(item.levels)) continue;
    const levels = item.levels
      .slice(0, 100)
      .map((lvl, idx) => sanitizeLevel(lvl, idx))
      .filter((lvl): lvl is BlindLevel => lvl !== null);
    if (levels.length === 0) continue;

    clean.push({
      id: safeString(item.id, `preset-${i}`, 80),
      name: safeString(item.name, `Estructura ${i + 1}`, 80),
      description: safeString(item.description, 'Estructura personalizada', 200),
      isBuiltIn: Boolean(item.isBuiltIn),
      isFavorite: Boolean(item.isFavorite),
      levels,
    });
  }

  return clean.length > 0 ? clean : fallback;
}

function sanitizeSettings(raw: unknown): PokerSettings {
  if (!isPlainRecord(raw)) return { ...DEFAULT_SETTINGS };

  const legacy = raw as Record<string, unknown>;
  let anteMode: AnteMode = DEFAULT_SETTINGS.anteMode;
  if (typeof legacy.anteMode === 'string' && VALID_ANTE_MODES.has(legacy.anteMode as AnteMode)) {
    anteMode = legacy.anteMode as AnteMode;
  } else if (typeof legacy.anteEnabled === 'boolean') {
    anteMode = legacy.anteEnabled ? 'per_player' : 'none';
  }

  const themeColor =
    typeof raw.themeColor === 'string' && VALID_THEMES.has(raw.themeColor as ThemeColorId)
      ? (raw.themeColor as ThemeColorId)
      : DEFAULT_SETTINGS.themeColor;

  const soundProfile =
    typeof raw.soundProfile === 'string' &&
    VALID_SOUND_PROFILES.has(raw.soundProfile as SoundProfile)
      ? (raw.soundProfile as SoundProfile)
      : DEFAULT_SETTINGS.soundProfile;

  const clockDisplayMode =
    typeof raw.clockDisplayMode === 'string' &&
    VALID_CLOCK_MODES.has(raw.clockDisplayMode as ClockDisplayMode)
      ? (raw.clockDisplayMode as ClockDisplayMode)
      : DEFAULT_SETTINGS.clockDisplayMode;

  return {
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    volume: safeNumber(raw.volume, DEFAULT_SETTINGS.volume, 0.1, 1),
    soundProfile,
    warning1MinEnabled:
      typeof raw.warning1MinEnabled === 'boolean'
        ? raw.warning1MinEnabled
        : DEFAULT_SETTINGS.warning1MinEnabled,
    countdown10SecEnabled:
      typeof raw.countdown10SecEnabled === 'boolean'
        ? raw.countdown10SecEnabled
        : DEFAULT_SETTINGS.countdown10SecEnabled,
    anteMode,
    vibrationEnabled:
      typeof raw.vibrationEnabled === 'boolean'
        ? raw.vibrationEnabled
        : DEFAULT_SETTINGS.vibrationEnabled,
    notificationsEnabled:
      typeof raw.notificationsEnabled === 'boolean'
        ? raw.notificationsEnabled
        : DEFAULT_SETTINGS.notificationsEnabled,
    keepScreenAwake:
      typeof raw.keepScreenAwake === 'boolean'
        ? raw.keepScreenAwake
        : DEFAULT_SETTINGS.keepScreenAwake,
    showTableStats:
      typeof raw.showTableStats === 'boolean'
        ? raw.showTableStats
        : DEFAULT_SETTINGS.showTableStats,
    showChipLegend:
      typeof raw.showChipLegend === 'boolean'
        ? raw.showChipLegend
        : DEFAULT_SETTINGS.showChipLegend,
    showHandRankings:
      typeof raw.showHandRankings === 'boolean'
        ? raw.showHandRankings
        : DEFAULT_SETTINGS.showHandRankings,
    showPayoutsOnClock:
      typeof raw.showPayoutsOnClock === 'boolean'
        ? raw.showPayoutsOnClock
        : DEFAULT_SETTINGS.showPayoutsOnClock,
    preGameIntroEnabled:
      typeof raw.preGameIntroEnabled === 'boolean'
        ? raw.preGameIntroEnabled
        : DEFAULT_SETTINGS.preGameIntroEnabled,
    showCallClock:
      typeof raw.showCallClock === 'boolean'
        ? raw.showCallClock
        : DEFAULT_SETTINGS.showCallClock,
    shotClockSeconds: safeInt(raw.shotClockSeconds, DEFAULT_SETTINGS.shotClockSeconds, 5, 120),
    themeColor,
    clockDisplayMode,
    tooltipsEnabled:
      typeof raw.tooltipsEnabled === 'boolean'
        ? raw.tooltipsEnabled
        : DEFAULT_SETTINGS.tooltipsEnabled,
  };
}

function sanitizeTableStats(raw: unknown): TableStats {
  if (!isPlainRecord(raw)) return { ...DEFAULT_TABLE_STATS };
  const playersRemaining = safeInt(raw.playersRemaining, DEFAULT_TABLE_STATS.playersRemaining, 1, 1000);
  const totalEntries = safeInt(
    raw.totalEntries,
    Math.max(playersRemaining, DEFAULT_TABLE_STATS.totalEntries),
    playersRemaining,
    2000
  );
  const totalRebuys = safeInt(raw.totalRebuys, DEFAULT_TABLE_STATS.totalRebuys, 0, 5000);
  const totalAddOns = safeInt(raw.totalAddOns, DEFAULT_TABLE_STATS.totalAddOns, 0, 5000);
  const rebuyAmounts = Array.isArray(raw.rebuyAmounts)
    ? raw.rebuyAmounts
        .slice(0, totalRebuys)
        .map((n) => safeInt(n, 0, 0, 100_000_000))
    : undefined;
  const addOnAmounts = Array.isArray(raw.addOnAmounts)
    ? raw.addOnAmounts
        .slice(0, totalAddOns)
        .map((n) => safeInt(n, 0, 0, 100_000_000))
    : undefined;
  return {
    playersRemaining,
    totalEntries,
    totalRebuys,
    totalAddOns,
    totalKnockouts: safeInt(raw.totalKnockouts, DEFAULT_TABLE_STATS.totalKnockouts, 0, 5000),
    startingStack: safeInt(raw.startingStack, DEFAULT_TABLE_STATS.startingStack, 100, 100_000_000),
    ...(rebuyAmounts && rebuyAmounts.length > 0 ? { rebuyAmounts } : {}),
    ...(addOnAmounts && addOnAmounts.length > 0 ? { addOnAmounts } : {}),
  };
}

function sanitizeMoneyConfig(raw: unknown): TournamentMoneyConfig {
  if (!isPlainRecord(raw)) {
    return {
      ...DEFAULT_MONEY_CONFIG,
      payoutPercentages: [...DEFAULT_MONEY_CONFIG.payoutPercentages],
      manualPayouts: [...DEFAULT_MONEY_CONFIG.manualPayouts],
    };
  }
  const pcts = Array.isArray(raw.payoutPercentages)
    ? raw.payoutPercentages
        .slice(0, 8)
        .map((n) => safeInt(n, 0, 0, 100))
    : [...DEFAULT_MONEY_CONFIG.payoutPercentages];

  const manualPayouts = Array.isArray(raw.manualPayouts)
    ? raw.manualPayouts
        .slice(0, 8)
        .map((n) => safeInt(n, 0, 0, 1_000_000_000))
    : [...DEFAULT_MONEY_CONFIG.manualPayouts];

  const payoutMode: PayoutMode = raw.payoutMode === 'manual' ? 'manual' : 'percentage';

  return {
    currency: 'fichas',
    buyIn: safeInt(raw.buyIn, DEFAULT_MONEY_CONFIG.buyIn, 0, 100_000_000),
    rebuyCost: safeInt(raw.rebuyCost, DEFAULT_MONEY_CONFIG.rebuyCost, 0, 100_000_000),
    addOnCost: safeInt(raw.addOnCost, DEFAULT_MONEY_CONFIG.addOnCost, 0, 100_000_000),
    rebuyStack: safeInt(raw.rebuyStack, DEFAULT_MONEY_CONFIG.rebuyStack, 0, 100_000_000),
    addOnStack: safeInt(raw.addOnStack, DEFAULT_MONEY_CONFIG.addOnStack, 0, 100_000_000),
    tableFee: safeInt(raw.tableFee, DEFAULT_MONEY_CONFIG.tableFee, 0, 100_000_000),
    rebuyMaxLevel: safeInt(raw.rebuyMaxLevel, DEFAULT_MONEY_CONFIG.rebuyMaxLevel, 0, 100),
    payoutMode,
    payoutPercentages: pcts.length > 0 ? pcts : [...DEFAULT_MONEY_CONFIG.payoutPercentages],
    manualPayouts:
      manualPayouts.length > 0 ? manualPayouts : [...DEFAULT_MONEY_CONFIG.manualPayouts],
  };
}

function sanitizeSavedTournaments(raw: unknown): SavedTournament[] {
  if (!Array.isArray(raw)) return [];
  const clean: SavedTournament[] = [];
  for (let i = 0; i < Math.min(raw.length, 50); i++) {
    const item = raw[i];
    if (!isPlainRecord(item) || !Array.isArray(item.levels)) continue;
    const levels = item.levels
      .slice(0, 100)
      .map((lvl, idx) => sanitizeLevel(lvl, idx))
      .filter((lvl): lvl is BlindLevel => lvl !== null);
    if (levels.length === 0) continue;

    const anteMode: AnteMode =
      typeof item.anteMode === 'string' && VALID_ANTE_MODES.has(item.anteMode as AnteMode)
        ? (item.anteMode as AnteMode)
        : DEFAULT_SETTINGS.anteMode;

    clean.push({
      id: safeString(item.id, `st-${i}`, 80),
      name: safeString(item.name, `Torneo ${i + 1}`, 120),
      scheduleNote: typeof item.scheduleNote === 'string' ? item.scheduleNote.trim().slice(0, 80) : '',
      presetName: safeString(item.presetName, 'Personalizado', 80),
      levels,
      anteMode,
      startingStack: safeInt(item.startingStack, DEFAULT_TABLE_STATS.startingStack, 100, 100_000_000),
      moneyConfig: sanitizeMoneyConfig(item.moneyConfig),
      leagueId: typeof item.leagueId === 'string' ? item.leagueId.slice(0, 80) : null,
      isFavorite: Boolean(item.isFavorite),
      updatedAt: safeString(item.updatedAt, new Date().toISOString(), 40),
    });
  }
  return clean;
}

function sanitizeChips(raw: unknown): ChipDefinition[] {
  const fallback = DEFAULT_CHIPS.map((c) => ({ ...c }));
  if (!Array.isArray(raw)) return fallback;
  const clean: ChipDefinition[] = [];
  for (let i = 0; i < Math.min(raw.length, 20); i++) {
    const item = raw[i];
    if (!isPlainRecord(item)) continue;
    clean.push({
      id: safeString(item.id, `chip-${i}`, 60),
      value: safeInt(item.value, 25, 1, 100_000_000),
      color: safeColor(item.color, '#DC2626'),
      accentColor: safeColor(item.accentColor, '#FCA5A5'),
      name: safeString(item.name, 'Ficha', 40),
    });
  }
  return clean.length > 0 ? clean : fallback;
}

function sanitizePlayerDatabase(raw: unknown): PlayerProfile[] {
  if (!Array.isArray(raw)) return [];
  const clean: PlayerProfile[] = [];
  for (let i = 0; i < Math.min(raw.length, 500); i++) {
    const item = raw[i];
    if (!isPlainRecord(item)) continue;
    const name = safeString(item.name, '', 80);
    if (!name) continue;
    clean.push({
      id: safeString(item.id, `pl-${i}`, 80),
      name,
    });
  }
  return clean;
}

function sanitizeActivePlayers(raw: unknown): ActivePlayerEntry[] {
  if (!Array.isArray(raw)) return [];
  const clean: ActivePlayerEntry[] = [];
  for (let i = 0; i < Math.min(raw.length, 500); i++) {
    const item = raw[i];
    if (!isPlainRecord(item)) continue;
    const name = safeString(item.name, '', 80);
    if (!name) continue;
    clean.push({
      id: safeString(item.id, `ap-${i}`, 80),
      playerId: safeString(item.playerId, `pl-${i}`, 80),
      name,
      rebuys: safeInt(item.rebuys, 0, 0, 100),
      addOn: Boolean(item.addOn),
      knockouts: safeInt(item.knockouts, 0, 0, 500),
      eliminatedOrder:
        typeof item.eliminatedOrder === 'number' && Number.isFinite(item.eliminatedOrder)
          ? safeInt(item.eliminatedOrder, 1, 1, 1000)
          : null,
      seatNumber:
        typeof item.seatNumber === 'number' && Number.isFinite(item.seatNumber)
          ? safeInt(item.seatNumber, 1, 1, 100)
          : null,
      tableNumber:
        typeof item.tableNumber === 'number' && Number.isFinite(item.tableNumber)
          ? safeInt(item.tableNumber, 1, 1, 100)
          : null,
    });
  }
  return clean;
}

function sanitizeCompletedGames(raw: unknown): CompletedGame[] {
  if (!Array.isArray(raw)) return [];
  const clean: CompletedGame[] = [];
  for (let i = 0; i < Math.min(raw.length, 1000); i++) {
    const item = raw[i];
    if (!isPlainRecord(item) || !Array.isArray(item.results)) continue;
    const results: GameResultRecord[] = [];
    for (let j = 0; j < Math.min(item.results.length, 500); j++) {
      const r = item.results[j];
      if (!isPlainRecord(r)) continue;
      results.push({
        playerId: safeString(r.playerId, `pl-${j}`, 80),
        name: safeString(r.name, `Jugador ${j + 1}`, 80),
        position: safeInt(r.position, j + 1, 1, 1000),
        prize: safeInt(r.prize, 0, 0, 1_000_000_000),
        cost: safeInt(r.cost, 0, 0, 1_000_000_000),
        knockouts: safeInt(r.knockouts, 0, 0, 500),
        points: safeInt(r.points, 0, 0, 100_000),
      });
    }
    clean.push({
      id: safeString(item.id, `game-${i}`, 80),
      dateIso: safeString(item.dateIso, new Date().toISOString(), 40),
      title: safeString(item.title, 'Partida guardada', 120),
      presetName: safeString(item.presetName, 'Normal', 80),
      leagueId: typeof item.leagueId === 'string' ? item.leagueId.slice(0, 80) : null,
      buyIn: safeInt(item.buyIn, 0, 0, 100_000_000),
      prizePool: safeInt(item.prizePool, 0, 0, 1_000_000_000),
      entries: safeInt(item.entries, results.length, 0, 1000),
      rebuys: safeInt(item.rebuys, 0, 0, 5000),
      addOns: safeInt(item.addOns, 0, 0, 5000),
      results,
    });
  }
  return clean;
}

function sanitizeLeagues(raw: unknown): LeagueSeason[] {
  const fallback = [{ ...DEFAULT_LEAGUE }];
  if (!Array.isArray(raw)) return fallback;
  const clean: LeagueSeason[] = [];
  for (let i = 0; i < Math.min(raw.length, 50); i++) {
    const item = raw[i];
    if (!isPlainRecord(item)) continue;
    const pts = Array.isArray(item.pointsByPosition)
      ? item.pointsByPosition.slice(0, 20).map((n) => safeInt(n, 0, 0, 10_000))
      : [...DEFAULT_LEAGUE.pointsByPosition];
    clean.push({
      id: safeString(item.id, `league-${i}`, 80),
      name: safeString(item.name, 'Liga de Póker', 80),
      seasonLabel: safeString(item.seasonLabel, 'Temporada 1', 80),
      pointsByPosition: pts.length > 0 ? pts : [...DEFAULT_LEAGUE.pointsByPosition],
      pointsPerKO: safeInt(item.pointsPerKO, DEFAULT_LEAGUE.pointsPerKO, 0, 500),
    });
  }
  return clean.length > 0 ? clean : fallback;
}

export function sanitizePersistedState(raw: unknown): PersistedPokerState | null {
  if (!isPlainRecord(raw)) return null;
  if (!Array.isArray(raw.presets) || raw.presets.length === 0) return null;

  const presets = sanitizePresets(raw.presets);
  const requestedPresetId = typeof raw.activePresetId === 'string' ? raw.activePresetId : '';
  const activePreset = presets.find((p) => p.id === requestedPresetId) || presets[0];
  const safeLevelIndex = safeInt(
    raw.currentLevelIndex,
    0,
    0,
    Math.max(0, activePreset.levels.length - 1)
  );
  const activeLevel = activePreset.levels[safeLevelIndex];
  const defaultSec = (activeLevel?.durationMinutes ?? 20) * 60;
  const secondsRemaining = safeInt(raw.secondsRemaining, defaultSec, 0, 86_400);
  const totalElapsedSeconds = safeInt(raw.totalElapsedSeconds, 0, 0, 86_400_000);

  const leagues = sanitizeLeagues(raw.leagues);
  const activeLeagueId =
    raw.activeLeagueId === null
      ? null
      : typeof raw.activeLeagueId === 'string' &&
          leagues.some((l) => l.id === raw.activeLeagueId)
        ? raw.activeLeagueId
        : leagues[0].id;

  const savedTournaments = sanitizeSavedTournaments(raw.savedTournaments);
  const activeSavedTournamentId =
    typeof raw.activeSavedTournamentId === 'string' &&
    savedTournaments.some((t) => t.id === raw.activeSavedTournamentId)
      ? raw.activeSavedTournamentId
      : null;

  return {
    tournamentTitle: safeString(raw.tournamentTitle, 'Póker entre Amigos', 120),
    presets,
    activePresetId: activePreset.id,
    savedTournaments,
    activeSavedTournamentId,
    currentLevelIndex: safeLevelIndex,
    secondsRemaining,
    totalElapsedSeconds,
    settings: sanitizeSettings(raw.settings),
    tableStats: sanitizeTableStats(raw.tableStats),
    moneyConfig: sanitizeMoneyConfig(raw.moneyConfig),
    chips: sanitizeChips(raw.chips),
    playerDatabase: sanitizePlayerDatabase(raw.playerDatabase),
    activePlayers: sanitizeActivePlayers(raw.activePlayers),
    completedGames: sanitizeCompletedGames(raw.completedGames),
    leagues,
    activeLeagueId,
  };
}
