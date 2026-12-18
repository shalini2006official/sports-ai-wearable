"""
server.py
Unified REST API for the Sports AI Wearable platform (Software-Only Demo Mode + Optional Hardware).
"""
import json
import math
import os
import shutil
import time
import uuid

from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash
from werkzeug.utils import secure_filename

from ai.frame_extractor import extract_frames
from ai.gemini_coach import (
    compute_readiness_score,
    generate_coaching_advice,
    is_gemini_available,
)
from ai.predict import predict_fatigue
from ai.video_analyzer import analyze_video_biomechanics
from ai.vision_coach import enrich_video_report_with_gemini
from database.crud import (
    create_user,
    get_all_sessions,
    get_latest_session,
    get_latest_video_analysis,
    get_user_by_email,
    get_user_by_id,
    get_video_history,
    save_session,
    save_video_analysis,
    seed_default_users_if_empty,
    seed_demo_sessions_if_empty,
)
from database.database import init_db
from report_generator import generate_report
from sensors.simulate_data import CONDITIONS, DemoAthleteSimulator

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
FRAMES_FOLDER = os.path.join(BASE_DIR, "frames")
os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(FRAMES_FOLDER, exist_ok=True)

ALLOWED_VIDEO_EXTS = {".mp4", ".mov", ".avi", ".webm", ".mkv", ".m4v"}
MAX_VIDEO_BYTES = 100 * 1024 * 1024  # 100 MB

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "sports-ai-wearable-dev-secret-key")
token_serializer = URLSafeTimedSerializer(app.secret_key)
app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
app.config["MAX_CONTENT_LENGTH"] = MAX_VIDEO_BYTES

init_db(app)
CORS(app, resources={r"/*": {"origins": "*"}})

with app.app_context():
    seed_demo_sessions_if_empty()
    seed_default_users_if_empty()

simulator = DemoAthleteSimulator()
last_db_save_ts = 0.0
DB_SAVE_INTERVAL_SEC = 10.0
latest_telemetry_cache = None


def _build_live_payload(sim_data: dict) -> dict:
    hr = sim_data["heart_rate"]
    spo2 = sim_data["spo2"]
    steps = sim_data["steps"]
    activity = sim_data["activity"]
    temperature = sim_data["temperature"]
    cadence = sim_data["cadence"]
    stride_length = sim_data["stride_length"]
    posture = sim_data["posture"]
    spine_tilt = sim_data["spine_tilt"]

    # ML fatigue prediction using existing trained model
    ml_fatigue = predict_fatigue(
        heart_rate=hr,
        spo2=spo2,
        steps=steps,
        activity=activity,
        temperature=temperature,
        cadence=cadence,
        stride_length=stride_length,
        posture=posture,
    )

    # Blend ML fatigue with physiological condition markers so condition switches are responsive
    cond = sim_data["condition"]
    if cond == "high_fatigue":
        fatigue = round(max(ml_fatigue, min(95.0, 68.0 + (hr - 155) * 0.45)), 1)
    elif cond == "recovery":
        fatigue = round(min(ml_fatigue, max(12.0, 26.0 - (99 - hr) * 0.15)), 1)
    elif cond == "intense":
        fatigue = round(max(35.0, min(85.0, ml_fatigue * 0.65 + 22.0)), 1)
    else:
        fatigue = round(max(15.0, min(75.0, ml_fatigue * 0.7 + 12.0)), 1)

    hr_zone = round((hr / 190.0) * 100.0, 1)
    performance = round(
        min(99, max(38, 100 - fatigue * 0.32 + (9 if 55 <= hr_zone <= 82 else -4)))
    )
    fitness = round(max(40, min(99, 96 - fatigue * 0.28 + (spo2 - 95) * 1.2)))

    readiness_score = compute_readiness_score({
        "heart_rate": hr,
        "spo2": spo2,
        "fatigue": fatigue,
        "performance": performance,
    })

    alert_level = "info"
    if hr_zone > 88 or spo2 < 94.5 or fatigue >= 72:
        alert_level = "critical"
    elif hr_zone > 75 or fatigue >= 50:
        alert_level = "warning"

    ax, ay, az = sim_data["accel_x"], sim_data["accel_y"], sim_data["accel_z"]
    movement = round(math.sqrt(ax ** 2 + ay ** 2) * 10.0, 1)

    return {
        "mode": "demo",
        "condition": cond,
        "condition_label": sim_data["condition_label"],
        "hr": hr,
        "spo2": spo2,
        "fitness": fitness,
        "fatigue": fatigue,
        "performance": performance,
        "readiness_score": readiness_score,
        "hr_zone_pct": hr_zone,
        "alert_level": alert_level,
        "activity": activity,
        "steps": steps,
        "temperature": temperature,
        "posture": posture,
        "spine_tilt": spine_tilt,
        "stride_length": stride_length,
        "cadence": cadence,
        "movement": movement,
        "accel": {"x": ax, "y": ay, "z": az},
        "gyro": {
            "x": sim_data["gyro_x"],
            "y": sim_data["gyro_y"],
            "z": sim_data["gyro_z"],
        },
        "sources": {"wrist": "simulated", "mode": "demo"},
        "timestamp": sim_data["timestamp"],
    }


