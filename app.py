from flask import Flask, jsonify, request, send_from_directory
import requests
import re
from heapq import heappush, heappop
from datetime import datetime
import os
import math

app = Flask(__name__, static_folder=".", static_url_path="")

# These values are for the demo grid, not readings from a real utility.
BASE_STATE = {
    "generation_mw": 842,
    "demand_mw": 716,
    "renewable_percent": 38,
    "grid_health": 98.4,
    "battery_percent": 78,
    "active_components": 8,
    "fault": False,
    "scenario": "normal",
}

NODES = {
    "plant": {"name": "Main power plant", "type": "generation", "priority": 0},
    "solar": {"name": "Solar farm", "type": "renewable", "priority": 0},
    "substation": {"name": "Substation A", "type": "distribution", "priority": 0},
    "battery": {"name": "Battery bank", "type": "storage", "priority": 0},
    "hospital": {"name": "Hospital", "type": "critical_consumer", "priority": 1},
    "homes": {"name": "Residential area", "type": "consumer", "priority": 2},
    "industry": {"name": "Industry", "type": "consumer", "priority": 3},
    "city": {"name": "City load", "type": "consumer", "priority": 4},
}
EDGES = [
    ("plant", "substation", 1.0), ("solar", "substation", 1.2),
    ("battery", "substation", 0.7), ("substation", "hospital", 1.0),
    ("substation", "homes", 1.1), ("substation", "industry", 1.5),
    ("substation", "city", 1.3), ("plant", "city", 2.0),
]

def shortest_path(start, end, failed_edge=None):
    graph = {node: [] for node in NODES}
    failed = set(failed_edge) if failed_edge else None
    for a, b, cost in EDGES:
        if failed and {a, b} == failed:
            continue
        graph[a].append((b, cost))
        graph[b].append((a, cost))
    queue = [(0, start, [start])]
    best = {}
    while queue:
        cost, node, path = heappop(queue)
        if node in best and best[node] <= cost:
            continue
        best[node] = cost
        if node == end:
            return {"path": path, "cost": round(cost, 2)}
        for neighbor, weight in graph[node]:
            if neighbor not in path:
                heappush(queue, (cost + weight, neighbor, path + [neighbor]))
    return {"path": [], "cost": None}

def make_result(scenario):
    s = dict(BASE_STATE)
    recommendations = []
    title = "Grid operating normally"
    description = "Generation is above estimated demand in this virtual grid."
    status = "OPTIMAL"
    if scenario == "demand":
        s.update(demand_mw=895, grid_health=91.2, battery_percent=62, scenario=scenario)
        title = "Demand surge detected"
        description = "Demand is higher than baseline; reserve margin is reduced."
        recommendations = [
            "Discharge battery storage cautiously to support peak demand.",
            "Keep hospital and essential residential loads at highest priority.",
            "Monitor the supply-demand gap before limiting non-critical loads.",
        ]
        status = "STRESSED"
    elif scenario == "solar":
        s.update(generation_mw=734, renewable_percent=15, grid_health=89.6, scenario=scenario)
        title = "Renewable output reduced"
        description = "Solar output has dropped in the simulation; dispatchable generation and storage can compensate."
        recommendations = [
            "Increase dispatchable generation if reserve capacity is available.",
            "Use battery storage to bridge the shortfall.",
            "Recheck renewable output forecasts.",
        ]
        status = "STRESSED"
    elif scenario == "failure":
        s.update(grid_health=93.5, fault=True, scenario=scenario)
        route = shortest_path("plant", "hospital", failed_edge=("plant", "substation"))
        title = "Transmission fault detected"
        description = "A virtual line is marked unavailable. An alternate route is calculated if the graph has a viable path."
        recommendations = [
            "Isolate the failed virtual transmission line.",
            "Alternate route to hospital: " + (" → ".join(NODES[n]["name"] for n in route["path"]) if route["path"] else "No route found"),
            "Validate line capacity before any real-world switching (outside this demo).",
        ]
        s["alternate_route"] = route["path"]
        status = "REROUTE REVIEW"
    elif scenario == "combined":
        s.update(generation_mw=734, demand_mw=895, renewable_percent=15,
                 grid_health=67.8, battery_percent=62, fault=True, active_components=7,
                 scenario=scenario)
        title = "Multiple grid stressors detected"
        description = "The virtual grid has a supply shortfall, reduced solar output and one unavailable line."
        recommendations = [
            "Prioritize hospital and essential residential demand in the simulated queue.",
            "Check alternate route availability and capacity.",
            "Use available storage and dispatchable generation to reduce the deficit.",
            "Flag non-critical loads for controlled curtailment in the simulation.",
        ]
        status = "CRITICAL SIMULATION"
    else:
        s["scenario"] = "normal"
        recommendations = [
            "Maintain normal routing while the supply margin remains positive.",
            "Continue monitoring renewable generation and demand.",
        ]
    s["balance_mw"] = s["generation_mw"] - s["demand_mw"]
    s["timestamp"] = datetime.now().astimezone().isoformat(timespec="seconds")
    return {
        "ok": True, "scenario": scenario, "title": title, "description": description,
        "status": status, "state": s, "recommendations": recommendations,
        "priority_queue": [
            {"name": "Hospital", "priority": 1},
            {"name": "Residential area", "priority": 2},
            {"name": "Industry", "priority": 3},
            {"name": "City load", "priority": 4},
        ],
    }

