import { nextRainEnd, parseForecast, rainBetween, roundCoord, weatherAdvice } from '@/lib/rules/weather';
import { weatherReminders } from '@/lib/weatherService';

const T0 = Date.parse('2026-12-01T12:00:00Z');
const hour = (h: number, precip: number, temp = 10) => ({ time: new Date(T0 + h * 3600_000).toISOString(), precip, temp });

describe('previsión de MET Norway', () => {
  test('parsea la respuesta compacta', () => {
    const json = {
      properties: {
        timeseries: [
          { time: '2026-12-01T12:00:00Z', data: { instant: { details: { air_temperature: 8.2 } }, next_1_hours: { details: { precipitation_amount: 0.4 } } } },
          { time: '2026-12-03T00:00:00Z', data: { instant: { details: { air_temperature: -1 } }, next_6_hours: { details: { precipitation_amount: 1.2 } } } },
          { nada: true },
        ],
      },
    };
    const h = parseForecast(json);
    expect(h).toHaveLength(2);
    expect(h[0]).toEqual({ time: '2026-12-01T12:00:00Z', precip: 0.4, temp: 8.2 });
    expect(h[1].precip).toBeCloseTo(0.2);
    expect(h[1].temp).toBe(-1);
    expect(parseForecast(null)).toEqual([]);
  });

  test('lluvia pasada: consejo de engrasar la cadena solo si hay moto de cadena', () => {
    const hours = [hour(-5, 0.6), hour(-4, 0.3), hour(1, 0)];
    expect(rainBetween(hours, T0 - 24 * 3600_000, T0)).toBeCloseTo(0.9);
    expect(weatherAdvice(hours, T0, true).map((a) => a.key)).toContain('lluvia-pasada');
    expect(weatherAdvice(hours, T0, false).map((a) => a.key)).not.toContain('lluvia-pasada');
  });

  test('heladas y calor', () => {
    expect(weatherAdvice([hour(5, 0, -2)], T0, false).map((a) => a.key)).toEqual(['helada']);
    expect(weatherAdvice([hour(5, 0, 38)], T0, false).map((a) => a.key)).toEqual(['calor']);
  });

  test('aviso al acabar la lluvia prevista, nunca de noche', () => {
    const hours = [hour(1, 0.5), hour(2, 0.8), hour(3, 0)];
    expect(nextRainEnd(hours, T0)).toBe(T0 + 3 * 3600_000);
    const r = weatherReminders(hours, T0, true);
    expect(r).toHaveLength(1);
    expect(r[0].at.getHours()).toBeGreaterThanOrEqual(9);
    expect(r[0].at.getHours()).toBeLessThan(22);
    expect(weatherReminders(hours, T0, false)).toEqual([]);
    expect(nextRainEnd([hour(1, 0.05), hour(2, 0)], T0)).toBeNull();
  });

  test('coordenadas aproximadas', () => {
    expect(roundCoord(42.01234)).toBe(42.01);
    expect(roundCoord(-4.5367)).toBe(-4.54);
  });
});
