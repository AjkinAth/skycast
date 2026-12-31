import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CurrentWeather } from './current-weather/current-weather';
import { localTime, Unit } from './format';
import { HourlyForecast } from './hourly-forecast/hourly-forecast';
import { Icon, IconLibrary } from './icons';
import { PlaceSearch } from './place-search/place-search';
import type { Forecast, Place } from './weather/weather.model';
import { WeatherService } from './weather/weather.service';

const fallback: Place = {
  name: 'Sydney',
  country: 'Australia',
  latitude: -33.8688,
  longitude: 151.2093,
};

interface Report {
  place: Place;
  forecast: Forecast;
  updated: number;
}

@Component({
  selector: 'app-root',
  imports: [CurrentWeather, HourlyForecast, Icon, IconLibrary, PlaceSearch],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly weather = inject(WeatherService);
  private readonly destroy = inject(DestroyRef);
  private request = 0;
  private locationRequest = 0;

  readonly report = signal<Report | null>(null);
  readonly requested = signal(fallback);
  readonly unit = signal<Unit>('C');
  readonly units: Unit[] = ['C', 'F'];
  readonly loading = signal(false);
  readonly locating = signal(false);
  readonly error = signal('');
  readonly failedPlace = signal<Place | null>(null);
  readonly clock = signal(Date.now());
  readonly updated = computed(() => {
    const data = this.report();
    if (!data) return '';
    const minutes = Math.floor((this.clock() - data.updated) / 60000);
    if (minutes < 1) return 'Updated just now';
    if (minutes < 60) return 'Updated ' + minutes + ' min ago';
    return 'Updated at ' + localTime(data.updated, data.forecast.timezone, 'time');
  });

  ngOnInit() {
    try {
      if (localStorage.getItem('skycast.unit') === 'F') this.unit.set('F');
    } catch {}

    this.load(fallback);
    this.locate(true);
    const timer = setInterval(() => this.tick(), 15000);
    this.destroy.onDestroy(() => {
      clearInterval(timer);
      this.request++;
      this.locationRequest++;
    });
  }

  private tick() {
    const now = Date.now();
    this.clock.set(now);
    const data = this.report();
    if (!data || this.loading() || this.error() || document.hidden) return;
    const nextHour = data.forecast.future[1].time;
    if (now >= nextHour && now - data.updated >= 60000) this.load(data.place);
  }

  setUnit(unit: Unit) {
    this.unit.set(unit);
    try {
      localStorage.setItem('skycast.unit', unit);
    } catch {}
  }

  locate(initial = false) {
    const id = ++this.locationRequest;
    if (!initial) {
      this.locating.set(true);
      this.dismiss();
    }

    const unavailable = () => {
      if (id !== this.locationRequest) return;
      this.locating.set(false);
      if (!initial)
        this.error.set(
          'Location unavailable. Allow location access in your browser or search for a city.',
        );
    };

    if (!navigator.geolocation) return unavailable();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== this.locationRequest) return;
        this.select({
          name: 'My location',
          country: '',
          latitude: Number(coords.latitude.toFixed(2)),
          longitude: Number(coords.longitude.toFixed(2)),
        });
      },
      unavailable,
      { maximumAge: 300000, timeout: 10000, enableHighAccuracy: false },
    );
  }

  select(place: Place) {
    this.locationRequest++;
    this.locating.set(false);
    this.load(place);
  }

  refresh() {
    this.select(this.report()?.place ?? this.requested());
  }

  dismiss() {
    this.failedPlace.set(null);
    this.error.set('');
  }

  private async load(place: Place) {
    const id = ++this.request;
    this.requested.set(place);
    this.dismiss();
    this.loading.set(true);
    try {
      const forecast = await firstValueFrom(this.weather.forecast(place));
      if (id !== this.request) return;
      const updated = Date.now();
      this.clock.set(updated);
      this.report.set({ place, forecast, updated });
    } catch {
      if (id !== this.request) return;
      this.failedPlace.set(place);
      const message = 'Could not load weather for ' + place.name + '.';
      this.error.set(
        message +
          (this.report()
            ? ' The previous report is still shown.'
            : ' Check your connection and try again.'),
      );
    } finally {
      if (id === this.request) this.loading.set(false);
    }
  }
}
