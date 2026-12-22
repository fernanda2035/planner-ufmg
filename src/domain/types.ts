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

/** Avaliação. `d` = data (AAAA-MM-DD) e `hr` = hora (HH:MM), opcionais, para lembretes. */
export interface Assessment { nm: string; v: number | ''; n: number | ''; d?: string; hr?: string }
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
export const ROUTINE_LABEL: Record<RoutineType, string> = {
  trab: 'Trabalho', c99: 'Turno 99', est: 'Estudo', pes: 'Minhas coisas', out: 'Outro',
};
export interface RoutineBlock { id: string; n: string; t: RoutineType; d: Weekday[]; i: string; f: string; l?: string }

export interface Settings {
  alvo: number; max: number; coord: boolean; span: number;
  sono: number; trab: number; dias: number; minhas: number; estudo: number;
  cp: number; cc: number; pc: number; // minutos: casa↔Pampulha, casa↔Centro, Pampulha↔Centro
  corte: number; vidas: number;
  /** Lembretes no Google Agenda: hora na véspera ('' = sem) e às 7h do dia da prova com horário. */
  lv: string; ld: boolean;
}

export interface SemesterCalendar {
  ini?: string; fim?: string; a?: boolean; r?: boolean; t?: boolean;
  /** Agenda criada no Google para este semestre (id do Google) e a última publicação. */
  gid?: string; pub?: { h: string; at: number };
}

// ---------- concursos ----------
export type ConcursoStatus = 'aut' | 'ab' | 'insc' | 'prova' | 'res';
export const CONCURSO_STATUS: Record<ConcursoStatus, string> = {
  aut: 'Autorizado', ab: 'Edital aberto', insc: 'Inscrita', prova: 'Prova feita', res: 'Resultado',
};
/** Datas do concurso no formato AAAA-MM-DD. */
export type ConcursoDateKey = 'insI' | 'insF' | 'isen' | 'prova' | 'res';
export interface ConcursoScore { disc: string; n: number | ''; max: number | '' }
export interface Concurso {
  id: string;
  org: string; cargo: string; area: string; banca: string; uf: string; nivel: string;
  edital: string;               // link do edital (só http/https é mostrado como link)
  alvo: boolean;                // false = treineira
  st: ConcursoStatus;
  insI?: string; insF?: string; isen?: string; prova?: string; res?: string;
  notas: ConcursoScore[];
  total: number | ''; corte: number | ''; pos: number | '';
}

// ---------- futuro ----------
export interface PosRow { id: string; tipo: string; dur: string; custo: string; ded: string; peso: string; obs: string }
export type TituloCat = 'ic' | 'art' | 'evt' | 'tcc' | 'out';
export interface Titulo { id: string; t: string; cat: TituloCat; ok: boolean; pts: number | '' }
export type Cefr = '' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export interface Intercambio { id: string; edital: string; pais: string; idioma: string; req: Cefr; prazo: string; link: string }
export interface CheckItem { id: string; t: string; ok: boolean; d: string }
export interface Futuro {
  pos: PosRow[];
  tit: Titulo[]; titConc: string; titMax: number | '';
  inter: Intercambio[]; ingles: Cefr;
  fump: CheckItem[]; cenex: CheckItem[];
}

// ---------- estudo (cronômetro) ----------
export type StudyCat = 'ufmg' | 'conc' | 'idioma' | 'fora';
export const STUDY_CAT: Record<StudyCat, string> = { ufmg: 'UFMG', conc: 'Concurso', idioma: 'Idioma', fora: 'Por fora' };
/** Assunto que você cadastrou (as matérias da UFMG do semestre entram sozinhas). */
export interface StudyTopic { id: string; n: string; cat: StudyCat; arq?: boolean }
/** Sessão de estudo: `t` é o id do assunto ou "ufmg:CÓDIGO"; `dia` em AAAA-MM-DD. */
export interface StudySession { id: string; t: string; dia: string; min: number }
export interface Estudo {
  temas: StudyTopic[];
  ses: StudySession[];
  /** Cronômetro ligado: assunto e início (ms). Fica salvo, então sobrevive a fechar o app. */
  run?: { t: string; ini: number };
  /** Meta da semana em minutos. */
  meta: number;
  /** Edital: tópico ("disciplina:índice") → último dia estudado e revisões feitas (0 a 3). */
  ed: Record<string, { d: string; n: number }>;
  /** Questões resolvidas por disciplina do edital. */
  q: QuestionLog[];
}
export interface QuestionLog { id: string; dc: string; dia: string; f: number; c: number }

