from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text

# Create SQLAlchemy object
db = SQLAlchemy()


def init_db(app):
    """
    Initialize the SQLite database with the Flask app.
    """
    import os

    db_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "instance", "sports_ai.db")
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{db_path}"

    # Disable modification tracking (improves performance)
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    # Connect SQLAlchemy with Flask
    db.init_app(app)

    # Create all tables & run lightweight column migration if needed
    with app.app_context():
        db.create_all()
        try:
            cols = [row[1] for row in db.session.execute(text("PRAGMA table_info(workout_sessions)")).fetchall()]
            if "condition" not in cols:
                db.session.execute(text("ALTER TABLE workout_sessions ADD COLUMN condition VARCHAR(50) DEFAULT 'normal'"))
                db.session.commit()
        except Exception as e:
            print("DB migration note:", e)
