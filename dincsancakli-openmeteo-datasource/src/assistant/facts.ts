import { AssistantPlan, PlanPlace } from '../shared/assistant';
import { UvCategory, uvCategory } from '../shared/uv';
import { OpenMeteoLocation } from '../types';

export interface HourPoint {
  date: string; // YYYY-MM-DD, local (Europe/Istanbul)
  hour: number;
  uv: number | null;
}

/** Open-Meteo local time strings ("2026-12-13T14:00") are used as they are: no timezone arithmetic needed. */
export function hourPoints(loc: OpenMeteoLocation | undefined): HourPoint[] {
  const h = loc?.hourly;
  if (!h?.time || !h.uv_index) {
    return [];
  }
  return h.time.map((t, i) => ({
    date: t.slice(0, 10),
    hour: Number(t.slice(11, 13)),
    uv: typeof h.uv_index?.[i] === 'number' ? (h.uv_index![i] as number) : null,
  }));
}

export const DAY_LABELS = ['bugün', 'yarın', 'öbür gün'];

/** Today's date in Turkey. Turkey has been on permanent UTC+3 since 2016, so no DST handling is needed. */
export function istanbulDate(nowMs: number, dayOffset = 0): string {
  return new Date(nowMs + 3 * 3600_000 + dayOffset * 86400_000).toISOString().slice(0, 10);
}

export interface Facts {
  city: string;
  plate: number;
  date: string;
  dayLabel: string;
  startHour: number;
  endHour: number;
  noData: boolean;
  /** Non-null samples inside the window (uv rounded to 1 decimal). */
  samples: Array<{ hour: number; uv: number }>;
  minUv: number | null;
  maxUv: number | null;
  peakHour: number | null;
  category: UvCategory | null;
  /** First hour after which the rounded UV index stays below 3 (Low) for the rest of the day, if the day has higher values. */
  lowRiskFromHour: number | null;
  assumptions: string[];
  /** The named place, if the question was about one (Taksim, Uludağ...). */
  place?: PlanPlace;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export function buildFacts(plan: AssistantPlan, points: HourPoint[], nowMs: number): Facts {
  const date = istanbulDate(nowMs, plan.dayOffset);
  const day = points.filter((p) => p.date === date);
  const samples = day
    .filter((p) => p.hour >= plan.startHour && p.hour <= plan.endHour && p.uv !== null)
    .map((p) => ({ hour: p.hour, uv: r1(p.uv as number) }));

  const base = {
    city: plan.city,
    plate: plan.plate,
    date,
    dayLabel: DAY_LABELS[plan.dayOffset] ?? date,
    startHour: plan.startHour,
    endHour: plan.endHour,
    assumptions: plan.assumptions,
    ...(plan.place ? { place: plan.place } : {}),
  };
  if (samples.length === 0) {
    return { ...base, noData: true, samples, minUv: null, maxUv: null, peakHour: null, category: null, lowRiskFromHour: null };
  }
  const maxUv = Math.max(...samples.map((s) => s.uv));
  const minUv = Math.min(...samples.map((s) => s.uv));
  const peak = samples.find((s) => s.uv === maxUv)!;

  const risky = day.filter((p) => p.uv !== null && Math.round(p.uv) >= 3).map((p) => p.hour);
  let lowRiskFromHour: number | null = null;
  if (risky.length > 0) {
    const next = Math.max(...risky) + 1;
    const nextPoint = day.find((p) => p.hour === next);
    if (nextPoint && nextPoint.uv !== null && Math.round(nextPoint.uv) < 3) {
      lowRiskFromHour = next;
    }
  }
  return { ...base, noData: false, samples, minUv, maxUv, peakHour: peak.hour, category: uvCategory(maxUv), lowRiskFromHour };
}
