import { Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Icon } from '../icons';
import type { Place } from '../weather/weather.model';
import { WeatherService } from '../weather/weather.service';

@Component({
  selector: 'app-place-search',
  imports: [Icon],
  templateUrl: './place-search.html',
  styleUrl: './place-search.css',
})
export class PlaceSearch {
  private readonly weather = inject(WeatherService);
  readonly selected = output<Place>();
  readonly locate = output<void>();
  readonly locating = input(false);

  readonly query = signal('');
  readonly matches = signal<Place[]>([]);
  readonly active = signal(-1);
  readonly message = signal('');
  private timer?: ReturnType<typeof setTimeout>;
  private revision = 0;

  locationSuffix(place: Place) {
    const region = place.region === place.name ? '' : place.region;
    return [region, place.country]
      .filter(Boolean)
      .map((part) => ', ' + part)
      .join('');
  }

  edit(value: string) {
    this.close();
    this.query.set(value);
    if (value.trim().length >= 2) {
      this.timer = setTimeout(() => this.lookup(false), 300);
    }
  }

  submit(event: Event) {
    event.preventDefault();
    const found = this.matches()[Math.max(0, this.active())];
    if (found) this.choose(found);
    else this.lookup(true);
  }

  private async lookup(selectFirst: boolean) {
    this.close();
    const revision = this.revision;
    const term = this.query().trim();
    if (term.length < 2) {
      this.message.set('Enter at least two characters.');
      return;
    }
    this.message.set('Searching…');
    try {
      const places = await firstValueFrom(this.weather.search(term));
      if (revision !== this.revision) return;
      if (!places.length) {
        this.message.set('No matches. Try a city name or postal code.');
      } else if (selectFirst) {
        this.choose(places[0]);
      } else {
        this.message.set('');
        this.matches.set(places);
      }
    } catch {
      if (revision === this.revision) this.message.set('Search is unavailable. Please try again.');
    }
  }

  move(event: Event, step: number) {
    const count = this.matches().length;
    if (!count) return;
    event.preventDefault();
    this.active.update((index) =>
      index < 0 && step < 0 ? count - 1 : (index + step + count) % count,
    );
  }

  choose(place: Place) {
    this.edit('');
    this.selected.emit(place);
  }

  close() {
    clearTimeout(this.timer);
    this.revision++;
    this.matches.set([]);
    this.active.set(-1);
    this.message.set('');
  }

  onBlur(event: FocusEvent) {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
      this.close();
    }
  }

  ngOnDestroy() {
    this.close();
  }
}