@app.route("/", methods=["GET"])
def index():
    return jsonify({
        "message": "Sports AI Wearable API is running (Software Demo Mode)",
        "status": "ok",
        "endpoints": [
            "/api/health",
            "/api/sensors/live",
            "/api/demo/condition",
            "/api/sessions",
            "/api/analytics/summary",
            "/api/coach",
            "/api/video",
            "/api/video/history",
            "/api/report",
        ],
    })


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "backend": "online",
        "mode": "demo",
        "ai_service": "available" if is_gemini_available() else "local_fallback",
        "condition": simulator.condition,
        "time": time.strftime("%H:%M:%S"),
    })


def _issue_auth_token(user) -> str:
    return token_serializer.dumps({"user_id": user.id, "role": user.role, "email": user.email})


def _verify_auth_token(token: str):
    if not token:
        return None
    try:
        data = token_serializer.loads(token, max_age=60 * 60 * 24 * 7)  # 7 days
        return get_user_by_id(data.get("user_id"))
    except (BadSignature, SignatureExpired):
        return None


@app.route("/api/auth/login", methods=["POST"])
def auth_login():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""
    requested_role = (body.get("role") or "").strip().lower()

    if not email or not password:
        return jsonify({"error": "Please enter both email and password."}), 400

    user = get_user_by_email(email)
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    if requested_role and user.role != requested_role:
        expected_label = "Coach" if user.role == "coach" else "Player"
        return jsonify({
            "error": f"This account is registered as a {expected_label}. Please switch to {expected_label} Login."
        }), 403

    token = _issue_auth_token(user)
    return jsonify({
        "token": token,
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
        },
    })


@app.route("/api/auth/register", methods=["POST"])
def auth_register():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""
    name = (body.get("name") or "").strip()
    role = (body.get("role") or "player").strip().lower()

    if role not in ("player", "coach"):
        return jsonify({"error": "Role must be 'player' or 'coach'."}), 400
    if not email or "@" not in email:
        return jsonify({"error": "Please provide a valid email address."}), 400
    if len(password) < 4:
        return jsonify({"error": "Password must be at least 4 characters."}), 400
    if not name:
        name = email.split("@")[0].replace(".", " ").title()

    if get_user_by_email(email):
        return jsonify({"error": "An account with this email already exists."}), 409

    user = create_user(email=email, password=password, name=name, role=role)
    token = _issue_auth_token(user)
    return jsonify({
        "token": token,
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
        },
    }), 201


@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "").strip() if auth_header.startswith("Bearer ") else ""
    user = _verify_auth_token(token)
    if not user:
        return jsonify({"error": "Invalid or expired session."}), 401
    return jsonify({
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
        }
    })


@app.route("/api/auth/logout", methods=["POST"])
def auth_logout():
    return jsonify({"status": "ok"})


@app.route("/api/sensors/live", methods=["GET"])
def live():
    global last_db_save_ts, latest_telemetry_cache

    sim_data = simulator.step()
    payload = _build_live_payload(sim_data)
    latest_telemetry_cache = payload

    now = time.time()
    if now - last_db_save_ts >= DB_SAVE_INTERVAL_SEC:
        save_session({
            "heart_rate": payload["hr"],
            "spo2": payload["spo2"],
            "fatigue": payload["fatigue"],
            "performance": payload["performance"],
            "activity": payload["activity"],
            "posture": payload["posture"],
            "steps": payload["steps"],
            "cadence": payload["cadence"],
            "stride_length": payload["stride_length"],
            "temperature": payload["temperature"],
            "condition": payload["condition"],
        })
        last_db_save_ts = now

    return jsonify(payload)


@app.route("/api/demo/condition", methods=["GET", "POST"])
def demo_condition():
    global last_db_save_ts, latest_telemetry_cache
    if request.method == "GET":
        return jsonify({
            "condition": simulator.condition,
            "available": [{"key": k, "label": v["label"]} for k, v in CONDITIONS.items()],
        })

    body = request.get_json(silent=True) or {}
    cond = body.get("condition", "normal")
    if cond not in CONDITIONS:
        return jsonify({"error": f"Unknown condition '{cond}'"}), 400

    simulator.set_condition(cond)
    sim_data = simulator.step()
    payload = _build_live_payload(sim_data)
    latest_telemetry_cache = payload

    save_session({
        "heart_rate": payload["hr"],
        "spo2": payload["spo2"],
        "fatigue": payload["fatigue"],
        "performance": payload["performance"],
        "activity": payload["activity"],
        "posture": payload["posture"],
        "steps": payload["steps"],
        "cadence": payload["cadence"],
        "stride_length": payload["stride_length"],
        "temperature": payload["temperature"],
        "condition": payload["condition"],
    })
    last_db_save_ts = time.time()
    return jsonify(payload)


