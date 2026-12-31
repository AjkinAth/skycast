# Skycast

Skycast is an Angular 22 weather app that shows current conditions and two 24-hour views for a city, postal code, or the user's location. It runs in the browser with TypeScript, CSS, and Open-Meteo's public APIs. It needs an internet connection and no API key.

## Run locally

Use Node.js 24.15 or newer in the 24.x line and npm. The Angular CLI is included in the project dependencies.

```sh
git clone https://github.com/AjkinAth/skycast.git
cd skycast
npm ci
npm start
```

Open [localhost:4200](http://localhost:4200). Browser geolocation requires permission and a secure context such as localhost or HTTPS.

## How the app works

### Find a location

[PlaceSearch](src/app/place-search/place-search.ts) waits 300 milliseconds after typing stops, then sends the search term to the [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api). It displays up to five matches with region and country information. Select one with the mouse, or use the arrow keys and Enter. Older responses cannot overwrite newer search results.

On startup, [App](src/app/app.ts) requests browser location access and loads Sydney while it waits. If the user grants permission, the app rounds the coordinates to two decimal places before sending them to Open-Meteo. If location access is unavailable, Sydney remains visible. Choosing a city takes priority over a pending location request.

### Build the weather report

[WeatherService](src/app/weather/weather.service.ts) uses Angular's `HttpClient` to request current, hourly, and daily data from the [Open-Meteo Forecast API](https://open-meteo.com/en/docs). It requests yesterday, today, and tomorrow so both hourly views are available even near midnight.

The service locates the current hour in the returned Unix timestamps, checks that the hours are consecutive, and splits them into two lists.

| View | What it shows |
| --- | --- |
| Past 24h | The 24 completed hours before the current hour, using archived weather model estimates |
| Next 24h | The current hour labeled **Now**, followed by 23 upcoming hours |

For example, at 3:20 PM, the past view ends at 2 PM and the next view starts at 3 PM. The app uses the current readings for **Now** and formats each timestamp in the selected location's time zone.

### Display and explore the forecast

[CurrentWeather](src/app/current-weather/current-weather.ts) displays temperature, apparent temperature, wind speed, humidity, rain chance, and the general weather condition. The [formatting functions](src/app/format.ts) map weather codes to descriptions and SVG icons. The daylight flag selects the daytime or nighttime lighthouse illustration.

The rain percentage represents all precipitation, including snow. A dash means the provider returned no probability for that hour.

[HourlyForecast](src/app/hourly-forecast/hourly-forecast.ts) uses Angular signals to track the selected period. Computed values update the hourly labels and [SVG temperature curve](src/app/hourly-forecast/temperature-curve.ts) from the same data. Switching periods or units requires no extra network request.

- Use the arrows or swipe to move through the hourly view.
- Select an hour to see its date, time, conditions, wind speed, and precipitation chance. **Now** also shows today's high and low.
- Switch between °C with km/h and °F with mph. The app saves the unit preference locally when storage is available. It does not save coordinates or search history.
- Select **Refresh** to fetch a new report. The visible dashboard also refreshes when the next forecast hour begins. If a request fails, the last successful report stays on screen with a retry option.

The layouts adapt to phones, tablets, and desktops. CSS handles loading placeholders and transitions and respects the browser's reduced-motion preference.

## Test and build

| Command | Result |
| --- | --- |
| `npm test -- --watch=false` | Run the Angular and Vitest test suite once |
| `npm run build` | Create the production site in `dist/skycast/browser/` |
| `npm run standalone` | Build and bundle the app, fonts, and images into `dist/Skycast.html` |

The tests cover location permissions, search, stale responses, refresh failures and retries, unit conversion, hourly boundaries, time zones, missing readings, and chart behavior. They use simulated responses so the results stay independent of live conditions.

The [standalone build script](tools/standalone.mjs) embeds the assets and license notices in one HTML file. Weather and location searches still require internet access.

## Credits

Weather data comes from [Open-Meteo](https://open-meteo.com/). Its geocoding service uses [GeoNames](https://www.geonames.org/). The app bundles [DM Sans](https://fontsource.org/fonts/dm-sans) locally through Fontsource.
