import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WeatherService } from './weather.service';

const place = { name: 'Kathmandu', country: 'Nepal', latitude: 27.71, longitude: 85.32 };
const midnight = Date.parse('2026-03-07T00:00:00+05:45') / 1000;

function response(hour = 12) {
  const times = Array.from({ length: 72 }, (_, i) => midnight + i * 3600);
  return {
    timezone: 'Asia/Kathmandu',
    current: {
      time: times[24 + hour] + 900,
      temperature_2m: 17.4,
      wind_speed_10m: 12.3,
      precipitation_probability: 0 as number | null,
      relative_humidity_2m: 53,
      apparent_temperature: 15,
      weather_code: 2,
      is_day: 1,
    },
    hourly: {
      time: times,
      temperature_2m: times.map((_, i): number | null => i - 20),
      wind_speed_10m: times.map(() => 11),
      precipitation_probability: times.map((): number | null => 10),
      weather_code: times.map(() => 3),
      is_day: times.map((_, i) => (i % 24 >= 6 && i % 24 < 18 ? 1 : 0)),
    },
    daily: {
      temperature_2m_max: [20, 19, 18],
      temperature_2m_min: [7, 8, 9],
    },
  };
}

describe('WeatherService', () => {
  let service: WeatherService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WeatherService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('passes a trimmed city and country to search, then maps the region', async () => {
    const result = firstValueFrom(service.search('  Kathmandu, Nepal '));
    const request = http.expectOne(
      (req) => req.url === 'https://geocoding-api.open-meteo.com/v1/search',
    );
    expect(request.request.params.get('name')).toBe('Kathmandu, Nepal');
    request.flush({ results: [{ ...place, admin1: 'Bagmati Province', id: 1283240 }] });
    expect(await result).toEqual([{ ...place, region: 'Bagmati Province' }]);
  });

  it('skips short searches and handles an empty response', async () => {
    expect(await firstValueFrom(service.search(' L '))).toEqual([]);
    http.expectNone(() => true);
    const result = firstValueFrom(service.search('NoSuchPlace'));
    http.expectOne((req) => req.params.get('name') === 'NoSuchPlace').flush({});
    expect(await result).toEqual([]);
  });

  function getForecast(data: ReturnType<typeof response>) {
    const result = firstValueFrom(service.forecast(place));
    const request = http.expectOne((req) => req.url === 'https://api.open-meteo.com/v1/forecast');
    expect(request.request.params.get('latitude')).toBe('27.71');
    expect(request.request.params.get('longitude')).toBe('85.32');
    expect(request.request.params.get('timeformat')).toBe('unixtime');
    expect(request.request.params.get('timezone')).toBe('auto');
    request.flush(data);
    return result;
  }

  it.each([0, 12, 23])('splits exactly 48 adjacent hours at local hour %i', async (hour) => {
    const data = response(hour);
    const forecast = await getForecast(data);
    expect(forecast.timezone).toBe('Asia/Kathmandu');
    expect(forecast.past).toHaveLength(24);
    expect(forecast.future).toHaveLength(24);
    const times = [...forecast.past, ...forecast.future].map((item) => item.time);
    expect(times).toEqual(data.hourly.time.slice(hour, hour + 48).map((t) => t * 1000));
  });

  it('shows current readings in the first hour and uses today’s high and low', async () => {
    const data = response();
    const forecast = await getForecast(data);
    expect(forecast.current).toEqual({
      time: data.current.time * 1000,
      temperature: 17.4,
      feelsLike: 15,
      humidity: 53,
      rain: 0,
      wind: 12.3,
      code: 2,
      isDay: true,
      high: 19,
      low: 8,
    });
    expect(forecast.future[0]).toMatchObject({ temperature: 17.4, rain: 0, code: 2 });
  });

  it('uses the hourly probability as a fallback and keeps unknown values distinct from 0%', async () => {
    const data = response();
    data.current.precipitation_probability = null;
    data.hourly.precipitation_probability[37] = null;
    const forecast = await getForecast(data);
    expect(forecast.current.rain).toBe(10);
    expect(forecast.future[1].rain).toBeNull();
  });

  it('rejects truncated or non-consecutive hourly data', async () => {
    const shortened = response();
    shortened.hourly.time.length = 48;
    await expect(getForecast(shortened)).rejects.toThrow('Incomplete hourly forecast');
    const gap = response();
    gap.hourly.time.splice(40, 1);
    await expect(getForecast(gap)).rejects.toThrow('Incomplete hourly forecast');
  });

  it('rejects a missing temperature instead of showing zero', async () => {
    const missing = response();
    missing.hourly.temperature_2m[39] = null;
    await expect(getForecast(missing)).rejects.toThrow('Missing weather reading');
  });

  it('propagates an API error so the user can retry', async () => {
    const result = firstValueFrom(service.forecast(place));
    http
      .expectOne((req) => req.url.endsWith('/forecast'))
      .flush({ error: true }, { status: 429, statusText: 'Too many requests' });
    await expect(result).rejects.toMatchObject({ status: 429 });
  });
});