@app.route("/api/sessions", methods=["GET"])
def sessions():
    rows = get_all_sessions(limit=60)
    data = [
        {
            "id": s.id,
            "timestamp": s.timestamp.isoformat() if s.timestamp else "",
            "heart_rate": s.heart_rate,
            "spo2": s.spo2,
            "fatigue": s.fatigue,
            "performance": s.performance,
            "activity": s.activity,
            "posture": s.posture,
            "steps": s.steps,
            "cadence": s.cadence,
            "stride_length": s.stride_length,
            "temperature": s.temperature,
            "condition": getattr(s, "condition", "normal") or "normal",
        }
        for s in rows
    ]
    return jsonify(data)


@app.route("/api/analytics/summary", methods=["GET"])
def analytics_summary():
    rows = get_all_sessions(limit=30)
    if not rows:
        return jsonify({"weekly": [], "progress": None, "averages": {}})

    # Group by date for weekly summary
    by_day = {}
    for s in rows:
        day_str = s.timestamp.strftime("%Y-%m-%d") if s.timestamp else "Today"
        by_day.setdefault(day_str, []).append(s)

    weekly = []
    for day_str in sorted(by_day.keys())[-7:]:
        items = by_day[day_str]
        weekly.append({
            "date": day_str,
            "avg_hr": round(sum(x.heart_rate or 0 for x in items) / len(items), 1),
            "avg_spo2": round(sum(x.spo2 or 0 for x in items) / len(items), 1),
            "avg_fatigue": round(sum(x.fatigue or 0 for x in items) / len(items), 1),
            "avg_performance": round(sum(x.performance or 0 for x in items) / len(items), 1),
            "total_steps": max((x.steps or 0) for x in items),
            "sessions_count": len(items),
        })

    latest = rows[0]
    previous = rows[1] if len(rows) > 1 else rows[0]
    progress = {
        "latest_id": latest.id,
        "previous_id": previous.id,
        "performance_delta": round((latest.performance or 0) - (previous.performance or 0), 1),
        "fatigue_delta": round((latest.fatigue or 0) - (previous.fatigue or 0), 1),
        "hr_delta": round((latest.heart_rate or 0) - (previous.heart_rate or 0), 1),
        "spo2_delta": round((latest.spo2 or 0) - (previous.spo2 or 0), 1),
    }

    averages = {
        "heart_rate": round(sum(x.heart_rate or 0 for x in rows) / len(rows), 1),
        "spo2": round(sum(x.spo2 or 0 for x in rows) / len(rows), 1),
        "fatigue": round(sum(x.fatigue or 0 for x in rows) / len(rows), 1),
        "performance": round(sum(x.performance or 0 for x in rows) / len(rows), 1),
    }

    return jsonify({"weekly": weekly, "progress": progress, "averages": averages})


@app.route("/api/coach", methods=["GET", "POST"])
def ai_coach():
    body = request.get_json(silent=True) if request.method == "POST" else None
    if body and "heart_rate" in body:
        workout = body
    elif latest_telemetry_cache is not None:
        t = latest_telemetry_cache
        workout = {
            "heart_rate": t["hr"],
            "spo2": t["spo2"],
            "fatigue": t["fatigue"],
            "performance": t["performance"],
            "activity": t["activity"],
            "steps": t["steps"],
            "cadence": t["cadence"],
            "stride_length": t["stride_length"],
            "temperature": t["temperature"],
            "posture": t["posture"],
        }
    else:
        latest = get_latest_session()
        if latest is not None:
            workout = {
                "heart_rate": latest.heart_rate,
                "spo2": latest.spo2,
                "fatigue": latest.fatigue,
                "performance": latest.performance,
                "activity": latest.activity,
                "steps": latest.steps,
                "cadence": latest.cadence,
                "stride_length": latest.stride_length,
                "temperature": latest.temperature,
                "posture": latest.posture,
            }
        else:
            sim_data = simulator.step()
            payload = _build_live_payload(sim_data)
            workout = {
                "heart_rate": payload["hr"],
                "spo2": payload["spo2"],
                "fatigue": payload["fatigue"],
                "performance": payload["performance"],
                "activity": payload["activity"],
                "steps": payload["steps"],
                "cadence": payload["cadence"],
                "stride_length": payload["stride_length"],
                "temperature": payload["temperature"],
                "posture": payload["posture"],
            }

    result = generate_coaching_advice(workout)
    result["metrics"] = workout
    return jsonify(result)


