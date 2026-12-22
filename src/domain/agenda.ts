/**
 * Agenda: a semana na tela e a agenda do semestre que vai para o Google.
 *
 * O site é o rascunho: mexer na grade ou na rotina não muda o Google Agenda.
 * Só `googleEvents` + o botão de publicar levam a agenda para lá.
 */
import { allDates, DATE_LABEL } from './concursos';
import { currentSem } from './routine';
import { prazosOf, reminderMinutes, semPrazos } from './prazos';
import { info, routineSlots, semItems, toMin } from './rules';
import { ROUTINE_LABEL, type RoutineType, type State, type Weekday } from './types';

export const TZ = 'America/Sao_Paulo';
const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const p2 = (n: number) => String(n).padStart(2, '0');

/* ---------- datas (YYYY-MM-DD, sem fuso: meio-dia evita pulo de dia) ---------- */
const parse = (d: string) => new Date(d + 'T12:00:00');
export const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const addDays = (d: string, n: number) => { const x = parse(d); x.setDate(x.getDate() + n); return ymd(x); };
export const weekdayOf = (d: string) => parse(d).getDay() as Weekday;
/** Segunda-feira da semana de `d`. */
export const weekStart = (d: string) => addDays(d, -((weekdayOf(d) + 6) % 7));

const MES = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
/** "8 a 14 de dez. de 2026" · "29 de dez. a 4 de jan. de 2027". */
export function weekLabel(monday: string): string {
  const a = parse(monday), b = parse(addDays(monday, 6));
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} a ${b.getDate()} de ${MES[b.getMonth()]} de ${b.getFullYear()}`;
  const ya = a.getFullYear() !== b.getFullYear() ? ` de ${a.getFullYear()}` : '';
  return `${a.getDate()} de ${MES[a.getMonth()]}${ya} a ${b.getDate()} de ${MES[b.getMonth()]} de ${b.getFullYear()}`;
}

/** Semestre cujas aulas valem em `date`: o que tem datas cobrindo o dia; sem datas, o semestre atual. */
export function semesterOn(S: State, date: string): string | null {
  const withDates = Object.keys(S.cal).filter((s) => S.cal[s].ini && S.cal[s].fim);
  const hit = withDates.find((s) => S.cal[s].ini! <= date && date <= S.cal[s].fim!);
  if (hit) return hit;
  const cur = currentSem(S);
  return S.cal[cur]?.ini && S.cal[cur]?.fim ? null : cur; // tem datas e o dia está fora: férias
}

/* ---------- semana na tela ---------- */
export interface WeekItem {
  key: string; date: string; d: Weekday; i: number; f: number;
  label: string; sub?: string; title: string;
  src: 'aula' | 'rotina'; g?: number; rt?: RoutineType;
}
export interface DayItem { key: string; date: string; label: string; src: 'tarefa' | 'prova' | 'concurso'; done?: boolean }
export interface WeekView { monday: string; dates: string[]; timed: WeekItem[]; allDay: DayItem[]; sems: string[]; undated: boolean }

export function weekView(S: State, monday: string): WeekView {
  const dates = Array.from({ length: 7 }, (_, k) => addDays(monday, k));
  const timed: WeekItem[] = [], allDay: DayItem[] = [], sems = new Set<string>();
  let undated = false;
  for (const date of dates) {
    const d = weekdayOf(date);
    const sem = semesterOn(S, date);
    if (sem) {
      sems.add(sem);
      if (!(S.cal[sem]?.ini && S.cal[sem]?.fim)) undated = true;
      for (const a of semItems(S, sem)) (a.h || []).forEach((h, k) => {
        if (h.d !== d) return;
        const t = info(a);
        timed.push({ key: `a${a.id}-${k}-${date}`, date, d, i: toMin(h.i), f: toMin(h.f), label: a.c, sub: `${h.i}–${h.f}`,
          title: `${a.c} ${t.t} · ${h.i}–${h.f}${a.campus ? ' · ' + a.campus : ''}`, src: 'aula', g: t.g });
      });
    }
    // Rotina vale sempre (trabalho e turnos não param nas férias). Pedaço depois da meia-noite já vem no dia seguinte.
    routineSlots(S.rot).forEach((x, k) => {
      if (x.d !== d) return;
      timed.push({ key: `r${x.b.id}-${k}-${date}`, date, d, i: x.i, f: x.f, label: x.b.n, sub: `${x.b.i}–${x.b.f}`,
        title: `${x.b.n} · ${ROUTINE_LABEL[x.b.t]} · ${x.b.i}–${x.b.f}${x.b.l ? ' · ' + x.b.l : ''}`, src: 'rotina', rt: x.b.t });
    });
  }
  const inWeek = (x: string) => x >= dates[0] && x <= dates[6];
  for (const p of prazosOf(S.at)) if (inWeek(p.date)) {
    allDay.push({ key: p.key, date: p.date, label: `${p.c}: ${p.label}${p.hr ? ' ' + p.hr : ''}`, src: p.kind === 'prova' ? 'prova' : 'tarefa', done: p.done });
  }
  for (const x of allDates(S, monday)) if (inWeek(x.date)) {
    const name = [x.c.org, x.c.cargo].filter(Boolean).join(' · ') || 'Concurso';
    allDay.push({ key: `c${x.c.id}-${x.k}`, date: x.date, label: `${x.label}: ${name}`, src: 'concurso' });
  }
  allDay.sort((a, b) => a.date.localeCompare(b.date));
  return { monday, dates, timed, allDay, sems: [...sems], undated };
}

/* ---------- agenda do semestre para o Google ---------- */
type GDate = { dateTime: string; timeZone: string } | { date: string };
export interface GReminders { useDefault: false; overrides: { method: 'popup'; minutes: number }[] }
export interface GEvent { summary: string; start: GDate; end: GDate; recurrence?: string[]; location?: string; description?: string; reminders?: GReminders }
const reminders = (mins: number[]): { reminders?: GReminders } =>
  mins.length ? { reminders: { useDefault: false, overrides: mins.slice(0, 5).map((minutes) => ({ method: 'popup' as const, minutes })) } } : {};

/** O semestre está pronto para virar agenda: tem início, fim e alguma aula com horário. */
export function semesterReady(S: State, sem: string): string | null {
  const c = S.cal[sem];
  if (!c?.ini || !c?.fim) return 'Defina o início e o fim do semestre.';
  if (c.fim < c.ini) return 'O fim do semestre está antes do início.';
  if (!semItems(S, sem).some((a) => a.h?.length)) return 'Nenhuma matéria do semestre tem horário. Monte a grade primeiro.';
  return null;
}

/** 23:59:59 do último dia, no horário de Brasília (UTC−3), em UTC. */
const untilUtc = (fim: string) => addDays(fim, 1).replace(/-/g, '') + 'T025959Z';

export function googleEvents(S: State, sem: string): GEvent[] {
  const cal = S.cal[sem];
  if (!cal?.ini || !cal?.fim) return [];
  const { ini, fim } = cal;
  const first = (days: Weekday[]) => { let d = ini; for (let k = 0; k < 7 && !days.includes(weekdayOf(d)); k++) d = addDays(d, 1); return d; };
  const out: GEvent[] = [];
  const weekly = (days: Weekday[], i: string, f: string, summary: string, location?: string, description?: string) => {
    const d = first(days);
    if (d > fim) return; // semestre curto demais para esse dia da semana
    const e = toMin(f) <= toMin(i) ? addDays(d, 1) : d;
    out.push({ summary, start: { dateTime: `${d}T${i}:00`, timeZone: TZ }, end: { dateTime: `${e}T${f}:00`, timeZone: TZ },
      recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${[...days].sort().map((x) => BY[x]).join(',')};UNTIL=${untilUtc(fim)}`],
      ...(location ? { location } : {}), ...(description ? { description } : {}) });
  };
  const day = (date: string, summary: string, rem: number[] = []) => out.push({ summary, start: { date }, end: { date: addDays(date, 1) }, ...reminders(rem) });
  const allDayRem = reminderMinutes(S.cfg);

  const items = semItems(S, sem);
  if (cal.a !== false) items.forEach((a) => (a.h || []).forEach((h) =>
    weekly([h.d], h.i, h.f, `${a.c} ${info(a).t}`, `UFMG ${a.campus || 'Pampulha'}`, a.tu ? `Turma ${a.tu}` : undefined)));
  if (cal.r !== false) S.rot.filter((b) => b.d.length).forEach((b) => weekly(b.d, b.i, b.f, b.n, b.l || undefined, ROUTINE_LABEL[b.t]));
  if (cal.t !== false) for (const p of semPrazos(S, sem)) {
    if (p.date < ini || p.date > fim) continue;
    const summary = `${p.kind === 'prova' ? '📝 ' : ''}${p.c}: ${p.label}`;
    if (p.hr) {
      const end = Math.min(toMin(p.hr) + 120, 23 * 60 + 59), hh = `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
      out.push({ summary, start: { dateTime: `${p.date}T${p.hr}:00`, timeZone: TZ }, end: { dateTime: `${p.date}T${hh}:00`, timeZone: TZ },
        description: p.title, ...reminders(reminderMinutes(S.cfg, p.hr)) });
    } else day(p.date, summary, allDayRem);
  }
  for (const x of allDates(S, ini)) if (x.date >= ini && x.date <= fim) {
    const name = [x.c.org, x.c.cargo].filter(Boolean).join(' · ') || 'Concurso';
    day(x.date, `${DATE_LABEL[x.k]}: ${name}`, allDayRem);
  }
  return out;
}

/** Impressão digital da agenda: muda quando algo que vai para o Google muda. */
export function agendaHash(events: GEvent[]): string {
  const s = JSON.stringify(events);
  let h = 5381;
  for (let k = 0; k < s.length; k++) h = ((h << 5) + h + s.charCodeAt(k)) | 0;
  return (h >>> 0).toString(36) + '-' + events.length;
}

/** Resumo para a tela: quantos eventos de cada tipo vão para o Google. */
export function agendaCount(S: State, sem: string) {
  const ev = googleEvents(S, sem);
  const rec = ev.filter((e) => e.recurrence).length;
  return { total: ev.length, semanais: rec, dias: ev.length - rec };
}

/** Até quando vão as aulas do semestre, visto de `today`. null se o semestre não tem fim definido. */
export function classesUntil(S: State, sem: string, today: string): { fim: string; weeks: number; over: boolean } | null {
  const fim = S.cal[sem]?.fim;
  if (!fim) return null;
  const days = Math.round((parse(fim).getTime() - parse(today).getTime()) / 86400000);
  return { fim, weeks: days < 0 ? 0 : Math.ceil((days + 1) / 7), over: days < 0 };
}
