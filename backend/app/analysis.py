import os, json, math
from collections import Counter, defaultdict
from pathlib import Path
import cv2
from ultralytics import YOLO

VEHICLE_CLASSES = {1: "bicycle", 2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}
_model = None

def get_model():
    global _model
    if _model is None:
        model_path = os.getenv("YOLO_MODEL", "yolov8n.pt")
        _model = YOLO(model_path)
    return _model

def recommend_signal(counts, min_green=10, max_green=60):
    # Demand-weighted split. This is an illustrative heuristic, not an engineering standard.
    lanes = counts if counts else {"Main approach": 0}
    weights = {k: max(1, int(v)) for k, v in lanes.items()}
    total = sum(weights.values())
    result = {}
    for lane, demand in weights.items():
        seconds = round( min_green + (max_green - min_green) * (demand / max(total, 1)) )
        result[lane] = max(min_green, min(max_green, seconds))
    return {
        "method": "Demand-weighted heuristic",
        "green_seconds": result,
        "note": "Illustrative only. Validate with traffic engineers before any real-world use."
    }

def analyze_video(path: str):
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise ValueError("The uploaded file could not be opened as a video.")
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    duration = frame_count / fps if fps > 0 else 0
    every = max(1, int(os.getenv("SAMPLE_EVERY_N_FRAMES", "3")))
    conf = float(os.getenv("CONFIDENCE_THRESHOLD", "0.35"))
    model = get_model()

    counts = Counter()
    unique_ids = set()
    events = []
    sampled = 0
    total_detections = 0
    peak = 0
    frame_index = 0
    track_positions = defaultdict(list)
    expected = os.getenv("EXPECTED_DIRECTION", "disabled").lower()
    stop_line = os.getenv("STOP_LINE_Y", "disabled").lower()
    stop_y = None if stop_line == "disabled" else float(stop_line)

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if frame_index % every == 0:
            sampled += 1
            result = model.track(frame, persist=True, tracker="bytetrack.yaml", conf=conf, verbose=False)[0]
            current = 0
            if result.boxes is not None and len(result.boxes) > 0:
                boxes = result.boxes
                for i in range(len(boxes)):
                    cls_id = int(boxes.cls[i].item())
                    if cls_id not in VEHICLE_CLASSES:
                        continue
                    label = VEHICLE_CLASSES[cls_id]
                    counts[label] += 1
                    total_detections += 1
                    current += 1
                    tid = int(boxes.id[i].item()) if boxes.id is not None else None
                    if tid is not None:
                        unique_ids.add(tid)
                        xyxy = boxes.xyxy[i].tolist()
                        center_x = (xyxy[0] + xyxy[2]) / 2
                        center_y = (xyxy[1] + xyxy[3]) / 2
                        track_positions[tid].append((center_x / max(width,1), center_y / max(height,1)))
            peak = max(peak, current)
        frame_index += 1
    cap.release()

    # Optional proxy indicators; use only when camera direction/line are configured.
    if expected in ("up", "down"):
        for tid, pts in track_positions.items():
            if len(pts) >= 5:
                dy = pts[-1][1] - pts[0][1]
                wrong = (expected == "down" and dy < -0.12) or (expected == "up" and dy > 0.12)
                if wrong:
                    events.append({"type":"possible_wrong_way", "track_id":tid,
                                   "description":"Track direction conflicts with configured camera direction.",
                                   "confidence":"review_required"})
    if stop_y is not None:
        for tid, pts in track_positions.items():
            if len(pts) >= 2 and (pts[0][1] - stop_y) * (pts[-1][1] - stop_y) < 0:
                events.append({"type":"possible_stop_line_crossing", "track_id":tid,
                               "description":"Tracked vehicle centre crossed the configured horizontal reference line.",
                               "confidence":"review_required"})

    # Average unique tracks if tracker IDs are available; otherwise use approximate class detections.
    unique = len(unique_ids) if unique_ids else 0
    density = peak / max(1, sampled)
    if peak >= 18 or density >= 0.55:
        congestion = "Heavy"
    elif peak >= 9 or density >= 0.28:
        congestion = "Moderate"
    else:
        congestion = "Light"

    # Detection counts are per sampled frame, so label as observations rather than unique vehicles.
    rec = recommend_signal({"Observed demand": unique or peak},
        int(os.getenv("MIN_GREEN_SECONDS", "10")), int(os.getenv("MAX_GREEN_SECONDS", "60")))
    return {
        "duration_seconds": round(duration, 2), "sampled_frames": sampled,
        "total_detections": total_detections, "unique_vehicles": unique,
        "peak_vehicles": peak, "congestion_level": congestion,
        "vehicle_counts": dict(counts), "events": events,
        "recommendation": rec, "video_width": width, "video_height": height,
        "count_note": "Vehicle class counts are detections across sampled frames, not unique vehicle totals."
    }
