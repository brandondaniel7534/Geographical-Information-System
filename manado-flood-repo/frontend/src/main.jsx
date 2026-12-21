import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './style.css'

const LABELS = { elev: 'Low elevation', slope: 'Flat slope', landcover: 'Land cover', river: 'Near a river', rain: 'Rainfall' }
const DEFAULT = { elev: 30, slope: 20, landcover: 20, river: 20, rain: 10 }
const COLORS = ['#e8f1f2', '#a9d3dc', '#5ca4c0', '#2a6592', '#172b5c']

async function api(path, body) {
  const r = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`Request failed (${r.status})`)
  return r.json()
}

function App() {
  const [w, setW] = useState(DEFAULT), [layer, setLayer] = useState('hazard')
  const [data, setData] = useState(null), [saved, setSaved] = useState([])
  const [name, setName] = useState(''), [error, setError] = useState('')
  const map = useRef(), cells = useRef()
  const fail = e => setError(e.message)
  const load = () => api('/api/scenarios').then(setSaved).catch(fail)

  useEffect(() => {
    map.current = L.map('map', { preferCanvas: true }).setView([1.49, 124.85], 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map.current)
    cells.current = L.layerGroup().addTo(map.current)
    load()
    return () => map.current.remove()
  }, [])

  useEffect(() => {
    let live = true
    const t = setTimeout(() => api('/api/analyze', w).then(d => { if (live) { setData(d); setError('') } }).catch(fail), 300)
    return () => { live = false; clearTimeout(t) }
  }, [w])

  useEffect(() => {
    if (!data) return
    cells.current.clearLayers()
    const dLat = 0.00097, dLon = 0.00097
    for (const [lat, lon, h, r, pop] of data.cells) {
      const v = layer === 'hazard' ? h : r
      L.rectangle([[lat - dLat, lon - dLon], [lat + dLat, lon + dLon]], { stroke: false, fillOpacity: 0.7, fillColor: COLORS[Math.min(4, Math.floor(v * 5))] })
        .bindPopup(`Hazard ${h}<br>Risk ${r}<br>About ${pop} people`).addTo(cells.current)
    }
  }, [data, layer])

  const save = () => api('/api/scenarios', { name: name.trim(), weights: w }).then(() => { setName(''); load() }).catch(fail)
  const s = data?.stats

  return <main>
    <aside>
      <h1>Where does Manado flood?</h1>
      <p>Change how much each factor matters and the map is recalculated.</p>
      {error && <p role="alert">{error}. Check that the server is running.</p>}
      <fieldset>{['hazard', 'risk'].map(k => <label key={k}><input type="radio" checked={layer === k} onChange={() => setLayer(k)} /> {k === 'hazard' ? 'Flood hazard' : 'Risk to people'}</label>)}</fieldset>
      <div className="legend">{COLORS.map(c => <i key={c} style={{ background: c }} />)}<span>Low</span><span>High</span></div>
      {Object.keys(LABELS).map(k => <label className="slider" key={k}>{LABELS[k]} <b>{w[k]}</b>
        <input type="range" min="0" max="50" step="5" value={w[k]} onChange={e => setW({ ...w, [k]: +e.target.value })} /></label>)}
      {s && <p><strong>{s.people.toLocaleString()}</strong> of {s.total_people.toLocaleString()} people live in high-hazard cells ({(s.share * 100).toFixed(1)}% of cells).</p>}
      <div className="row"><input aria-label="Scenario name" placeholder="Scenario name" maxLength="40" value={name} onChange={e => setName(e.target.value)} />
        <button disabled={!name.trim()} onClick={save}>Save scenario</button></div>
      {saved.map(x => <button className="saved" key={x.id} onClick={() => setW(x.weights)}>{x.name}</button>)}
    </aside>
    <div id="map" />
  </main>
}
createRoot(document.getElementById('root')).render(<App />)
