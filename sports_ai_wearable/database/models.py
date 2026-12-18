from datetime import datetime
from database.database import db


class WorkoutSession(db.Model):
    __tablename__ = "workout_sessions"

    id = db.Column(db.Integer, primary_key=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

    heart_rate = db.Column(db.Float)
    spo2 = db.Column(db.Float)
    fatigue = db.Column(db.Float)
    performance = db.Column(db.Float)

    activity = db.Column(db.String(50))
    posture = db.Column(db.String(50))

    steps = db.Column(db.Integer)
    cadence = db.Column(db.Float)
    stride_length = db.Column(db.Float)
    temperature = db.Column(db.Float)
    condition = db.Column(db.String(50), default="normal")


class VideoAnalysisRecord(db.Model):
    __tablename__ = "video_analyses"

    id = db.Column(db.Integer, primary_key=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    filename = db.Column(db.String(255))
    duration_sec = db.Column(db.Float, default=0.0)
    total_frames = db.Column(db.Integer, default=0)

    posture_score = db.Column(db.Float, default=0.0)
    balance_score = db.Column(db.Float, default=0.0)
    consistency_score = db.Column(db.Float, default=0.0)
    movement_quality = db.Column(db.Float, default=0.0)
    overall_score = db.Column(db.Float, default=0.0)
    injury_risk = db.Column(db.String(32), default="Low")

    source = db.Column(db.String(32), default="local_cv")
    summary = db.Column(db.Text, default="")
    observations_json = db.Column(db.Text, default="[]")
    suggestions_json = db.Column(db.Text, default="[]")
    frame_metrics_json = db.Column(db.Text, default="[]")


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    name = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(32), nullable=False, default="player")  # 'player' or 'coach'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
