import type { Conditions } from './weather/weather.model';

export type Unit = 'C' | 'F';

export function degrees(value: number, unit: Unit): string {
  const converted = unit === 'C' ? value : value * 1.8 + 32;
  return Math.round(converted) + '°';
}

export function speed(value: number, unit: Unit): string {
  return unit === 'C' ? Math.round(value) + ' km/h' : Math.round(value / 1.609344) + ' mph';
}

export function chance(value: number | null): string {
  return value == null ? '—' : value + '%';
}

export function localTime(
  time: number,
  timeZone: string,
  format: 'date' | 'time' | 'hour' | 'detail',
): string {
  const options: Record<typeof format, Intl.DateTimeFormatOptions> = {
    date: { weekday: 'long', month: 'long', day: 'numeric' },
    time: { hour: 'numeric', minute: '2-digit' },
    hour: { hour: 'numeric' },
    detail: {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    },
  };
  return new Intl.DateTimeFormat('en-US', { ...options[format], timeZone }).format(time);
}

export function describe({ code, isDay }: Pick<Conditions, 'code' | 'isDay'>) {
  if (code === 0) return { text: isDay ? 'Sunny' : 'Clear', icon: isDay ? 'sun' : 'moon' };
  if (code === 1 || code === 2) {
    return {
      text: code === 2 ? 'Partly cloudy' : isDay ? 'Mostly sunny' : 'Mostly clear',
      icon: isDay ? 'partly' : 'partly-night',
    };
  }
  if (code === 3) return { text: 'Cloudy', icon: 'cloudy' };
  if (code === 45 || code === 48) return { text: 'Foggy', icon: 'fog' };
  if (code >= 51 && code <= 57)
    return { text: code > 55 ? 'Freezing drizzle' : 'Drizzle', icon: 'drizzle' };
  if (code === 61) return { text: 'Light rain', icon: 'drizzle' };
  if (code === 63 || code === 65)
    return { text: code === 65 ? 'Heavy rain' : 'Rain', icon: 'rain' };
  if (code === 66 || code === 67) return { text: 'Freezing rain', icon: 'rain' };
  if (code >= 71 && code <= 77) return { text: 'Snow', icon: 'snow' };
  if (code >= 80 && code <= 82) return { text: 'Rain showers', icon: 'rain' };
  if (code === 85 || code === 86) return { text: 'Snow showers', icon: 'snow' };
  if (code >= 95 && code <= 99) return { text: 'Thunderstorms', icon: 'storm' };
  return { text: 'Unavailable', icon: 'unknown' };
}
