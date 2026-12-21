# Manado flood hazard and risk
React + Leaflet front end, FastAPI back end, SQLite database.

## Reproduce
1. Run `notebook/manado_flood_colab.ipynb` in Google Colab (Runtime > Run all). Put the downloaded `cells.csv` in `data/`.
2. Back end: `pip install -r backend/requirements.txt && uvicorn main:app --app-dir backend --reload`
3. Front end: `cd frontend && npm install && npm run dev`, then open http://localhost:5173

## Deploy (Render)
Push to GitHub (include `data/cells.csv`), create a Web Service from the repo with the Docker runtime.
Saved scenarios are lost on restart unless `DB_PATH` points to a persistent disk.

## Data
Copernicus DEM, CHIRPS 2.0, ESA WorldCover 2021, WorldPop 2020, OpenStreetMap.

## Limits
Screening index with assumed weights, not validated against flood records.