@app.route("/api/video", methods=["POST"])
def upload_video():
    if "video" not in request.files:
        return jsonify({"error": "No video file provided in request."}), 400

    file = request.files["video"]
    if not file or file.filename == "":
        return jsonify({"error": "No video file selected."}), 400

    orig_name = secure_filename(file.filename)
    ext = os.path.splitext(orig_name)[1].lower()
    if ext not in ALLOWED_VIDEO_EXTS:
        return jsonify({
            "error": f"Unsupported video format '{ext}'. Supported formats: MP4, MOV, AVI, WebM, MKV."
        }), 400

    unique_name = f"{uuid.uuid4().hex[:8]}_{orig_name}"
    video_path = os.path.join(app.config["UPLOAD_FOLDER"], unique_name)
    file.save(video_path)

    run_frames_dir = os.path.join(FRAMES_FOLDER, uuid.uuid4().hex[:8])
    try:
        cv_result = analyze_video_biomechanics(video_path)
        cv_result["filename"] = orig_name

        if is_gemini_available():
            extract_frames(video_path, output_folder=run_frames_dir, interval=20)
            cv_result = enrich_video_report_with_gemini(run_frames_dir, cv_result)

        saved = save_video_analysis(cv_result)
        cv_result["id"] = saved.id
        cv_result["timestamp"] = saved.timestamp.isoformat() if saved.timestamp else ""

        return jsonify({
            "message": "Video analyzed successfully",
            "analysis": cv_result["summary"],
            "result": cv_result,
        })
    except ValueError as ve:
        return jsonify({"error": str(ve)}), 400
    except Exception as e:
        print("Video analysis error:", e)
        return jsonify({"error": f"Unable to process video: {str(e)}"}), 500
    finally:
        if os.path.isdir(run_frames_dir):
            shutil.rmtree(run_frames_dir, ignore_errors=True)


@app.route("/api/video/history", methods=["GET"])
def video_history():
    records = get_video_history(limit=25)
    items = []
    for r in records:
        items.append({
            "id": r.id,
            "timestamp": r.timestamp.isoformat() if r.timestamp else "",
            "filename": r.filename,
            "duration_sec": r.duration_sec,
            "total_frames": r.total_frames,
            "posture_score": r.posture_score,
            "balance_score": r.balance_score,
            "consistency_score": r.consistency_score,
            "movement_quality": r.movement_quality,
            "overall_score": r.overall_score,
            "injury_risk": r.injury_risk,
            "source": r.source,
            "summary": r.summary,
            "observations": json.loads(r.observations_json or "[]"),
            "suggestions": json.loads(r.suggestions_json or "[]"),
            "frame_metrics": json.loads(r.frame_metrics_json or "[]"),
        })
    return jsonify(items)


@app.route("/api/report", methods=["GET"])
def download_report():
    latest = get_latest_session()
    if latest is None:
        sim_data = simulator.step()
        payload = _build_live_payload(sim_data)
        sensor = {
            "heart_rate": payload["hr"],
            "spo2": payload["spo2"],
            "fatigue": payload["fatigue"],
            "performance": payload["performance"],
            "readiness_score": payload["readiness_score"],
            "activity": payload["activity"],
            "steps": payload["steps"],
            "cadence": payload["cadence"],
            "stride_length": payload["stride_length"],
            "temperature": payload["temperature"],
            "posture": payload["posture"],
        }
    else:
        sensor = {
            "heart_rate": latest.heart_rate,
            "spo2": latest.spo2,
            "fatigue": latest.fatigue,
            "performance": latest.performance,
            "readiness_score": compute_readiness_score({
                "heart_rate": latest.heart_rate,
                "spo2": latest.spo2,
                "fatigue": latest.fatigue,
                "performance": latest.performance,
            }),
            "activity": latest.activity,
            "steps": latest.steps,
            "cadence": latest.cadence,
            "stride_length": latest.stride_length,
            "temperature": latest.temperature,
            "posture": latest.posture,
        }

    coach = generate_coaching_advice(sensor)
    latest_vid = get_latest_video_analysis()
    vid_summary = latest_vid.summary if latest_vid else ""

    pdf_path = generate_report(sensor, coach.get("advice", ""), vid_summary)
    return send_file(
        pdf_path,
        as_attachment=True,
        download_name="Sports_AI_Report.pdf",
    )


if __name__ == "__main__":
    print("=" * 60)
    print("  Sports AI Wearable — Software-Only Demo & API Server")
    print("  Running on http://127.0.0.1:5000")
    print("=" * 60)
    app.run(host="0.0.0.0", port=5000, debug=False)
