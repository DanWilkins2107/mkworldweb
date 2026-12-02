import { onValue, ref, remove, set } from "firebase/database";
import { useEffect, useState } from "react";
import { database } from "../firebase";

export type WeekTimes = Record<string, number>;
export type AllTimes = Record<string, WeekTimes>;

const TIMES_PATH = "times";
const MAX_MS = 1_800_000;

export function subscribeToTimes(
  callback: (t: AllTimes) => void,
): () => void {
  const timesRef = ref(database, TIMES_PATH);
  const unsubscribe = onValue(timesRef, (snapshot) => {
    const value = snapshot.val() as AllTimes | null;
    if (!value) {
      callback({});
      return;
    }
    const out: AllTimes = {};
    for (const [week, weekVal] of Object.entries(value)) {
      if (!weekVal) continue;
      const cleaned: WeekTimes = {};
      for (const [pid, ms] of Object.entries(weekVal)) {
        if (typeof ms === "number") cleaned[pid] = ms;
      }
      out[week] = cleaned;
    }
    callback(out);
  });
  return unsubscribe;
}

export function useTimes(): AllTimes | null {
  const [times, setTimes] = useState<AllTimes | null>(null);
  useEffect(() => {
    const unsubscribe = subscribeToTimes(setTimes);
    return unsubscribe;
  }, []);
  return times;
}

export async function setTime(
  week: number,
  playerId: string,
  ms: number,
): Promise<void> {
  if (!Number.isInteger(ms) || ms < 1 || ms > MAX_MS) {
    throw new Error(`Time must be an integer between 1 and ${MAX_MS} ms.`);
  }
  await set(ref(database, `${TIMES_PATH}/${week}/${playerId}`), ms);
}

export async function deleteTime(
  week: number,
  playerId: string,
): Promise<void> {
  await remove(ref(database, `${TIMES_PATH}/${week}/${playerId}`));
}

export async function clearAllTimes(): Promise<void> {
  await remove(ref(database, TIMES_PATH));
}

export function formatTime(ms: number): string {
  const totalMs = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(totalMs / 60_000);
  const seconds = Math.floor((totalMs % 60_000) / 1000);
  const millis = totalMs % 1000;
  const ss = seconds.toString().padStart(2, "0");
  const ttt = millis.toString().padStart(3, "0");
  return `${minutes}:${ss}.${ttt}`;
}

export type ParseResult = { ok: true; ms: number } | { ok: false; error: string };

const ERR = "Time must be M:SS.TTT, e.g. 2:34.567";

export function parseMaskedTime(masked: string): ParseResult {
  const match = /^(\d+):(\d{2})\.(\d{3})$/.exec(masked);
  if (!match) return { ok: false, error: ERR };
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const millis = Number(match[3]);
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || !Number.isFinite(millis)) {
    return { ok: false, error: ERR };
  }
  if (seconds >= 60) return { ok: false, error: ERR };
  const ms = minutes * 60_000 + seconds * 1000 + millis;
  if (ms <= 0 || ms > MAX_MS) {
    return { ok: false, error: ERR };
  }
  return { ok: true, ms };
}

export const MKWII_POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0] as const;

export type WeekRow = {
  playerId: string;
  ms: number;
  rank: number;
  points: number;
};

function pointsForRank(rank: number): number {
  const idx = rank - 1;
  if (idx < 0) return 0;
  if (idx >= MKWII_POINTS.length) return 0;
  return MKWII_POINTS[idx];
}

export function computeWeekRanking(
  weekTimes: WeekTimes,
  validIds?: Set<string>,
): WeekRow[] {
  const entries = Object.entries(weekTimes)
    .filter(([pid, ms]) =>
      typeof ms === "number" && (!validIds || validIds.has(pid)),
    )
    .sort((a, b) => {
      if (a[1] !== b[1]) return a[1] - b[1];
      return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
    });

  const rows: WeekRow[] = [];
  let lastMs: number | null = null;
  let lastRank = 0;
  for (let i = 0; i < entries.length; i++) {
    const [playerId, ms] = entries[i];
    const rank = lastMs !== null && ms === lastMs ? lastRank : i + 1;
    rows.push({ playerId, ms, rank, points: pointsForRank(rank) });
    lastMs = ms;
    lastRank = rank;
  }
  return rows;
}

export function computeOverallStandings(
  times: AllTimes,
  playerIds: string[],
): { playerId: string; totalPoints: number; weeksPlayed: number; rank: number }[] {
  const totals = new Map<string, { totalPoints: number; weeksPlayed: number }>();
  for (const pid of playerIds) {
    totals.set(pid, { totalPoints: 0, weeksPlayed: 0 });
  }

  const validIds = new Set(playerIds);
  for (const weekTimes of Object.values(times)) {
    if (!weekTimes) continue;
    const rows = computeWeekRanking(weekTimes, validIds);
    for (const row of rows) {
      const cur = totals.get(row.playerId);
      if (!cur) continue; // unreachable now thanks to validIds, but keep defensive
      cur.totalPoints += row.points;
      cur.weeksPlayed += 1;
    }
  }

  const sorted = Array.from(totals.entries())
    .map(([playerId, v]) => ({ playerId, ...v }))
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0;
    });

  let lastPts: number | null = null;
  let lastRank = 0;
  return sorted.map((row, i) => {
    const rank = lastPts !== null && row.totalPoints === lastPts ? lastRank : i + 1;
    lastPts = row.totalPoints;
    lastRank = rank;
    return { ...row, rank };
  });
}

export function getCompletedWeeks(
  times: AllTimes,
  playerIds: string[],
): number[] {
  if (playerIds.length === 0) return [];
  const completed: number[] = [];
  for (let w = 1; w <= 30; w++) {
    const weekTimes = times[String(w)];
    if (!weekTimes) continue;
    if (playerIds.every((id) => weekTimes[id] !== undefined)) {
      completed.push(w);
    }
  }
  return completed;
}

// True if `ms` is the outright or joint fastest against everyone else's times.
export function isFastest(ms: number, others: (number | undefined)[]): boolean {
  return others.every((o) => o === undefined || ms <= o);
}
