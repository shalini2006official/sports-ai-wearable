import os
import time
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
styles = getSampleStyleSheet()


def generate_report(sensor_data: dict, ai_analysis: str = "", video_summary: str = "") -> str:
    pdf_path = os.path.join(BASE_DIR, "Sports_AI_Report.pdf")
    pdf = SimpleDocTemplate(pdf_path)
    story = []

    story.append(Paragraph("<b>Sports AI Wearable — Performance Report</b>", styles["Heading1"]))
    story.append(Paragraph(f"Generated: {time.strftime('%Y-%m-%d %H:%M:%S')} (Demo Mode – Simulated Sensor Data)", styles["Normal"]))
    story.append(Spacer(1, 12))

    story.append(Paragraph("<b>Athlete Telemetry & Scores</b>", styles["Heading2"]))
    fields = [
        ("Activity", sensor_data.get("activity", "N/A")),
        ("Heart Rate", f"{sensor_data.get('heart_rate', 'N/A')} BPM"),
        ("SpO2", f"{sensor_data.get('spo2', 'N/A')} %"),
        ("Fatigue", f"{sensor_data.get('fatigue', 'N/A')} %"),
        ("Performance Score", f"{sensor_data.get('performance', 'N/A')} / 100"),
        ("Readiness Score", f"{sensor_data.get('readiness_score', 'N/A')} / 100"),
        ("Steps", f"{sensor_data.get('steps', 'N/A')}"),
        ("Cadence", f"{sensor_data.get('cadence', 'N/A')} spm"),
        ("Stride Length", f"{sensor_data.get('stride_length', 'N/A')} m"),
        ("Temperature", f"{sensor_data.get('temperature', 'N/A')} °C"),
        ("Posture", f"{sensor_data.get('posture', 'N/A')}"),
    ]
    for label, val in fields:
        story.append(Paragraph(f"<b>{label}:</b> {val}", styles["Normal"]))

    story.append(Spacer(1, 14))
    story.append(Paragraph("<b>AI Coach Recommendations</b>", styles["Heading2"]))
    safe_ai = (ai_analysis or "No coaching analysis generated yet.").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    story.append(Paragraph(safe_ai.replace("\n", "<br/>"), styles["Normal"]))

    if video_summary:
        story.append(Spacer(1, 14))
        story.append(Paragraph("<b>Latest Video Biomechanics Analysis</b>", styles["Heading2"]))
        safe_vid = video_summary.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        story.append(Paragraph(safe_vid.replace("\n", "<br/>"), styles["Normal"]))

    pdf.build(story)
    return pdf_path
