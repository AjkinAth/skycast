import { Component, computed, input } from '@angular/core';
import { chance, degrees, describe, localTime, speed, Unit } from '../format';
import { Icon } from '../icons';
import type { Forecast, Place } from '../weather/weather.model';

@Component({
  selector: 'app-current-weather',
  imports: [Icon],
  templateUrl: './current-weather.html',
  styleUrl: './current-weather.css',
})
export class CurrentWeather {
  readonly place = input.required<Place>();
  readonly forecast = input.required<Forecast>();
  readonly unit = input.required<Unit>();
  readonly clock = input.required<number>();
  readonly loading = input(false);

  readonly location = computed(() =>
    [this.place().name, this.place().country].filter(Boolean).join(', '),
  );
  readonly current = computed(() => this.forecast().current);
  readonly condition = computed(() => describe(this.current()));
  readonly date = computed(() => localTime(this.clock(), this.forecast().timezone, 'date'));
  readonly time = computed(() => localTime(this.clock(), this.forecast().timezone, 'time'));
  readonly degrees = degrees;
  readonly speed = speed;
  readonly chance = chance;
}
