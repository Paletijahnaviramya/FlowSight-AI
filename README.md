# FlowSight AI — Intelligent Traffic Analysis

A full-stack traffic intelligence prototype that analyzes uploaded road videos, detects and tracks vehicles, estimates traffic density and congestion, flags selected visible traffic-rule indicators, and recommends an adaptive signal plan.

## What it does
- Upload MP4/AVI/MOV traffic footage.
- Detect vehicles with YOLOv8 (Ultralytics) and track IDs across frames.
- Estimate vehicle counts, per-class counts, peak density, and congestion level.
- Flag **possible** wrong-way movement and stop-line crossing indicators when configured.
- Produce an explainable green-time recommendation from observed lane demand.
- Store analysis summaries in PostgreSQL (or SQLite for a quick local start).
- Browse analysis history in a React dashboard.

> **Important:** This is a decision-support prototype, not an enforcement system. Video-only indicators can be wrong due to camera angle, occlusion, perspective, and tracking errors. It does not identify drivers or issue real-world fines. Signal timings are illustrative recommendations; never connect them to live traffic controllers without traffic-engineering validation and safety approvals.

## Stack
- Frontend: React, TypeScript, Vite, Tailwind CSS, Recharts, Lucide
- Backend: Python, FastAPI, OpenCV, Ultralytics YOLO, SQLAlchemy
- Database: PostgreSQL (Docker Compose) or SQLite (default)
- Video processing: YOLO detection + ByteTrack tracking

## Requirements
- Python 3.10–3.12 recommended (Ultralytics/PyTorch compatibility varies by OS)
- Node.js 20+
- For GPU acceleration, install a PyTorch build matching your CUDA version. CPU inference works but can be slow.
- A sample road video. Use footage you own or have permission to process.

## Quick start — Windows PowerShell

### 1. Backend
```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload
```
API: http://127.0.0.1:8000  
Swagger docs: http://127.0.0.1:8000/docs

The first analysis may download the configured YOLO model (`yolov8n.pt`) automatically. For an offline setup, place the model file at `backend/models/yolov8n.pt` and set `YOLO_MODEL=models/yolov8n.pt` in `.env`.

### 2. Frontend (new terminal)
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open the Vite URL shown (usually http://localhost:5173).

### 3. PostgreSQL (optional)
From the project root:
```powershell
docker compose up -d db
```
Then set `DATABASE_URL=postgresql+psycopg://flowsight:flowsight_dev@localhost:5432/flowsight` in `backend/.env`, and restart the backend. If no DATABASE_URL is set, SQLite is used automatically.

## API endpoints
- `GET /api/health` — service status
- `POST /api/analyses` — upload a video and start analysis (synchronous; keep clips short for demo)
- `GET /api/analyses` — list saved analyses
- `GET /api/analyses/{id}` — fetch one analysis
- `DELETE /api/analyses/{id}` — delete one analysis and its uploaded file

## Detection notes
- COCO classes used: car, motorcycle, bus, truck, bicycle.
- Tracking uses Ultralytics' ByteTrack integration. Track IDs are used to estimate unique vehicles; counts are approximate.
- Congestion is estimated using vehicle density per sampled frame and configurable thresholds.
- Possible wrong-way movement is flagged only when a track's net direction conflicts with the configured expected direction. Set `EXPECTED_DIRECTION=down` or `up` in `.env`; default is disabled.
- Stop-line crossing is a **proxy** based on a configured horizontal line and vehicle-centre movement. Set `STOP_LINE_Y` as a normalized value (0–1); default is disabled.
- Signal recommendation allocates green time by lane demand with configurable min/max bounds. It is a heuristic, not a validated traffic-control algorithm.

## Project structure
```text
FlowSight_AI/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── analysis.py
│   │   ├── database.py
│   │   └── models.py
│   ├── uploads/.gitkeep
│   ├── models/.gitkeep
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── main.tsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── .env.example
└── docker-compose.yml
```

## Good next upgrades
1. Add camera calibration and perspective-aware road occupancy.
2. Add lane polygons and per-lane tracking rather than a single-frame estimate.
3. Train/fine-tune on a licensed traffic dataset from the target region.
4. Add async job queue (Celery/Redis) for long videos.
5. Add authentication, role-based access, and audit logs before multi-user deployment.
6. Add annotated preview clips and downloadable PDF reports.

## Troubleshooting
- `No module named ultralytics`: activate the backend venv and run `pip install -r requirements.txt`.
- Model download blocked: download `yolov8n.pt` separately and place it in `backend/models/`.
- `torch` install issues: use Python 3.11 and follow the official PyTorch install selector for your machine.
- Frontend cannot connect: ensure backend is running on port 8000 and `VITE_API_URL=http://127.0.0.1:8000` is set.
- Large uploads: increase `MAX_UPLOAD_MB` in backend `.env`; keep demo videos short.