@app.get("/")
def home():
    return send_from_directory(".", "index.html")



# Public page used for the Uttarakhand demand card.
ENERGYMAP_SOURCE_URL = "https://www.energymap.in/states/uttarakhand"
SLDC_SOURCE_URL = "https://ptcul.org/scada-sldc"

@app.get("/api/uttarakhand-demand")
def uttarakhand_demand():
    """Fetch a state demand snapshot from the public EnergyMap page.

    EnergyMap reports SLDC data when available and may use modeled/disaggregated
    demand otherwise. The endpoint never invents a value: if it cannot extract a
    demand plus a source observation timestamp, it returns unavailable.
    """
    checked_at = datetime.now().astimezone().isoformat(timespec="seconds")
    try:
        response = requests.get(
            ENERGYMAP_SOURCE_URL,
            timeout=12,
            headers={"User-Agent": "Mozilla/5.0 (compatible; GridMind educational dashboard)"}
        )
        response.raise_for_status()
        page = response.text

        # Look for the number shown beside the demand label.
        value = None
        patterns = [
            r"Demand\s+now.{0,500}?([0-9,]+(?:\.[0-9]+)?)\s*MW",
            r"Demand\s+now.{0,500}?([0-9,]+(?:\.[0-9]+)?)",
            r"([0-9,]+(?:\.[0-9]+)?)\s*MW.{0,250}?Demand\s+now",
        ]
        for pattern in patterns:
            match = re.search(pattern, page, flags=re.IGNORECASE | re.DOTALL)
            if match:
                try:
                    candidate = float(match.group(1).replace(",", ""))
                    if 50 <= candidate <= 10000:
                        value = candidate
                        break
                except ValueError:
                    pass

        # Find the timestamp shown near the demand card, if the page includes one.
        reading_timestamp = None
        demand_pos = re.search(r"Demand\s+now", page, flags=re.IGNORECASE)
        if demand_pos:
            window = page[max(0, demand_pos.start()-1200):demand_pos.start()+2500]
            stamps = re.findall(r"20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?", window)
            if stamps:
                reading_timestamp = stamps[0]
        if not reading_timestamp:
            stamps = re.findall(r"20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?", page)
            if stamps:
                reading_timestamp = stamps[0]

        if value is None or not reading_timestamp:
            return jsonify({
                "ok": False,
                "region": "Uttarakhand",
                "demand_mw": None,
                "data_status": "data_unavailable",
                "is_sample": False,
                "source": "India Energy Atlas (EnergyMap) — source provenance shown on source page",
                "source_url": ENERGYMAP_SOURCE_URL,
                "official_source_url": SLDC_SOURCE_URL,
                "retrieved_at": checked_at,
                "reading_timestamp": reading_timestamp,
                "note": "Could not reliably extract both demand and observation timestamp. No sample value substituted. Open the source page to inspect the latest state snapshot."
            }), 503

        # Check how old the reading is before calling it recent.
        normalized_stamp = reading_timestamp.replace("Z", "+00:00")
        if re.search(r"[+-]\d{4}$", normalized_stamp):
            normalized_stamp = normalized_stamp[:-5] + normalized_stamp[-5:-2] + ":" + normalized_stamp[-2:]
        try:
            observed = datetime.fromisoformat(normalized_stamp)
            if observed.tzinfo is None:
                observed = observed.replace(tzinfo=datetime.now().astimezone().tzinfo)
            age_seconds = (datetime.now().astimezone() - observed.astimezone()).total_seconds()
            status = "live" if 0 <= age_seconds <= 3 * 60 * 60 else "stale"
        except Exception:
            status = "timestamp_unverified"

        return jsonify({
            "ok": True,
            "region": "Uttarakhand",
            "demand_mw": value,
            "data_status": status,
            "is_sample": False,
            "source": "India Energy Atlas (EnergyMap); source may use SLDC readings or modeled demand when SLDC data is unavailable",
            "source_url": ENERGYMAP_SOURCE_URL,
            "official_source_url": SLDC_SOURCE_URL,
            "retrieved_at": checked_at,
            "reading_timestamp": reading_timestamp,
            "note": "Source reading extracted from the public state page. Check the provenance on the source page: it may identify SLDC-sourced or modeled demand. Status is based on the observation timestamp, not page refresh time."
        })
    except Exception as exc:
        return jsonify({
            "ok": False,
            "region": "Uttarakhand",
            "demand_mw": None,
            "data_status": "data_unavailable",
            "is_sample": False,
            "source": "India Energy Atlas (EnergyMap)",
            "source_url": ENERGYMAP_SOURCE_URL,
            "official_source_url": SLDC_SOURCE_URL,
            "retrieved_at": checked_at,
            "reading_timestamp": None,
            "note": "Source could not be fetched (" + type(exc).__name__ + "). No sample value substituted."
        }), 503

