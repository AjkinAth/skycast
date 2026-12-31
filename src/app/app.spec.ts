import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';
import type { Conditions, Forecast, Place } from './weather/weather.model';
import { WeatherService } from './weather/weather.service';

const paris: Place = { name: 'Paris', country: 'France', latitude: 48.86, longitude: 2.35 };
const position = {
  coords: { latitude: 51.507351, longitude: -0.127758 },
} as GeolocationPosition;

function forecast(temperature = 20): Forecast {
  const hour = (offset: number): Conditions => ({
    time: Date.UTC(2026, 6, 1, 12 + offset),
    temperature: offset < 0 ? 14 : temperature,
    wind: 16,
    rain: 25,
    code: 2,
    isDay: true,
  });
  return {
    timezone: 'UTC',
    current: { ...hour(0), humidity: 68, feelsLike: temperature - 1, high: 26, low: 12 },
    past: Array.from({ length: 24 }, (_, i) => hour(i - 24)),
    future: Array.from({ length: 24 }, (_, i) => hour(i)),
  };
}

describe('Weather dashboard', () => {
  let fixture: ComponentFixture<App>;
  let page: HTMLElement;
  const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>();
  const weather = {
    forecast: vi.fn<WeatherService['forecast']>(),
    search: vi.fn<WeatherService['search']>(),
  };

  beforeEach(() => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
    weather.forecast.mockReturnValue(of(forecast()));
    weather.search.mockReturnValue(of([paris]));
    TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: WeatherService, useValue: weather }],
    });
    fixture = TestBed.createComponent(App);
    page = fixture.nativeElement;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  async function render() {
    fixture.detectChanges();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(selector: string) {
    return page.querySelector(selector)?.textContent.trim();
  }

  async function click(selector: string) {
    page.querySelector<HTMLButtonElement>(selector)!.click();
    await render();
  }

  it('shows the fallback report when permission is denied and offers manual location retry', async () => {
    await render();
    const denied = { code: 1 } as GeolocationPositionError;
    getCurrentPosition.mock.calls[0][1]!(denied);
    await render();
    expect(text('h1')).toBe('Sydney, Australia');
    expect(text('.sky p')).toBe('Partly cloudy');
    expect(text('dl')).toContain('25%');
    expect(page.querySelector('[role="alert"]')).toBeNull();

    await click('button[aria-label="Use my current location"]');
    getCurrentPosition.mock.calls[1][1]!(denied);
    await render();
    expect(text('[role="alert"]')).toContain('Location unavailable');
    expect(text('h1')).toBe('Sydney, Australia');
  });

  it('uses rounded device coordinates and ignores a slower fallback report', async () => {
    const fallback = new Subject<Forecast>();
    weather.forecast.mockReturnValueOnce(fallback);
    await render();
    expect(page.querySelector('main')?.getAttribute('aria-busy')).toBe('true');
    getCurrentPosition.mock.calls[0][0](position);
    await render();
    expect(weather.forecast).toHaveBeenLastCalledWith({
      name: 'My location',
      country: '',
      latitude: 51.51,
      longitude: -0.13,
    });
    fallback.next(forecast(30));
    await render();
    expect(text('h1')).toBe('My location');
    expect(text('.temperature')).toBe('20°C');
  });

  it('keeps a searched city when a pending location request later succeeds', async () => {
    await render();
    const input = page.querySelector<HTMLInputElement>('[role="combobox"]')!;
    input.value = 'Paris';
    input.dispatchEvent(new Event('input'));
    await click('button[aria-label="Search"]');
    expect(weather.search).toHaveBeenCalledWith('Paris');
    expect(weather.forecast).toHaveBeenLastCalledWith(paris);
    expect(text('h1')).toBe('Paris, France');

    getCurrentPosition.mock.calls[0][0](position);
    await render();
    expect(text('h1')).toBe('Paris, France');
    expect(weather.forecast).toHaveBeenCalledTimes(2);
  });

  it('converts current and hourly temperatures and wind locally in both directions', async () => {
    await render();
    expect(text('.temperature')).toBe('20°C');
    expect(text('dl')).toContain('16 km/h');
    await click('button[aria-label^="Fahrenheit"]');
    expect(text('.temperature')).toBe('68°F');
    expect(text('.hour .temp')).toBe('68°');
    expect(text('dl')).toContain('10 mph');
    expect(localStorage.setItem).toHaveBeenCalledWith('skycast.unit', 'F');
    await click('button[aria-label^="Celsius"]');
    expect(text('.temperature')).toBe('20°C');
    expect(text('.hour .temp')).toBe('20°');
    expect(text('dl')).toContain('16 km/h');
    expect(weather.forecast).toHaveBeenCalledTimes(1);
  });

  it('keeps the previous report after a failed refresh and retries the same place', async () => {
    await render();
    weather.forecast.mockReturnValueOnce(throwError(() => new Error('Offline')));
    await click('button[aria-label="Refresh weather"]');
    expect(text('[role="alert"]')).toContain('Could not load weather for Sydney');
    expect(text('.temperature')).toBe('20°C');

    weather.forecast.mockReturnValueOnce(of(forecast(23)));
    await click('[role="alert"] button');
    expect(weather.forecast).toHaveBeenCalledTimes(3);
    expect(weather.forecast).toHaveBeenLastCalledWith(weather.forecast.mock.calls[0][0]);
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(text('.temperature')).toBe('23°C');
  });

  it('switches between 24 past and 24 upcoming hours without another request', async () => {
    await render();
    expect(page.querySelectorAll('.hour')).toHaveLength(24);
    expect(text('.hour .time')).toBe('Now');
    await click('.period button:first-child');
    expect(page.querySelectorAll('.hour')).toHaveLength(24);
    expect(text('.hour .temp')).toBe('14°');
    expect(page.querySelector('.hour.now')).toBeNull();
    await click('.period button:last-child');
    expect(text('.hour .time')).toBe('Now');
    expect(text('.hour .temp')).toBe('20°');
    expect(weather.forecast).toHaveBeenCalledTimes(1);
  });

  it('updates the visible dashboard when the next forecast hour begins', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-07-01T12:58:00Z'));
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    try {
      await render();
      weather.forecast.mockReturnValueOnce(of(forecast(22)));
      vi.advanceTimersByTime(105000);
      expect(weather.forecast).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(15000);
      await render();
      expect(weather.forecast).toHaveBeenCalledTimes(2);
      expect(text('.temperature')).toBe('22°C');
    } finally {
      fixture.destroy();
      vi.restoreAllMocks();
    }
  });
});
