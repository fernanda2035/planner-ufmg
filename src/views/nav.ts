import type { Tab } from '../domain/url';
import type { IconName } from '../ui';

export interface NavItem { id: Tab; label: string; icon: IconName; hint?: string }

/** Barra de baixo no celular (5 itens, ao alcance do polegar). */
export const MAIN_NAV: NavItem[] = [
  { id: 'painel', label: 'Início', icon: 'home' },
  { id: 'materias', label: 'Matérias', icon: 'book' },
  { id: 'estudar', label: 'Estudar', icon: 'timer' },
  { id: 'concursos', label: 'Concursos', icon: 'trophy' },
  { id: 'mais', label: 'Mais', icon: 'grid' },
];

/** O resto, na tela "Mais" (e na barra lateral do computador). */
export const MORE_NAV: NavItem[] = [
  { id: 'grade', label: 'Grade', icon: 'table', hint: 'Monte o semestre sem choque' },
  { id: 'rotina', label: 'Rotina', icon: 'clock', hint: 'Trabalho, estudo e as 168h' },
  { id: 'curriculo', label: 'Currículo', icon: 'map', hint: 'Obrigatórias e pré-requisitos' },
  { id: 'plano', label: 'Plano até formar', icon: 'flag', hint: 'Semestres até a formatura' },
  { id: 'futuro', label: 'Futuro', icon: 'rocket', hint: 'Pós, títulos e intercâmbio' },
  { id: 'calendario', label: 'Calendário', icon: 'calendar', hint: 'Google Agenda e .ics' },
];

export const labelOf = (t: Tab) => [...MAIN_NAV, ...MORE_NAV].find((n) => n.id === t)?.label ?? 'Planner';
