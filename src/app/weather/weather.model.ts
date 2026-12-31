export interface Place {
  name: string;
  country: string;
  region?: string;
  latitude: number;
  longitude: number;
}

export interface Conditions {
  time: number;
  temperature: number;
  rain: number | null;
  wind: number;
  code: number;
  isDay: boolean;
}

export interface Forecast {
  current: Conditions & {
    feelsLike: number;
    humidity: number;
    high: number;
    low: number;
  };
  past: Conditions[];
  future: Conditions[];
  timezone: string;
}
