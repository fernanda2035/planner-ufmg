import type { State } from '../domain/types';

/** Props de toda aba: o estado e a única forma de alterá-lo. */
export type P = { S: State; change: (fn: (d: State) => void) => void };
