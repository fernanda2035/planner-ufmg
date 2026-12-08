import { allDates, concursoIcsEvents } from './concursos';
import { info, semItems, toMin } from './rules';
import { ROUTINE_LABEL, type State, type Weekday } from './types';

const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const p2 = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`;
const hm = (t: string) => t.replace(':', '') + '00';
/** Escapa texto do iCalendar; \r some para nenhum valor conseguir abrir uma linha nova (injeção de propriedades). */
export const tx = (v: string) => String(v || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, '');

/**
 * iCalendar de um ou mais semestres: aulas (semanais até o fim), blocos da rotina e tarefas com data.
 * UIDs estáveis para o Google atualizar os mesmos eventos na assinatura por link.
 * `now` é injetável para testes.
 */
export function buildIcs(S: State, sems: string | string[], now = new Date()): string {
  const list = (Array.isArray(sems) ? sems : [sems]).filter((s) => S.cal[s]?.ini && S.cal[s]?.fim);
  const stamp = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Planner UFMG//PT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:UFMG', 'X-WR-TIMEZONE:America/Sao_Paulo'];
  for (const sem of list) semesterEvents(S, sem, stamp, L);
  L.push(...concursoIcsEvents(S, stamp, tx));
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}

/** Semestres com datas definidas (para a assinatura por link). */
export const semestersWithDates = (S: State) => Object.keys(S.cal).filter((s) => S.cal[s].ini && S.cal[s].fim);

/** Há algo para pôr no calendário: semestre com datas ou concurso com data. */
export const hasCalendarContent = (S: State) => semestersWithDates(S).length > 0 || allDates(S, '2000-01-01').length > 0;

function semesterEvents(S: State, sem: string, stamp: string, L: string[]) {
  const cal = S.cal[sem];
  const first = (days: Weekday[]) => {
    const d = new Date(cal.ini + 'T12:00:00');
    for (let k = 0; k < 7 && !days.includes(d.getDay() as Weekday); k++) d.setDate(d.getDate() + 1);
    return d;
  };
  const until = cal.fim!.replace(/-/g, '') + 'T235959Z';
  const sk = sem.replace('/', '-');
  const ev = (uid: string, days: Weekday[], i: string, f: string, sum: string, loc?: string, desc?: string) => {
    const d = first(days), e = new Date(d);
    if (toMin(f) <= toMin(i)) e.setDate(e.getDate() + 1);
    L.push('BEGIN:VEVENT', `UID:${uid}@planner-ufmg`, 'DTSTAMP:' + stamp,
      `DTSTART;TZID=America/Sao_Paulo:${ymd(d)}T${hm(i)}`, `DTEND;TZID=America/Sao_Paulo:${ymd(e)}T${hm(f)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${days.map((x) => BY[x]).join(',')};UNTIL=${until}`, 'SUMMARY:' + tx(sum));
    if (loc) L.push('LOCATION:' + tx(loc));
    if (desc) L.push('DESCRIPTION:' + tx(desc));
    L.push('END:VEVENT');
  };
  const items = semItems(S, sem);
  if (cal.a !== false) items.forEach((a) => (a.h || []).forEach((h, k) =>
    ev(`${sk}-${a.id}-${k}`, [h.d], h.i, h.f, `${a.c} ${info(a).t}`, `UFMG ${a.campus || 'Pampulha'}`, `Turma ${a.tu || ''}`)));
  // bloco sem dia geraria BYDAY vazio, que o Google recusa
  if (cal.r !== false) S.rot.filter((b) => b.d.length).forEach((b) => ev(`${sk}-rot-${b.id}`, b.d, b.i, b.f, b.n, b.l, ROUTINE_LABEL[b.t]));
  if (cal.t !== false) items.forEach((a) => a.it.forEach((x, k) => {
    if (!x.d) return;
    const n = new Date(x.d + 'T12:00:00'); n.setDate(n.getDate() + 1);
    L.push('BEGIN:VEVENT', `UID:${a.id}-t${k}@planner-ufmg`, 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + x.d.replace(/-/g, ''),
      'DTEND;VALUE=DATE:' + ymd(n), 'SUMMARY:' + tx(`${a.c}: ${x.t}`), 'END:VEVENT');
  }));
}
