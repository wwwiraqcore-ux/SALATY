export interface RouletteSegment {
  id: string;
  labelAr: string;
  labelEn: string;
  shortAr: string;
  shortEn: string;
  kind: 'prize' | 'tryAgain';
  colorLight: string;
  colorDark: string;
  textLight: string;
  textDark: string;
}

export const ROULETTE_SEGMENTS: RouletteSegment[] = [
  {
    id: 'try-1',
    labelAr: 'حاول مرة أخرى',
    labelEn: 'Try Again',
    shortAr: 'حاول مجدداً',
    shortEn: 'Try Again',
    kind: 'tryAgain',
    colorLight: '#e3e6f7',
    colorDark: '#12222a',
    textLight: '#282a45',
    textDark: '#d8e9f2',
  },
  {
    id: 'ps5',
    labelAr: 'بلايستيشن 5',
    labelEn: 'PlayStation 5',
    shortAr: 'بلايستيشن 5',
    shortEn: 'PS5',
    kind: 'prize',
    colorLight: '#333bd5',
    colorDark: '#462888',
    textLight: '#f9fafe',
    textDark: '#e8f2f8',
  },
  {
    id: 'try-2',
    labelAr: 'حاول مرة أخرى',
    labelEn: 'Try Again',
    shortAr: 'حاول مجدداً',
    shortEn: 'Try Again',
    kind: 'tryAgain',
    colorLight: '#eef0fb',
    colorDark: '#0d1b22',
    textLight: '#282a45',
    textDark: '#d8e9f2',
  },
  {
    id: 'gaming-laptop',
    labelAr: 'لابتوب ألعاب',
    labelEn: 'Gaming Laptop',
    shortAr: 'لابتوب ألعاب',
    shortEn: 'Laptop',
    kind: 'prize',
    colorLight: '#5b32c4',
    colorDark: '#6d36a8',
    textLight: '#f9fafe',
    textDark: '#e8f2f8',
  },
  {
    id: 'try-3',
    labelAr: 'حاول مرة أخرى',
    labelEn: 'Try Again',
    shortAr: 'حاول مجدداً',
    shortEn: 'Try Again',
    kind: 'tryAgain',
    colorLight: '#e3e6f7',
    colorDark: '#12222a',
    textLight: '#282a45',
    textDark: '#d8e9f2',
  },
  {
    id: 'steam-deck',
    labelAr: 'ستيم ديك',
    labelEn: 'Steam Deck',
    shortAr: 'ستيم ديك',
    shortEn: 'Steam Deck',
    kind: 'prize',
    colorLight: '#b5387b',
    colorDark: '#8a43b8',
    textLight: '#f9fafe',
    textDark: '#e8f2f8',
  },
  {
    id: 'try-4',
    labelAr: 'حاول مرة أخرى',
    labelEn: 'Try Again',
    shortAr: 'حاول مجدداً',
    shortEn: 'Try Again',
    kind: 'tryAgain',
    colorLight: '#eef0fb',
    colorDark: '#0d1b22',
    textLight: '#282a45',
    textDark: '#d8e9f2',
  },
  {
    id: 'lenovo-legion',
    labelAr: 'لينوفو ليجن',
    labelEn: 'Lenovo Legion',
    shortAr: 'لينوفو ليجن',
    shortEn: 'Legion',
    kind: 'prize',
    colorLight: '#262db0',
    colorDark: '#2f6a87',
    textLight: '#f9fafe',
    textDark: '#e8f2f8',
  },
];

export const SEGMENT_ANGLE = 360 / ROULETTE_SEGMENTS.length;

export function getTryAgainIndices(): number[] {
  return ROULETTE_SEGMENTS.reduce<number[]>((acc, seg, idx) => {
    if (seg.kind === 'tryAgain') acc.push(idx);
    return acc;
  }, []);
}

export function getSegmentIndexAtPointer(rotationDeg: number): number {
  const normalized = ((rotationDeg % 360) + 360) % 360;
  const wheelAngleAtTop = (360 - normalized) % 360;
  return Math.floor(wheelAngleAtTop / SEGMENT_ANGLE) % ROULETTE_SEGMENTS.length;
}

export function getSegmentAtPointer(rotationDeg: number): RouletteSegment {
  return ROULETTE_SEGMENTS[getSegmentIndexAtPointer(rotationDeg)];
}

/**
 * Always computes a forward clockwise spin angle that lands strictly inside
 * a "Try Again" segment, safely away from neighboring prize borders.
 */
export function computeTryAgainSpinAngle(
  currentRotationDeg: number,
  rand: () => number = Math.random,
): { targetRotationDeg: number; targetSegment: RouletteSegment; segmentIndex: number } {
  const tryAgainIndices = getTryAgainIndices();
  const picked = Math.min(
    tryAgainIndices.length - 1,
    Math.floor(rand() * tryAgainIndices.length),
  );
  const segmentIndex = tryAgainIndices[picked];

  // Keep pointer at least 10 degrees inside the segment away from prize borders
  const marginDeg = 10;
  const innerSpan = SEGMENT_ANGLE - marginDeg * 2;
  const offsetDeg = marginDeg + rand() * innerSpan;
  const targetWheelAngle = segmentIndex * SEGMENT_ANGLE + offsetDeg;
  const desiredMod = (360 - (targetWheelAngle % 360)) % 360;

  const currentMod = ((currentRotationDeg % 360) + 360) % 360;
  const deltaMod = (desiredMod - currentMod + 360) % 360;
  const extraFullTurns = 6 + Math.floor(rand() * 3); // 6, 7, or 8 full spins
  const targetRotationDeg = currentRotationDeg + extraFullTurns * 360 + deltaMod;

  return {
    targetRotationDeg,
    targetSegment: ROULETTE_SEGMENTS[segmentIndex],
    segmentIndex,
  };
}

export function getRouletteDayKey(nowMs: number = Date.now()): string {
  const date = new Date(nowMs);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function canSpinRouletteToday(
  lastSpinDayKey: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!lastSpinDayKey) return true;
  return lastSpinDayKey !== getRouletteDayKey(nowMs);
}

export function getTimeUntilNextRouletteSpin(nowMs: number = Date.now()): {
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  formatted: string;
} {
  const now = new Date(nowMs);
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const totalMs = Math.max(0, nextMidnight.getTime() - nowMs);
  const totalSec = Math.floor(totalMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const formatted = [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
  return { hours, minutes, seconds, totalMs, formatted };
}

