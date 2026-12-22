# GridMind

GRIDMIND - AI-BASED SMART ELECTRICITY GRID AGENT SYSTEM
ShockSquad | Educational practical model

RUN ON MAC
1. Extract this ZIP.
2. Open Terminal and move into the extracted project folder:
   cd ~/Downloads/GridMind_Uttarakhand_Real_Demand
   (If you extracted it elsewhere, use that folder path.)
3. Create and activate a virtual environment (recommended):
   python3 -m venv .venv
   source .venv/bin/activate
4. Install dependencies:
   pip install -r requirements.txt
5. Start the app:
   python3 app.py
6. Open http://127.0.0.1:5000

INPUT-DRIVEN ROUTING PRACTICAL
- Go to Grid topology / Network map.
- Select a destination, enter requested MW and available generation MW.
- Choose a failed transmission link if you want to test a fault.
- Submit the form. The result opens in a separate browser tab.
- Results show the selected route or alternate route, power balance, fault, and recommendation.

DATA STRUCTURES / ALGORITHMS
- Graph: models grid nodes and transmission links.
- Priority queue (heap): used by Dijkstra shortest-path search.
- Dictionary: stores node metadata and adjacency information.
- Input validation: rejects negative or invalid MW values.

IMPORTANT LIMITATION
This is an educational simulation with a virtual network. MW values are user-provided inputs, not verified live utility measurements. It does not operate or control real electrical infrastructure, and its path cost is a relative teaching value, not a power-flow calculation. The public demand connector may be unavailable or stale; do not label a reading as live unless its source timestamp and provenance are verified.


Public portfolio version: team photographs omitted; initials used instead.
