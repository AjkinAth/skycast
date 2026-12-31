import { Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { chance, degrees, describe, localTime, speed, Unit } from '../format';
import { Icon } from '../icons';
import type { Conditions, Forecast } from '../weather/weather.model';
import { temperatureCurve } from './temperature-curve';

type Period = 'past' | 'future';

@Component({
  selector: 'app-hourly-forecast',
  imports: [Icon],
  templateUrl: './hourly-forecast.html',
  styleUrl: './hourly-forecast.css',
})
export class HourlyForecast {
  readonly forecast = input.required<Forecast>();
  readonly unit = input.required<Unit>();
  readonly period = signal<Period>('future');
  readonly hours = computed(() => this.forecast()[this.period()]);
  readonly curve = computed(() => temperatureCurve(this.hours().map((hour) => hour.temperature)));
  readonly labels = computed(() =>
    this.hours().map((hour, index) =>
      this.period() === 'future' && index === 0 ? 'Now' : this.local(hour, 'hour'),
    ),
  );
  readonly descriptions = computed(() =>
    this.hours().map((hour) => {
      const sky = describe(hour);
      const temperature = degrees(hour.temperature, this.unit()) + this.unit();
      const rain = hour.rain === null ? 'unavailable' : chance(hour.rain);
      return {
        icon: sky.icon,
        label:
          this.local(hour, 'detail') +
          ', ' +
          sky.text +
          ', ' +
          temperature +
          ', precipitation ' +
          rain,
      };
    }),
  );
  readonly detail = signal<Conditions | null>(null);
  readonly atStart = signal(true);
  readonly atEnd = signal(false);
  readonly degrees = degrees;
  readonly speed = speed;
  readonly describe = describe;
  readonly chance = chance;

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private observer?: ResizeObserver;

  ngAfterViewInit() {
    if (typeof ResizeObserver === 'undefined') return;
    this.observer = new ResizeObserver(() => this.updateArrows());
    this.observer.observe(this.viewport().nativeElement);
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }

  local(hour: Conditions, format: 'hour' | 'detail'): string {
    return localTime(hour.time, this.forecast().timezone, format);
  }

  selectPeriod(period: Period) {
    this.period.set(period);
    this.viewport().nativeElement.scrollLeft = 0;
    this.updateArrows();
  }

  page(direction: number) {
    const row = this.viewport().nativeElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollBy({
      left: direction * row.clientWidth,
      behavior: reduceMotion ? 'instant' : 'smooth',
    });
  }

  updateArrows() {
    const row = this.viewport().nativeElement;
    this.atStart.set(row.scrollLeft <= 1);
    this.atEnd.set(row.scrollLeft + row.clientWidth >= row.scrollWidth - 1);
  }
}
