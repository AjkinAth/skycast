import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';
import type { Conditions, Forecast, Place } from './weather.model';

interface SearchResponse {
  results?: (Omit<Place, 'country' | 'region'> & { country?: string; admin1?: string })[];
}

interface Readings<T> {
  time: T;
  temperature_2m: T;
  precipitation_probability?: T;
  wind_speed_10m: T;
  weather_code: T;
  is_day: T;
}

interface WeatherResponse {
  timezone: string;
  current: Readings<number | null> & {
    apparent_temperature: number | null;
    relative_humidity_2m: number | null;
  };
  hourly: Readings<(number | null)[]>;
  daily: {
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
  };
}

const fields = 'temperature_2m,precipitation_probability,wind_speed_10m,weather_code,is_day';

@Injectable({ providedIn: 'root' })
export class WeatherService {
  private readonly http = inject(HttpClient);

  search(query: string): Observable<Place[]> {
    const name = query.trim();
    if (name.length < 2) return of([]);

    return this.http
      .get<SearchResponse>('https://geocoding-api.open-meteo.com/v1/search', {
        params: { name, count: 5, language: 'en' },
        timeout: 10000,
      })
      .pipe(
        map(({ results }) =>
          (results ?? []).map(({ name, country, admin1, latitude, longitude }) => ({
            name,
            country: country ?? '',
            region: admin1,
            latitude,
            longitude,
          })),
        ),
      );
  }

  forecast(place: Place): Observable<Forecast> {
    return this.http
      .get<WeatherResponse>('https://api.open-meteo.com/v1/forecast', {
        params: {
          latitude: place.latitude,
          longitude: place.longitude,
          current: fields + ',apparent_temperature,relative_humidity_2m',
          hourly: fields,
          daily: 'temperature_2m_max,temperature_2m_min',
          timezone: 'auto',
          timeformat: 'unixtime',
          past_days: 1,
          forecast_days: 2,
        },
        timeout: 10000,
      })
      .pipe(map(toForecast));
  }
}

function reading(value: number | null | undefined): number {
  if (value == null || !Number.isFinite(value)) throw new Error('Missing weather reading');
  return value;
}

function toForecast({ current, hourly, daily, timezone }: WeatherResponse): Forecast {
  const now = reading(current.time);
  const start = hourly.time.findIndex((t) => t !== null && t <= now && now < t + 3600);
  if (start < 24 || hourly.time.length < start + 24) {
    throw new Error('Incomplete hourly forecast');
  }

  const currentHour = reading(hourly.time[start]);
  const hours: Conditions[] = hourly.time.slice(start - 24, start + 24).map((time, index) => {
    if (time !== currentHour + (index - 24) * 3600) {
      throw new Error('Incomplete hourly forecast');
    }
    const i = start - 24 + index;
    return {
      time: time * 1000,
      temperature: reading(hourly.temperature_2m[i]),
      rain: hourly.precipitation_probability?.[i] ?? null,
      wind: reading(hourly.wind_speed_10m[i]),
      code: reading(hourly.weather_code[i]),
      isDay: reading(hourly.is_day[i]) === 1,
    };
  });

  const present = hours[24];
  present.temperature = current.temperature_2m ?? present.temperature;
  present.rain = current.precipitation_probability ?? present.rain;
  present.wind = current.wind_speed_10m ?? present.wind;
  present.code = current.weather_code ?? present.code;
  present.isDay = current.is_day == null ? present.isDay : current.is_day === 1;

  return {
    timezone,
    past: hours.slice(0, 24),
    future: hours.slice(24),
    current: {
      ...present,
      time: now * 1000,
      feelsLike: reading(current.apparent_temperature),
      humidity: reading(current.relative_humidity_2m),
      high: reading(daily.temperature_2m_max[1]),
      low: reading(daily.temperature_2m_min[1]),
    },
  };
}
