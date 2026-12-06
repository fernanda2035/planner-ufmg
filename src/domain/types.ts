export type Status = 'pl' | 'cur' | 'ap' | 'rp' | 'rf' | 'tr';

export const STATUS_LABEL: Record<Status, string> = {
  pl: 'Planejada',
  cur: 'Cursando',
  ap: 'Aprovada',
  rp: 'Reprovada',
  rf: 'Reprov. infrequência',
  tr: 'Trancada',
};

/** Dia da semana: 0 = domingo … 6 = sábado */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Slot { d: Weekday; i: string; f: string } // "19:00" – "20:40"

export type Campus = 'Pampulha' | 'Centro' | 'Saúde' | 'Online';

export interface Course {
  codigo: string;
  nome: string;
  ch: number;
  creditos: number;
  grupo: number;
  periodo: number | null;
  prereqs: string[];
}

export interface Group { id: number; nome: string; min_h: number; max_h: number }

export interface Assessment { nm: string; v: number | ''; n: number | '' }
export interface Task { t: string; d: string; ok: boolean }

/** Uma tentativa de cursar (ou aproveitar) uma atividade num semestre. */
export interface Attempt {
  id: string;
  c: string;            // código
  sem: string;          // "2027/1", "Aproveitamento"…
  st: Status;
  nota: number | '';    // nota final digitada (vence o cálculo das parciais)
  falt: number;
  av: Assessment[];
  it: Task[];
  prev?: number | '';   // nota esperada (simulador de NSG)
  tu?: string; h?: Slot[]; pr?: string; campus?: Campus; ref?: string;
  // disciplinas fora do currículo
  t?: string; ch?: number; g?: number;
}

export type RoutineType = 'trab' | 'c99' | 'est' | 'pes' | 'out';
export interface RoutineBlock { id: string; n: string; t: RoutineType; d: Weekday[]; i: string; f: string; l?: string }

export interface Settings {
  alvo: number; max: number; coord: boolean; span: number;
  sono: number; trab: number; dias: number; minhas: number; estudo: number;
  cp: number; cc: number; pc: number; // minutos: casa↔Pampulha, casa↔Centro, Pampulha↔Centro
  corte: number; vidas: number;
}

export interface SemesterCalendar { ini?: string; fim?: string; a?: boolean; r?: boolean; t?: boolean }

export interface State {
  v: number; upd: number; seq: number;
  at: Attempt[];
  siga: Record<string, string>;
  rot: RoutineBlock[];
  cal: Record<string, SemesterCalendar>;
  cfg: Settings;
}

export const DEFAULT_SETTINGS: Settings = {
  alvo: 300, max: 420, coord: false, span: 3,
  sono: 7, trab: 8, dias: 5, minhas: 3, estudo: 1,
  cp: 35, cc: 55, pc: 40, corte: 50, vidas: 3,
};

export function emptyState(): State {
  return { v: 1, upd: 0, seq: 0, at: [], siga: {}, rot: [], cal: {}, cfg: { ...DEFAULT_SETTINGS } };
}
