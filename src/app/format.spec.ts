import { describe as suite, expect, it } from 'vitest';
import { chance, degrees, describe, localTime, speed } from './format';
import { temperatureCurve } from './hourly-forecast/temperature-curve';

suite('Weather presentation', () => {
  it('distinguishes snow, rain, clouds and clear nights', () => {
    expect(describe({ code: 75, isDay: true }).icon).toBe('snow');
    expect(describe({ code: 80, isDay: true }).icon).toBe('rain');
    expect(describe({ code: 2, isDay: true }).icon).toBe('partly');
    expect(describe({ code: 2, isDay: false }).icon).toBe('partly-night');
    expect(describe({ code: 0, isDay: false }).text).toBe('Clear');
    expect(describe({ code: 0, isDay: true }).text).toBe('Sunny');
    expect(describe({ code: -1, isDay: false }).text).toBe('Unavailable');
  });

  it('formats freezing, calm wind and missing probabilities', () => {
    expect(degrees(0, 'F')).toBe('32°');
    expect(degrees(-40, 'F')).toBe('-40°');
    expect(speed(0, 'C')).toBe('0 km/h');
    expect(chance(null)).toBe('—');
    expect(chance(0)).toBe('0%');
  });

  it('skips the missing local hour across daylight saving time', () => {
    const time = Date.UTC(2026, 2, 8, 6);
    expect(localTime(time, 'America/New_York', 'hour')).toBe('1 AM');
    expect(localTime(time + 3600000, 'America/New_York', 'hour')).toBe('3 AM');
  });

  it('keeps the curve finite and level on a constant-temperature day', () => {
    const flat = temperatureCurve(Array(24).fill(10));
    expect(new Set(flat.heights).size).toBe(1);
    expect(flat.line).not.toMatch(/NaN|Infinity/);
    const rising = temperatureCurve(Array.from({ length: 24 }, (_, i) => i));
    expect(rising.heights[0]).toBeGreaterThan(rising.heights[23]);
  });
});
