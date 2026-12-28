import { useEffect, useRef, useState } from 'react';
import { Clock, RotateCw, Volume2, VolumeX, X } from 'lucide-react';
import type { Language, Theme } from '../i18n/translations';
import {
  checkRouletteDailyStatus,
  consumeRouletteDailySpin,
} from '../services/authService';
import {
  canSpinRouletteToday,
  computeTryAgainSpinAngle,
  getRouletteDayKey,
  getSegmentIndexAtPointer,
  getTimeUntilNextRouletteSpin,
  ROULETTE_SEGMENTS,
  SEGMENT_ANGLE,
} from '../utils/roulette';
import { playTryAgainSound, playWheelTick } from '../utils/rouletteAudio';

const ROULETTE_STORAGE_KEY = 'salaty_roulette_last_spin_v1';

function readStoredLastSpinDay(): string | null {
  try {
    return localStorage.getItem(ROULETTE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredLastSpinDay(dayKey: string): void {
  try {
    localStorage.setItem(ROULETTE_STORAGE_KEY, dayKey);
  } catch {
    // Ignore storage quota errors
  }
}

interface RouletteModalProps {
  isOpen: boolean;
  lang: Language;
  theme: Theme;
  onClose: () => void;
}

const WHEEL_SIZE = 320;
const CENTER = WHEEL_SIZE / 2;
const OUTER_R = 148;
const TEXT_R = 96;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSlicePath(index: number): string {
  const start = index * SEGMENT_ANGLE;
  const end = start + SEGMENT_ANGLE;
  const p1 = polarToCartesian(CENTER, CENTER, OUTER_R, start);
  const p2 = polarToCartesian(CENTER, CENTER, OUTER_R, end);
  const largeArc = SEGMENT_ANGLE > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${OUTER_R} ${OUTER_R} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} Z`;
}

export function RouletteModal({ isOpen, lang, theme, onClose }: RouletteModalProps) {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hasSpunToday, setHasSpunToday] = useState(
    () => !canSpinRouletteToday(readStoredLastSpinDay()),
  );
  const [countdown, setCountdown] = useState(() => getTimeUntilNextRouletteSpin().formatted);
  const [resultText, setResultText] = useState<string | null>(null);
  const [pointerKick, setPointerKick] = useState(false);

  const rotationRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const kickTimerRef = useRef<number | null>(null);
  const lastSegIdxRef = useRef(getSegmentIndexAtPointer(0));
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (!isOpen) return;
    const todayKey = getRouletteDayKey();
    const localLocked = !canSpinRouletteToday(readStoredLastSpinDay());
    setHasSpunToday(localLocked);
    setCountdown(getTimeUntilNextRouletteSpin().formatted);

    let active = true;
    checkRouletteDailyStatus(todayKey).then((status) => {
      if (!active) return;
      if (!status.canSpin && status.lastSpinDayKey) {
        writeStoredLastSpinDay(status.lastSpinDayKey);
        setHasSpunToday(true);
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSpinning) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isSpinning, onClose]);

  useEffect(() => {
    if (!isOpen || !hasSpunToday) return;
    const timer = window.setInterval(() => {
      const next = getTimeUntilNextRouletteSpin();
      setCountdown(next.formatted);
      if (next.totalMs <= 0) {
        setHasSpunToday(false);
        setResultText(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, hasSpunToday]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (kickTimerRef.current !== null) window.clearTimeout(kickTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const isDark = theme === 'dark';

  const triggerPointerKick = () => {
    setPointerKick(true);
    if (kickTimerRef.current !== null) window.clearTimeout(kickTimerRef.current);
    kickTimerRef.current = window.setTimeout(() => setPointerKick(false), 65);
  };

  const handleSpin = async () => {
    if (isSpinning || hasSpunToday) return;
    const todayKey = getRouletteDayKey();

    if (!canSpinRouletteToday(readStoredLastSpinDay())) {
      setHasSpunToday(true);
      return;
    }

    // Reserve today's single spin on the server before launching animation
    const serverCheck = await consumeRouletteDailySpin(todayKey);
    if (!serverCheck.allowed) {
      writeStoredLastSpinDay(serverCheck.lastSpinDayKey || todayKey);
      setHasSpunToday(true);
      setResultText(
        lang === 'ar'
          ? 'لقد استخدمت محاولتك اليوم بالفعل. عد غداً للمحاولة مجدداً.'
          : 'You have already used today’s spin. Come back tomorrow.',
      );
      return;
    }

    writeStoredLastSpinDay(todayKey);

    const { targetRotationDeg } = computeTryAgainSpinAngle(rotationRef.current);
    const startAngle = rotationRef.current;
    const totalDelta = targetRotationDeg - startAngle;
    const durationMs = 5200;
    const startTime = performance.now();

    setIsSpinning(true);
    setResultText(null);
    lastSegIdxRef.current = getSegmentIndexAtPointer(startAngle);

    if (soundEnabledRef.current) {
      playWheelTick(0.95);
    }

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quartic ease-out for natural physical wheel deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const currentAngle = startAngle + totalDelta * eased;

      rotationRef.current = currentAngle;
      setRotationDeg(currentAngle);

      const segIdx = getSegmentIndexAtPointer(currentAngle);
      if (segIdx !== lastSegIdxRef.current) {
        lastSegIdxRef.current = segIdx;
        triggerPointerKick();
        if (soundEnabledRef.current) {
          // Intensity follows remaining velocity smoothly
          const speedIntensity = Math.pow(1 - t, 1.15);
          playWheelTick(speedIntensity);
        }
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        rotationRef.current = targetRotationDeg;
        setRotationDeg(targetRotationDeg);
        setIsSpinning(false);
        setHasSpunToday(true);
        setCountdown(getTimeUntilNextRouletteSpin().formatted);
        setResultText(
          lang === 'ar'
            ? 'النتيجة: حاول مرة أخرى — عد غداً لمحاولة جديدة!'
            : 'Result: Try Again — come back tomorrow for your next spin!',
        );
        if (soundEnabledRef.current) {
          playTryAgainSound();
        }
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roulette-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06071b]/45 dark:bg-[#050d10]/65 backdrop-blur-md animate-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSpinning) onClose();
      }}
    >
      <div className="relative w-full max-w-lg glass-modal rounded-3xl p-6 sm:p-7 space-y-5 animate-modal overflow-hidden">
        {/* Top bar controls */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="roulette-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#06071b] dark:text-[#e8f2f8]"
            >
              {lang === 'ar' ? 'عجلة الحظ والجوائز' : 'IQ Core Prize Wheel'}
            </h2>
            <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">
              {lang === 'ar'
                ? 'أدر العجلة واكتشف الجوائز التقنية المتاحة من IQ Core.'
                : 'Spin the wheel to try for featured tech rewards from IQ Core.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={
                soundEnabled
                  ? lang === 'ar'
                    ? 'كتم صوت العجلة'
                    : 'Mute wheel sound'
                  : lang === 'ar'
                    ? 'تفعيل صوت العجلة'
                    : 'Enable wheel sound'
              }
              className="w-9 h-9 rounded-full glass-control flex items-center justify-center text-[#06071b] dark:text-[#e8f2f8] hover:brightness-95 cursor-pointer transition-all"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#333bd5] dark:text-[#96c8e0]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#5c5f80] dark:text-[#9bb5c4]" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isSpinning}
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              className="w-9 h-9 rounded-full glass-control flex items-center justify-center text-[#06071b] dark:text-[#e8f2f8] hover:brightness-95 disabled:opacity-45 cursor-pointer transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Wheel Stage */}
        <div className="relative flex flex-col items-center justify-center pt-3 pb-1">
          {/* Top Pointer */}
          <div
            aria-hidden="true"
            className="absolute top-0 z-20 transition-transform duration-75 ease-out origin-top"
            style={{
              transform: pointerKick ? 'rotate(-16deg)' : 'rotate(0deg)',
            }}
          >
            <svg width="32" height="34" viewBox="0 0 32 34" fill="none">
              <path
                d="M16 32L4 8C3.2 6.3 4.4 4 6.4 4H25.6C27.6 4 28.8 6.3 28 8L16 32Z"
                fill={isDark ? '#96c8e0' : '#dd5b9f'}
                stroke={isDark ? '#050d10' : '#f9fafe'}
                strokeWidth="2.5"
              />
              <circle cx="16" cy="9" r="3" fill={isDark ? '#050d10' : '#f9fafe'} />
            </svg>
          </div>

          {/* Outer Glass Ring */}
          <div className="relative rounded-full p-2.5 bg-white/35 dark:bg-[#0c181e]/55 border border-white/70 dark:border-[#96c8e0]/25 backdrop-blur-md shadow-[0_16px_44px_-16px_rgba(51,59,213,0.35)] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.75)]">
            <div
              data-testid="roulette-wheel"
              className="will-change-transform rounded-full"
              style={{
                width: WHEEL_SIZE,
                height: WHEEL_SIZE,
                maxWidth: '72vw',
                maxHeight: '72vw',
                transform: `rotate(${rotationDeg}deg)`,
              }}
            >
              <svg
                viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
                className="w-full h-full block"
                role="img"
                aria-label={lang === 'ar' ? 'عجلة الجوائز' : 'Prize wheel'}
              >
                {/* Outer metallic/glass rim */}
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={OUTER_R + 6}
                  fill={isDark ? 'rgba(150,200,224,0.18)' : 'rgba(51,59,213,0.14)'}
                />

                {ROULETTE_SEGMENTS.map((seg, idx) => {
                  const midAngle = idx * SEGMENT_ANGLE + SEGMENT_ANGLE / 2;
                  const textPos = polarToCartesian(CENTER, CENTER, TEXT_R, midAngle);
                  const fill = isDark ? seg.colorDark : seg.colorLight;
                  const textFill = isDark ? seg.textDark : seg.textLight;
                  const label = lang === 'ar' ? seg.shortAr : seg.shortEn;

                  return (
                    <g key={seg.id}>
                      <path
                        d={buildSlicePath(idx)}
                        fill={fill}
                        stroke={isDark ? 'rgba(150,200,224,0.28)' : 'rgba(255,255,255,0.85)'}
                        strokeWidth="1.5"
                      />
                      <text
                        x={textPos.x}
                        y={textPos.y}
                        fill={textFill}
                        fontSize={lang === 'ar' ? '12.5' : '11.5'}
                        fontWeight={seg.kind === 'prize' ? '700' : '600'}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midAngle - 90}, ${textPos.x}, ${textPos.y})`}
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {/* Rim Pegs */}
                {ROULETTE_SEGMENTS.map((seg, idx) => {
                  const pegPos = polarToCartesian(CENTER, CENTER, OUTER_R, idx * SEGMENT_ANGLE);
                  return (
                    <circle
                      key={`peg-${seg.id}`}
                      cx={pegPos.x}
                      cy={pegPos.y}
                      r="4"
                      fill={isDark ? '#e8f2f8' : '#f9fafe'}
                      stroke={isDark ? '#462888' : '#333bd5'}
                      strokeWidth="1.5"
                    />
                  );
                })}

                {/* Center Hub */}
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r="26"
                  fill={isDark ? '#081216' : '#f9fafe'}
                  stroke={isDark ? '#96c8e0' : '#333bd5'}
                  strokeWidth="2.5"
                />
                <text
                  x={CENTER}
                  y={CENTER + 0.5}
                  fill={isDark ? '#96c8e0' : '#333bd5'}
                  fontSize="10.5"
                  fontWeight="700"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  IQ
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Result message */}
        <div className="min-h-[44px] flex flex-col items-center justify-center text-center gap-1">
          {resultText ? (
            <p
              data-testid="roulette-result"
              className="text-sm font-semibold text-[#b5387b] dark:text-[#c894ec] animate-enter"
            >
              {resultText}
            </p>
          ) : hasSpunToday ? (
            <p
              data-testid="roulette-daily-locked"
              className="text-sm font-semibold text-[#3e405e] dark:text-[#c894ec]"
            >
              {lang === 'ar'
                ? 'لقد استخدمت محاولتك اليومية — عد غداً لتدوير العجلة مجدداً.'
                : 'Daily spin used — come back tomorrow for another try.'}
            </p>
          ) : (
            <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4]">
              {lang === 'ar'
                ? 'محاولة واحدة مجانية يومياً · بلايستيشن 5 · لابتوب ألعاب · ستيم ديك · لينوفو ليجن'
                : '1 free spin per day · PlayStation 5 · Gaming Laptop · Steam Deck · Lenovo Legion'}
            </p>
          )}
        </div>

        {/* Primary Action */}
        <div className="flex flex-col items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleSpin}
            disabled={isSpinning || hasSpunToday}
            data-testid="roulette-spin-btn"
            className="inline-flex items-center justify-center gap-2 min-w-[210px] h-11 px-7 rounded-full btn-gradient text-sm font-semibold active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer transition-all"
          >
            {hasSpunToday && !isSpinning ? (
              <Clock className="w-4 h-4" />
            ) : (
              <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
            )}
            <span>
              {isSpinning
                ? lang === 'ar'
                  ? 'جاري التدوير...'
                  : 'Spinning...'
                : hasSpunToday
                  ? lang === 'ar'
                    ? 'متاح غداً'
                    : 'Available Tomorrow'
                  : lang === 'ar'
                    ? 'تدوير العجلة'
                    : 'Spin Wheel'}
            </span>
          </button>

          {hasSpunToday && !isSpinning ? (
            <p
              data-testid="roulette-countdown"
              className="text-center text-xs text-[#5c5f80] dark:text-[#9bb5c4] tabular-nums"
            >
              {lang === 'ar' ? 'الوقت المتبقي للمحاولة القادمة: ' : 'Next spin in: '}
              <span dir="ltr" className="font-mono font-semibold text-[#333bd5] dark:text-[#96c8e0]">
                {countdown}
              </span>
            </p>
          ) : (
            <p className="text-center text-[11px] text-[#5c5f80] dark:text-[#9bb5c4]">
              {lang === 'ar'
                ? 'ملاحظة: العجلة متاحة مرة واحدة فقط في اليوم لكل جهاز.'
                : 'Note: Limited to one spin per day per device.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
