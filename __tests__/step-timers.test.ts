import { findStepTimers, formatClock, secondsLeft } from '@/lib/step-timers';

it.each([
  ['Dodajte paradajz i so, poklopite i krčkajte 5 minuta.', [300]],
  ['Pecite 25–30 minuta dok ne porumeni.', [1500]],
  ['Kuvajte oko 1,5 sat.', [5400]],
  ['Pecite 1 sat i 30 minuta.', [5400]],
  ['Kuvajte 5 minuta, pa ostavite još 1–2 minuta.', [300, 60]],
  ['Simmer for 1 hour and 15 minutes, then rest 10 mins.', [4500, 600]],
  ['Ostavite u frižideru 12 sati.', []],
  ['Zagrejte rernu na 180 °C.', []],
  ['Dodajte 5 minijaturnih šargarepa i 3 satarom isečena komada.', []],
])('%s', (step, expected) => expect(findStepTimers(step)).toEqual(expected));

it('formats a clock', () => {
  expect(formatClock(300)).toBe('5:00');
  expect(formatClock(59.2)).toBe('1:00');
  expect(formatClock(5400)).toBe('1:30:00');
  expect(formatClock(-4)).toBe('0:00');
});

describe('secondsLeft', () => {
  const start = 1_000_000;
  const timer = { seconds: 60, endsAt: start + 60_000 };
  it('starts at the full time even when the screen still has an older clock reading', () => {
    expect(formatClock(secondsLeft(timer, start - 2_400))).toBe('1:00');
    expect(formatClock(secondsLeft(timer, start - 100))).toBe('1:00');
  });
  it('then counts down second by second', () => {
    expect([0, 250, 1_000, 1_250, 2_000, 59_500, 60_000].map((ms) => formatClock(secondsLeft(timer, start + ms)))).toEqual([
      '1:00', '1:00', '0:59', '0:59', '0:58', '0:01', '0:00',
    ]);
  });
});