export interface State {
  v: number; upd: number; seq: number;
  at: Attempt[];
  siga: Record<string, string>;
  rot: RoutineBlock[];
  cal: Record<string, SemesterCalendar>;
  cfg: Settings;
  conc: Concurso[];
  fut: Futuro;
  est: Estudo;
}

export const DEFAULT_SETTINGS: Settings = {
  alvo: 300, max: 420, coord: false, span: 3,
  sono: 7, trab: 8, dias: 5, minhas: 3, estudo: 1,
  cp: 35, cc: 55, pc: 40, corte: 50, vidas: 3,
  lv: '19:00', ld: true,
};

export function emptyState(): State {
  return { v: 1, upd: 0, seq: 0, at: [], siga: {}, rot: [], cal: {}, cfg: { ...DEFAULT_SETTINGS }, conc: [], fut: defaultFuturo(), est: { temas: [], ses: [], meta: 600, ed: {}, q: [] } };
}

/**
 * Valores iniciais da aba Futuro. São EXEMPLOS editáveis, não números oficiais:
 * prazos, custos e pontuações variam por instituição, programa e edital.
 */
export function defaultFuturo(): Futuro {
  const pos = (id: string, tipo: string, dur: string, custo: string, ded: string, peso: string, obs: string): PosRow => ({ id, tipo, dur, custo, ded, peso, obs });
  const ck = (id: string, t: string): CheckItem => ({ id, t, ok: false, d: '' });
  return {
    pos: [
      pos('p1', 'Especialização', 'ex.: 12 a 18 meses', 'ex.: costuma ser paga', 'ex.: parcial (noite/fim de semana)', 'ex.: menor', 'Lato sensu. Confira se o edital aceita.'),
      pos('p2', 'Mestrado acadêmico', 'ex.: 24 meses', 'ex.: gratuito em pública; pode ter bolsa', 'ex.: alta (bolsa pode exigir exclusividade)', 'ex.: médio', 'Stricto sensu, foco em pesquisa.'),
      pos('p3', 'Mestrado profissional', 'ex.: 24 meses', 'ex.: varia; muitos são pagos', 'ex.: média (pensado para quem trabalha)', 'ex.: médio', 'Stricto sensu, foco aplicado.'),
      pos('p4', 'Doutorado', 'ex.: 48 meses', 'ex.: gratuito em pública; pode ter bolsa', 'ex.: alta', 'ex.: maior', 'Geralmente depois do mestrado.'),
    ],
    tit: [
      { id: 't1', t: 'Iniciação científica (1 ano)', cat: 'ic', ok: false, pts: '' },
      { id: 't2', t: 'Artigo publicado', cat: 'art', ok: false, pts: '' },
      { id: 't3', t: 'Apresentação em evento científico', cat: 'evt', ok: false, pts: '' },
      { id: 't4', t: 'Tema de TCC em computação forense', cat: 'tcc', ok: false, pts: '' },
    ],
    titConc: '', titMax: '',
    inter: [], ingles: '',
    fump: [ck('f1', 'Conferir no site da FUMP o período de renovação'), ck('f2', 'Separar comprovantes de renda atualizados'), ck('f3', 'Comprovante de matrícula do semestre')],
    cenex: [ck('x1', 'Conferir no site do Cenex as datas de rematrícula'), ck('x2', 'Verificar se há desconto para bolsista FUMP')],
  };
}
