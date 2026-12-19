/**
 * La hora dicha como en español hablado, redondeada a 5 minutos:
 * "Son las tres y cuarto", "Es la una menos diez", "Son las doce en punto".
 */

const HOURS = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
const PAST: Record<number, string> = {
  0: 'en punto',
  5: 'y cinco',
  10: 'y diez',
  15: 'y cuarto',
  20: 'y veinte',
  25: 'y veinticinco',
  30: 'y media',
};
const TO: Record<number, string> = {
  35: 'menos veinticinco',
  40: 'menos veinte',
  45: 'menos cuarto',
  50: 'menos diez',
  55: 'menos cinco',
};

function partOfDay(hour24: number) {
  if (hour24 < 6) return 'de la madrugada';
  if (hour24 < 13) return 'de la mañana';
  if (hour24 < 21) return 'de la tarde';
  return 'de la noche';
}

export interface TimeInWords {
  /** "Son las" / "Es la" */
  lead: string;
  /** "tres y cuarto" */
  main: string;
  /** "de la tarde" */
  period: string;
}

export function timeInWords(hour24: number, minute: number): TimeInWords {
  let rounded = Math.round(minute / 5) * 5;
  let hour = hour24;
  if (rounded === 60) {
    rounded = 0;
    hour = (hour + 1) % 24;
  }
  // A partir de y media se cuenta hacia la hora siguiente.
  const spoken = rounded > 30 ? (hour + 1) % 24 : hour;
  const name = HOURS[spoken % 12];
  const one = name === 'una';
  return {
    lead: one ? 'Es la' : 'Son las',
    main: `${name} ${rounded > 30 ? TO[rounded] : PAST[rounded]}`,
    period: partOfDay(spoken),
  };
}
