import json
from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash
from database.database import db
from database.models import WorkoutSession, VideoAnalysisRecord, User


def save_session(data):
    session = WorkoutSession(
        timestamp=data.get("timestamp") or datetime.utcnow(),
        heart_rate=data.get("heart_rate"),
        spo2=data.get("spo2"),
        fatigue=data.get("fatigue"),
        performance=data.get("performance"),
        activity=data.get("activity"),
        posture=data.get("posture"),
        steps=data.get("steps"),
        cadence=data.get("cadence"),
        stride_length=data.get("stride_length"),
        temperature=data.get("temperature"),
        condition=data.get("condition", "normal"),
    )

    db.session.add(session)
    db.session.commit()
    return session


def get_all_sessions(limit=100):
    return (
        WorkoutSession.query.order_by(WorkoutSession.id.desc())
        .limit(limit)
        .all()
    )


def get_latest_session():
    return WorkoutSession.query.order_by(WorkoutSession.id.desc()).first()


def seed_demo_sessions_if_empty():
    """Populate realistic 7-day demo workout sessions if the DB has fewer than 5 rows."""
    count = WorkoutSession.query.count()
    if count >= 5:
        return

    now = datetime.utcnow()
    samples = [
        {"days_ago": 6, "hr": 128, "spo2": 98.2, "fatigue": 34, "perf": 84, "act": "Running", "posture": "Good", "steps": 4200, "cadence": 158, "stride": 1.18, "temp": 36.8, "cond": "normal"},
        {"days_ago": 5, "hr": 152, "spo2": 96.8, "fatigue": 58, "perf": 88, "act": "Sprinting", "posture": "Good", "steps": 6150, "cadence": 176, "stride": 1.38, "temp": 37.2, "cond": "intense"},
        {"days_ago": 4, "hr": 98, "spo2": 98.8, "fatigue": 22, "perf": 79, "act": "Walking", "posture": "Good", "steps": 2400, "cadence": 108, "stride": 0.76, "temp": 36.5, "cond": "recovery"},
        {"days_ago": 3, "hr": 141, "spo2": 97.4, "fatigue": 46, "perf": 86, "act": "Running", "posture": "Good", "steps": 5300, "cadence": 164, "stride": 1.24, "temp": 37.0, "cond": "normal"},
        {"days_ago": 2, "hr": 169, "spo2": 94.9, "fatigue": 77, "perf": 72, "act": "Sprinting", "posture": "Fair", "steps": 7400, "cadence": 182, "stride": 1.42, "temp": 37.6, "cond": "high_fatigue"},
        {"days_ago": 1, "hr": 106, "spo2": 98.5, "fatigue": 28, "perf": 82, "act": "Walking", "posture": "Good", "steps": 3100, "cadence": 114, "stride": 0.82, "temp": 36.6, "cond": "recovery"},
        {"days_ago": 0, "hr": 134, "spo2": 97.9, "fatigue": 39, "perf": 89, "act": "Running", "posture": "Good", "steps": 4850, "cadence": 166, "stride": 1.28, "temp": 36.9, "cond": "normal"},
    ]
    for s in samples:
        save_session({
            "timestamp": now - timedelta(days=s["days_ago"], hours=2),
            "heart_rate": s["hr"],
            "spo2": s["spo2"],
            "fatigue": s["fatigue"],
            "performance": s["perf"],
            "activity": s["act"],
            "posture": s["posture"],
            "steps": s["steps"],
            "cadence": s["cadence"],
            "stride_length": s["stride"],
            "temperature": s["temp"],
            "condition": s["cond"],
        })


def save_video_analysis(data):
    record = VideoAnalysisRecord(
        filename=data.get("filename", "video.mp4"),
        duration_sec=data.get("duration_sec", 0.0),
        total_frames=data.get("total_frames", 0),
        posture_score=data.get("posture_score", 0.0),
        balance_score=data.get("balance_score", 0.0),
        consistency_score=data.get("consistency_score", 0.0),
        movement_quality=data.get("movement_quality", 0.0),
        overall_score=data.get("overall_score", 0.0),
        injury_risk=data.get("injury_risk", "Low"),
        source=data.get("source", "local_cv"),
        summary=data.get("summary", ""),
        observations_json=json.dumps(data.get("observations", [])),
        suggestions_json=json.dumps(data.get("suggestions", [])),
        frame_metrics_json=json.dumps(data.get("frame_metrics", [])),
    )
    db.session.add(record)
    db.session.commit()
    return record


def get_video_history(limit=20):
    return (
        VideoAnalysisRecord.query.order_by(VideoAnalysisRecord.id.desc())
        .limit(limit)
        .all()
    )


def get_latest_video_analysis():
    return VideoAnalysisRecord.query.order_by(VideoAnalysisRecord.id.desc()).first()


def get_user_by_email(email: str):
    if not email:
        return None
    return User.query.filter_by(email=email.strip().lower()).first()


def get_user_by_id(user_id: int):
    return User.query.get(user_id)


def create_user(email: str, password: str, name: str, role: str = "player"):
    user = User(
        email=email.strip().lower(),
        password_hash=generate_password_hash(password),
        name=name.strip(),
        role=role.strip().lower(),
    )
    db.session.add(user)
    db.session.commit()
    return user


def seed_default_users_if_empty():
    """Ensure default Coach and Player accounts exist in the database."""
    if not get_user_by_email("coach@club.io"):
        create_user("coach@club.io", "coach123", "Coach Delgado", "coach")
    if not get_user_by_email("alex.carter@club.io"):
        create_user("alex.carter@club.io", "player123", "Alex Carter", "player")