@app.get("/api/health")
def health():
    return jsonify({"ok": True, "service": "GridMind backend", "mode": "educational simulation"})

@app.get("/api/grid")
def grid():
    return jsonify({
        "ok": True,
        "nodes": [{"id": key, **value} for key, value in NODES.items()],
        "edges": [{"from": a, "to": b, "cost": c} for a, b, c in EDGES],
        "note": "Illustrative virtual grid; not connected to a real electricity network."
    })

@app.post("/api/scenario")
def scenario():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"ok": False, "error": "Expected a JSON object"}), 400
    name = payload.get("scenario", "normal")
    allowed = {"normal", "demand", "solar", "failure", "combined"}
    if not isinstance(name, str) or name not in allowed:
        return jsonify({"ok": False, "error": "Unknown scenario", "allowed": sorted(allowed)}), 400
    return jsonify(make_result(name))

@app.post("/api/analyze")
def analyze():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"ok": False, "error": "Expected a JSON object"}), 400
    generation = payload.get("generation_mw", BASE_STATE["generation_mw"])
    demand = payload.get("demand_mw", BASE_STATE["demand_mw"])
    # Reject JSON booleans before float() converts them to 0.0 or 1.0.
    if isinstance(generation, bool) or isinstance(demand, bool):
        return jsonify({"ok": False, "error": "generation_mw and demand_mw must be numbers"}), 400
    try:
        generation = float(generation)
        demand = float(demand)
    except (TypeError, ValueError, OverflowError):
        return jsonify({"ok": False, "error": "generation_mw and demand_mw must be numbers"}), 400
    if not math.isfinite(generation) or not math.isfinite(demand):
        return jsonify({"ok": False, "error": "Power values must be finite"}), 400
    if generation < 0 or demand < 0:
        return jsonify({"ok": False, "error": "Power values cannot be negative"}), 400
    balance = generation - demand
    if balance >= 100:
        level, message = "OPTIMAL", "Generation comfortably exceeds demand in this simulation."
    elif balance >= 0:
        level, message = "WATCH", "Supply meets demand, but the reserve margin is limited."
    else:
        level, message = "SHORTFALL", "Simulated demand exceeds generation. Prioritize essential loads and review storage/reserve availability."
    return jsonify({"ok": True, "generation_mw": generation, "demand_mw": demand,
                    "balance_mw": round(balance, 2), "status": level, "recommendation": message})

@app.get("/api/route")
def route():
    start = request.args.get("start", "plant")
    end = request.args.get("end", "hospital")
    if start not in NODES or end not in NODES:
        return jsonify({"ok": False, "error": "Unknown node id", "valid_nodes": list(NODES)}), 400
    result = shortest_path(start, end)
    return jsonify({"ok": True, **result})

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
