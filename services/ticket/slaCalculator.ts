import type { SupabaseClient } from "@supabase/supabase-js";
import type { TicketPriority } from "@/types/domain";

const BUSINESS_START_HOUR = 8;
const BUSINESS_END_HOUR = 18;

/**
 * Soma `minutes` minutos úteis (seg-sex, 08h-18h, excluindo feriados
 * cadastrados em business_calendar) a partir de `start`.
 * Prioridade CRÍTICA conta 24/7 (decisão a confirmar — ver seção "Decisões
 * pendentes" da especificação; por ora tratada como 24/7 neste código).
 */
export async function addBusinessMinutes(
  supabase: SupabaseClient,
  start: Date,
  minutes: number,
  priority: TicketPriority
): Promise<Date> {
  if (priority === "CRITICA") {
    return new Date(start.getTime() + minutes * 60_000);
  }

  const { data: holidaysRows } = await supabase
    .from("business_calendar")
    .select("holiday_date");
  const holidays = new Set((holidaysRows ?? []).map((h: any) => h.holiday_date));

  let cursor = new Date(start);
  let remaining = minutes;

  // avança até estar dentro do horário comercial
  cursor = clampToBusinessWindow(cursor, holidays);

  while (remaining > 0) {
    const endOfDay = new Date(cursor);
    endOfDay.setHours(BUSINESS_END_HOUR, 0, 0, 0);

    const minutesLeftToday = Math.floor(
      (endOfDay.getTime() - cursor.getTime()) / 60_000
    );

    if (remaining <= minutesLeftToday) {
      cursor = new Date(cursor.getTime() + remaining * 60_000);
      remaining = 0;
    } else {
      remaining -= minutesLeftToday;
      cursor.setDate(cursor.getDate() + 1);
      cursor.setHours(BUSINESS_START_HOUR, 0, 0, 0);
      cursor = clampToBusinessWindow(cursor, holidays);
    }
  }

  return cursor;
}

function clampToBusinessWindow(date: Date, holidays: Set<string>): Date {
  const d = new Date(date);
  // pula fins de semana e feriados
  while (isWeekend(d) || holidays.has(dateOnly(d))) {
    d.setDate(d.getDate() + 1);
    d.setHours(BUSINESS_START_HOUR, 0, 0, 0);
  }
  if (d.getHours() < BUSINESS_START_HOUR) {
    d.setHours(BUSINESS_START_HOUR, 0, 0, 0);
  } else if (d.getHours() >= BUSINESS_END_HOUR) {
    d.setDate(d.getDate() + 1);
    d.setHours(BUSINESS_START_HOUR, 0, 0, 0);
    return clampToBusinessWindow(d, holidays);
  }
  return d;
}

function isWeekend(d: Date) {
  const day = d.getDay();
  return day === 0 || day === 6;
}

function dateOnly(d: Date) {
  return d.toISOString().slice(0, 10);
}
