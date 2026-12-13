# Weather-Aware Truck Routing

A full-stack application for comparing truck routes with weather evaluated at each checkpoint's estimated arrival time. The application will combine route distance and travel time with load-sensitive wind, rain, and snow risk to recommend a safer trip.

## Implementation plan

1. **Project setup and architecture:** monorepo scaffold, environment configuration, and frontend/backend entry points.
2. **Backend and integrations:** Django REST Framework endpoints and OpenRouteService/Open-Meteo service adapters.
3. **Time-aware checkpoints:** route geometry sampling, travel-time interpolation, and hourly weather lookup.
4. **Risk engine:** reusable threshold and load rules with boundary tests; missing forecasts remain unknown.
5. **Recommendation:** exact lexicographic ranking with unsafe-route handling.
6. **Dashboard:** validated trip form, route cards, loading and error states.
7. **Map and forecast:** Leaflet route overlays, checkpoint details, and 0–48 hour forecast controls.
8. **Verification and refinement:** backend tests, frontend build/component checks, and error handling.
9. **Documentation and deployment preparation.**

## Architecture

```text
backend/
  config/       Django project settings and URL configuration
  routing/      API, serializers, provider clients, and routing domain services
frontend/
  src/api/      Backend API client
  src/components/ Reusable dashboard components
  src/          React entry point, app, styles, and shared types
```

The backend owns provider credentials and all calls to routing, geocoding, and weather services. The frontend calls only the backend API. Route selection is deterministic and weather data is never represented as safe when it is missing.

## External services

- **OpenRouteService (ORS):** public Pelias geocoding and `driving-hgv` directions. Configure `ORS_API_KEY` on the backend only. The hosted alternatives endpoint is limited to trips of 100 km or less and may return fewer than three routes; the application reports that condition instead of fabricating routes. The hosted API uses `api.heigit.org`.
- **Open-Meteo Forecast API:** hourly weather forecast fields used for wind, rain, and snow. Configure the endpoint with `OPEN_METEO_FORECAST_URL`; the default endpoint does not require a key. Review Open-Meteo's current usage terms, attribution, and commercial plan requirements before production deployment.
- **Map tiles:** the frontend will use Leaflet with an explicitly attributed tile provider. Select a production tile service and configure it before deployment; public OpenStreetMap tiles are not an unrestricted production CDN.

## API endpoints

- `POST /api/routes/generate/` — validate a trip and generate exactly three routes, checkpoints, risk summaries, and a recommendation.
- `POST /api/weather/checkpoint/` — fetch weather for coordinates at a requested estimated arrival time and evaluate risk.
- `POST /api/risks/calculate/` — evaluate a supplied weather sample using the load-sensitive risk rules.
- `POST /api/recommendations/` — rank three prepared route summaries.
- `GET /api/health/` — API health status.

The map reads `VITE_MAP_TILE_URL`; use an appropriately licensed, production tile service and preserve its attribution. The OpenStreetMap URL in `.env.example` is suitable for local evaluation only, subject to the tile usage policy.

## Environment setup

Copy the backend settings from `.env.example` into `backend/.env` and the `VITE_` settings into `frontend/.env.local`. Set `ORS_API_KEY` in the backend file. Create an ORS account and key from the [HeiGIT account page](https://account.heigit.org/). Keep all credentials out of `frontend/.env.local`; only `VITE_` browser-safe settings belong there. To preview the interface without provider credentials, set `VITE_DEMO_MODE=true` in the frontend file. Demo mode shows synthetic Chicago–Denver routes and weather with a persistent warning; it is disabled by default and must never be used for dispatch decisions.

## Run locally

Backend (Python 3.11+):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Frontend (Node.js 20.19+ or 22.12+):

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. A live route search requires a valid ORS API key and working provider access. ORS hosted alternative routes are only available for trips up to 100 km; longer trips need a different provider or a self-hosted routing service.

## Checks

```powershell
cd backend
python manage.py test
```

```powershell
cd frontend
npm run build
```

## Deployment

Deploy the Django API and static frontend separately or behind one reverse proxy. Set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=false`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CORS_ALLOWED_ORIGINS`, and `ORS_API_KEY` in the backend's secret manager. Build the frontend with the production `VITE_API_BASE_URL`. Use HTTPS, a production database, monitored provider quotas, and a licensed tile service. Do not expose provider credentials in client-side assets.

