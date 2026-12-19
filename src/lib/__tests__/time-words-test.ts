import { timeInWords } from '../time-words';

const say = (h: number, m: number) => {
  const t = timeInWords(h, m);
  return `${t.lead} ${t.main} ${t.period}`;
};

describe('timeInWords', () => {
  it('says quarter and half hours', () => {
    expect(say(15, 15)).toBe('Son las tres y cuarto de la tarde');
    expect(say(9, 30)).toBe('Son las nueve y media de la mañana');
  });

  it('counts down to the next hour after half past', () => {
    expect(say(15, 45)).toBe('Son las cuatro menos cuarto de la tarde');
    expect(say(12, 50)).toBe('Es la una menos diez de la tarde');
  });

  it('rounds to the nearest five minutes', () => {
    expect(say(10, 7)).toBe('Son las diez y cinco de la mañana');
    expect(say(10, 58)).toBe('Son las once en punto de la mañana');
  });

  it('uses the singular for one o’clock and handles midnight', () => {
    expect(say(1, 0)).toBe('Es la una en punto de la madrugada');
    expect(say(0, 0)).toBe('Son las doce en punto de la madrugada');
    expect(say(23, 58)).toBe('Son las doce en punto de la madrugada');
    expect(say(22, 20)).toBe('Son las diez y veinte de la noche');
  });
});
