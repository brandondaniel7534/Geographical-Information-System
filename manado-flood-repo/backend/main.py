import csv, sqlite3, json, os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent.parent
DB = os.getenv("DB_PATH", str(ROOT / "data" / "flood.db"))
CSV = Path(os.getenv("CSV_PATH", ROOT / "data" / "cells.csv"))
COLS = "lat lon elev slope landcover river rain pop".split()
app = FastAPI(title="Manado Flood Risk API")

def db():
    c = sqlite3.connect(DB); c.row_factory = sqlite3.Row; return c

def seed():
    if not CSV.exists():
        raise RuntimeError("data/cells.csv is missing: run the notebook and copy cells.csv into data/")
    with db() as c:
        c.execute("DROP TABLE IF EXISTS cells")
        c.execute(f"CREATE TABLE cells ({','.join(x + ' REAL' for x in COLS)})")
        with open(CSV) as f:
            c.executemany(f"INSERT INTO cells VALUES ({','.join('?'*8)})", ([r[x] for x in COLS] for r in csv.DictReader(f)))
        c.execute("CREATE TABLE IF NOT EXISTS scenarios (id INTEGER PRIMARY KEY, name TEXT, weights TEXT)")
seed()

class Weights(BaseModel):
    elev: float = Field(30, ge=0); slope: float = Field(20, ge=0); landcover: float = Field(20, ge=0)
    river: float = Field(20, ge=0); rain: float = Field(10, ge=0)

class Scenario(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    weights: Weights

@app.post("/api/analyze")
def analyze(w: Weights, threshold: float = 0.65):
    d = w.model_dump(); total = sum(d.values())
    if total <= 0: raise HTTPException(422, "At least one weight must be above zero")
    with db() as c: rows = c.execute("SELECT * FROM cells").fetchall()
    pops = sorted(r["pop"] for r in rows if r["pop"] > 0)
    p95 = pops[int(.95 * (len(pops) - 1))] if pops else 1
    cells = []
    for r in rows:
        h = sum(r[k] * v for k, v in d.items()) / total
        cells.append([r["lat"], r["lon"], round(h, 3), round(h * min(r["pop"] / p95, 1), 3), round(r["pop"])])
    high = [x for x in cells if x[2] > threshold]
    return {"cells": cells, "stats": {"high_cells": len(high), "share": len(high) / max(len(cells), 1),
            "people": sum(x[4] for x in high), "total_people": sum(x[4] for x in cells)}}

@app.get("/api/scenarios")
def list_scenarios():
    with db() as c:
        return [{"id": r["id"], "name": r["name"], "weights": json.loads(r["weights"])} for r in c.execute("SELECT * FROM scenarios ORDER BY id DESC LIMIT 20")]

@app.post("/api/scenarios", status_code=201)
def save_scenario(s: Scenario):
    with db() as c: c.execute("INSERT INTO scenarios (name, weights) VALUES (?, ?)", (s.name, s.weights.model_dump_json()))
    return {"ok": True}

if (ROOT / "frontend" / "dist").exists():
    app.mount("/", StaticFiles(directory=ROOT / "frontend" / "dist", html=True))
