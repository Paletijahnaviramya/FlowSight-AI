import json, os, uuid
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from dotenv import load_dotenv
from .database import Base, engine, get_db
from .models import Analysis
from .analysis import analyze_video

load_dotenv()
Base.metadata.create_all(bind=engine)
UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
MAX_MB = int(os.getenv("MAX_UPLOAD_MB", "150"))
ALLOWED = {".mp4", ".avi", ".mov", ".mkv", ".m4v"}

app = FastAPI(title="FlowSight AI API", version="1.0.0",
              description="Prototype traffic-video analytics API")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173","http://127.0.0.1:5173"],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

def serialize(row):
    return {
        "id": row.id, "filename": row.filename,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "duration_seconds": row.duration_seconds, "sampled_frames": row.sampled_frames,
        "total_detections": row.total_detections, "unique_vehicles": row.unique_vehicles,
        "peak_vehicles": row.peak_vehicles, "congestion_level": row.congestion_level,
        "vehicle_counts": json.loads(row.vehicle_counts or "{}"),
        "events": json.loads(row.events or "[]"),
        "recommendation": json.loads(row.recommendation or "{}"), "status": row.status
    }

@app.get("/api/health")
def health():
    return {"status":"ok", "service":"FlowSight AI"}

@app.post("/api/analyses")
async def create_analysis(video: UploadFile = File(...), db: Session = Depends(get_db)):
    suffix = Path(video.filename or "").suffix.lower()
    if suffix not in ALLOWED:
        raise HTTPException(400, "Unsupported video format. Use MP4, AVI, MOV, MKV or M4V.")
    content = await video.read()
    if len(content) > MAX_MB * 1024 * 1024:
        raise HTTPException(413, f"File exceeds {MAX_MB} MB limit.")
    if not content:
        raise HTTPException(400, "The uploaded file is empty.")
    safe_name = f"{uuid.uuid4().hex}{suffix}"
    path = UPLOAD_DIR / safe_name
    path.write_bytes(content)
    try:
        result = analyze_video(str(path))
        row = Analysis(filename=video.filename[:255], duration_seconds=result["duration_seconds"],
            sampled_frames=result["sampled_frames"], total_detections=result["total_detections"],
            unique_vehicles=result["unique_vehicles"], peak_vehicles=result["peak_vehicles"],
            congestion_level=result["congestion_level"], vehicle_counts=json.dumps(result["vehicle_counts"]),
            events=json.dumps(result["events"]), recommendation=json.dumps(result["recommendation"]))
        db.add(row); db.commit(); db.refresh(row)
        output = serialize(row)
        output["count_note"] = result["count_note"]
        output["video_dimensions"] = f'{result["video_width"]} × {result["video_height"]}'
        return output
    except Exception as exc:
        path.unlink(missing_ok=True)
        if isinstance(exc, HTTPException): raise
        raise HTTPException(500, f"Analysis failed: {str(exc)}. Check backend logs and YOLO model setup.")

@app.get("/api/analyses")
def list_analyses(db: Session = Depends(get_db)):
    rows = db.query(Analysis).order_by(Analysis.created_at.desc()).limit(50).all()
    return [serialize(r) for r in rows]

@app.get("/api/analyses/{analysis_id}")
def get_analysis(analysis_id: int, db: Session = Depends(get_db)):
    row = db.get(Analysis, analysis_id)
    if not row: raise HTTPException(404, "Analysis not found.")
    return serialize(row)

@app.delete("/api/analyses/{analysis_id}")
def delete_analysis(analysis_id: int, db: Session = Depends(get_db)):
    row = db.get(Analysis, analysis_id)
    if not row: raise HTTPException(404, "Analysis not found.")
    db.delete(row); db.commit()
    return {"deleted": True, "id": analysis_id}
