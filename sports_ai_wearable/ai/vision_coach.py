import os
import google.generativeai as genai

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_VISION_MODEL = os.getenv("GEMINI_VISION_MODEL", "gemini-2.0-flash")

_vision_model = None
if GEMINI_API_KEY:
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        _vision_model = genai.GenerativeModel(GEMINI_VISION_MODEL)
    except Exception as e:
        print(f"Gemini Vision init failed, using local CV report: {e}")
        _vision_model = None


def enrich_video_report_with_gemini(frame_folder: str, cv_result: dict) -> dict:
    """
    If GEMINI_API_KEY is configured, optionally enrich the CV analysis with Gemini Vision.
    Always falls back cleanly to the deterministic OpenCV biomechanical report.
    """
    if not (_vision_model and os.path.isdir(frame_folder)):
        return cv_result

    try:
        images = []
        for file in sorted(os.listdir(frame_folder))[:6]:
            if file.endswith(".jpg"):
                path = os.path.join(frame_folder, file)
                with open(path, "rb") as f:
                    images.append({"mime_type": "image/jpeg", "data": f.read()})
        if not images:
            return cv_result

        prompt = (
            "You are a sports biomechanics coach. Based on these sequential frames and "
            f"measured CV scores (Posture {cv_result['posture_score']}/100, "
            f"Balance {cv_result['balance_score']}/100, Consistency {cv_result['consistency_score']}/100), "
            "write a concise 3-sentence coaching summary in plain text (no markdown)."
        )
        response = _vision_model.generate_content([prompt] + images)
        text = (response.text or "").replace("**", "").replace("##", "").replace("#", "").strip()
        if text:
            cv_result["summary"] = text
            cv_result["source"] = "gemini_vision+cv"
    except Exception as e:
        print(f"Gemini Vision enrichment skipped: {e}")

    return cv_result
