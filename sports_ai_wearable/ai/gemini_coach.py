import os
import google.generativeai as genai

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

_gemini_model = None
if GEMINI_API_KEY:
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        _gemini_model = genai.GenerativeModel(GEMINI_MODEL_NAME)
    except Exception as e:
        print(f"Gemini init failed, will use local coaching engine: {e}")
        _gemini_model = None


def is_gemini_available() -> bool:
    return bool(GEMINI_API_KEY and _gemini_model is not None)


def compute_readiness_score(workout: dict) -> int:
    hr = float(workout.get("heart_rate") or 75)
    spo2 = float(workout.get("spo2") or 98)
    fatigue = float(workout.get("fatigue") or 30)
    perf = float(workout.get("performance") or 80)

    # Higher SpO2 & performance raise readiness; high fatigue & extreme HR lower it
    hr_penalty = max(0.0, (hr - 155) * 0.45) if hr > 155 else 0.0
    spo2_bonus = max(-20.0, (spo2 - 95.0) * 3.5)
    raw = (100.0 - fatigue) * 0.45 + perf * 0.40 + 15.0 + spo2_bonus - hr_penalty
    return round(max(15, min(99, raw)))


def build_local_recommendations(workout: dict) -> list:
    hr = round(float(workout.get("heart_rate") or 120))
    spo2 = round(float(workout.get("spo2") or 98.0), 1)
    fatigue = round(float(workout.get("fatigue") or 35), 1)
    perf = round(float(workout.get("performance") or 80))
    activity = workout.get("activity") or "Running"
    steps = int(workout.get("steps") or 0)
    cadence = round(float(workout.get("cadence") or 0))
    stride = round(float(workout.get("stride_length") or 0), 2)
    temp = round(float(workout.get("temperature") or 36.8), 1)
    posture = workout.get("posture") or "Good"
    max_hr = float(workout.get("max_hr") or 190)
    hr_zone = round((hr / max_hr) * 100, 1)

    recs = []

    # 1. Heart Rate
    if hr_zone > 88:
        recs.append({
            "category": "Heart Rate",
            "priority": "critical",
            "title": "Reduce Cardiovascular Load Immediately",
            "recommendation": "Drop pace to a slow walk for 3–5 minutes and practice nasal box-breathing (4s in, 4s hold, 4s out) until HR falls below 145 BPM.",
            "reason": f"Heart rate is {hr} BPM ({hr_zone}% of {int(max_hr)} BPM max), placing you in the peak anaerobic/redline zone.",
        })
    elif hr_zone > 75:
        recs.append({
            "category": "Heart Rate",
            "priority": "warning",
            "title": "Cap Interval Duration at 4–6 Minutes",
            "recommendation": "Maintain controlled cadence and schedule a 90-second active recovery jog after this effort.",
            "reason": f"Heart rate is {hr} BPM ({hr_zone}% max HR), indicating sustained high-intensity threshold work.",
        })
    elif hr_zone >= 55:
        recs.append({
            "category": "Heart Rate",
            "priority": "positive",
            "title": "Optimal Aerobic Training Zone",
            "recommendation": "Hold this steady pace for 15–20 minutes to build aerobic capacity without excessive strain.",
            "reason": f"Heart rate is {hr} BPM ({hr_zone}% max HR), right inside the productive aerobic zone (55%–75%).",
        })
    else:
        recs.append({
            "category": "Heart Rate",
            "priority": "info",
            "title": "Low-Intensity / Recovery Zone",
            "recommendation": "If this is a warm-up or active recovery session, keep it light; otherwise gradually raise cadence by 10–15 spm.",
            "reason": f"Heart rate is {hr} BPM ({hr_zone}% max HR), indicating low cardiovascular demand.",
        })

    # 2. SpO2
    if spo2 < 94.5:
        recs.append({
            "category": "SpO2 & Oxygenation",
            "priority": "critical",
            "title": "Prioritize Oxygen Recovery",
            "recommendation": "Pause high-intensity drills, stand upright with hands behind head or on knees? No—stand tall to open the diaphragm and take deep diaphragmatic breaths.",
            "reason": f"Blood oxygen saturation (SpO2) dipped to {spo2}%, below the 95% optimal athletic threshold.",
        })
    elif spo2 < 96.5:
        recs.append({
            "category": "SpO2 & Oxygenation",
            "priority": "warning",
            "title": "Monitor Breathing Rhythm",
            "recommendation": "Sync breathing to a 2:2 stride rhythm (2 steps inhale, 2 steps exhale) to stabilize oxygen uptake.",
            "reason": f"SpO2 is {spo2}%, slightly below resting baseline during {activity.lower()} exertion.",
        })
    else:
        recs.append({
            "category": "SpO2 & Oxygenation",
            "priority": "positive",
            "title": "Strong Oxygen Saturation",
            "recommendation": "Cardiorespiratory oxygen delivery is healthy; continue current breathing mechanics.",
            "reason": f"SpO2 is {spo2}%, well within the optimal 96.5%–100% range.",
        })

    # 3. Fatigue & Recovery
    if fatigue >= 70:
        recs.append({
            "category": "Fatigue & Recovery",
            "priority": "critical",
            "title": "Initiate Active Recovery & Hydration Protocol",
            "recommendation": "Stop high-load intervals, consume 400–500 ml of electrolyte fluid, and perform 10 minutes of foam rolling + calf/hamstring mobility.",
            "reason": f"Fatigue score reached {fatigue}% with body temperature at {temp}°C, signaling acute muscular and thermal stress.",
        })
    elif fatigue >= 45:
        recs.append({
            "category": "Fatigue & Recovery",
            "priority": "warning",
            "title": "Moderate Fatigue — Pace Management",
            "recommendation": "Avoid back-to-back sprints; insert 2-minute walking recoveries and hydrate with 250 ml water.",
            "reason": f"Fatigue is moderate at {fatigue}% after {steps} steps in {activity} mode.",
        })
    else:
        recs.append({
            "category": "Fatigue & Recovery",
            "priority": "positive",
            "title": "Low Fatigue — High Adaptation Capacity",
            "recommendation": "Your neuromuscular freshness is strong; you can safely complete 2–3 structured tempo blocks.",
            "reason": f"Fatigue is low at {fatigue}% and body temperature is steady at {temp}°C.",
        })

    # 4. Performance & Activity
    if perf >= 85:
        recs.append({
            "category": "Performance & Training",
            "priority": "positive",
            "title": "Peak Performance Window",
            "recommendation": "Focus on technique quality and consistent stride mechanics to lock in today's high output.",
            "reason": f"Performance score is {perf}/100 during {activity} at {cadence} spm cadence and {stride} m stride length.",
        })
    elif perf >= 70:
        recs.append({
            "category": "Performance & Training",
            "priority": "info",
            "title": "Steady Output — Efficiency Focus",
            "recommendation": "Aim to increase cadence slightly (+5 spm) while keeping vertical oscillation low to boost running economy.",
            "reason": f"Performance score is {perf}/100; minor cadence/stride refinement can lift efficiency without raising HR.",
        })
    else:
        recs.append({
            "category": "Performance & Training",
            "priority": "warning",
            "title": "Performance Dip Detected",
            "recommendation": "Shift from volume to form drills (high knees, A-skips, light strides) and prioritize sleep/nutrition tonight.",
            "reason": f"Performance dropped to {perf}/100 alongside {fatigue}% fatigue.",
        })

    # 5. Injury-Risk Indicator
    if posture == "Bad" or (fatigue >= 70 and activity in ("Sprinting", "Running")):
        recs.append({
            "category": "Injury Risk",
            "priority": "critical",
            "title": "Elevated Soft-Tissue & Posture Strain Risk",
            "recommendation": "Cue tall torso posture, soften knee landing, and end explosive sprints for this session.",
            "reason": f"Posture is '{posture}' while fatigue is {fatigue}% during {activity}, increasing hamstring/ankle overload risk.",
        })
    elif posture == "Fair" or temp >= 37.6:
        recs.append({
            "category": "Injury Risk",
            "priority": "warning",
            "title": "Moderate Biomechanical / Thermal Risk",
            "recommendation": "Engage core to stabilize pelvic tilt and cool down in shade if core temperature keeps rising.",
            "reason": f"Posture is '{posture}' and skin/body temperature is {temp}°C.",
        })
    else:
        recs.append({
            "category": "Injury Risk",
            "priority": "positive",
            "title": "Low Injury Risk Profile",
            "recommendation": "Form and physiological load are balanced; maintain a 5-minute dynamic cool-down at session end.",
            "reason": f"Posture is '{posture}', fatigue is {fatigue}%, and SpO2 is {spo2}%.",
        })

    return recs


def build_recovery_suggestions(workout: dict) -> list:
    fatigue = float(workout.get("fatigue") or 35)
    hr = float(workout.get("heart_rate") or 120)
    temp = float(workout.get("temperature") or 36.8)
    suggestions = []

    if fatigue >= 65 or hr >= 165:
        suggestions.append("Immediate 5–8 min guided cool-down walk + deep diaphragmatic breathing.")
        suggestions.append("Rehydrate with 500 ml water + electrolytes within 20 minutes.")
        suggestions.append("Schedule 8+ hours of sleep and keep tomorrow's session Zone 1–2 recovery.")
    elif fatigue >= 40:
        suggestions.append("5 min light stretching focusing on calves, quads, and hip flexors.")
        suggestions.append("Drink 300 ml water and consume 20–25 g lean protein within 45 minutes.")
    else:
        suggestions.append("Standard 5 min mobility cool-down and light hydration (250 ml).")
        suggestions.append("Ready for progressive training tomorrow if resting HR remains normal.")

    if temp >= 37.5:
        suggestions.append(f"Thermal cooling: move to a ventilated area and apply a cool towel (temp {temp}°C).")
    return suggestions


def build_daily_goals(workout: dict) -> list:
    fatigue = float(workout.get("fatigue") or 35)
    steps = int(workout.get("steps") or 3000)
    perf = float(workout.get("performance") or 80)

    target_steps = 8500 if fatigue < 55 else 6000
    target_zone_min = 25 if fatigue < 60 else 15
    target_perf = min(98, round(perf + 3))

    return [
        {
            "id": "steps",
            "title": "Daily Step Volume",
            "current": steps,
            "target": target_steps,
            "unit": "steps",
            "progress": min(100, round((steps / max(1, target_steps)) * 100)),
        },
        {
            "id": "zone",
            "title": "Target Aerobic Zone Time",
            "current": 18 if fatigue < 60 else 12,
            "target": target_zone_min,
            "unit": "min",
            "progress": min(100, round(((18 if fatigue < 60 else 12) / target_zone_min) * 100)),
        },
        {
            "id": "perf",
            "title": "Performance Consistency",
            "current": round(perf),
            "target": target_perf,
            "unit": "pts",
            "progress": min(100, round((perf / max(1, target_perf)) * 100)),
        },
    ]


def format_recommendations_text(recs: list) -> str:
    lines = []
    for r in recs:
        lines.append(f"{r['category']} — {r['title']}:")
        lines.append(f"{r['recommendation']}")
        lines.append(f"Reason: {r['reason']}")
        lines.append("")
    return "\n".join(lines).strip()


def generate_coaching_advice(workout: dict) -> dict:
    """
    Generate structured coaching advice.
    Uses Gemini AI when GEMINI_API_KEY is configured and reachable;
    automatically falls back to the local rule-based sports coaching engine otherwise.
    """
    local_recs = build_local_recommendations(workout)
    readiness = compute_readiness_score(workout)
    recovery_plan = build_recovery_suggestions(workout)
    daily_goals = build_daily_goals(workout)

    if is_gemini_available():
        try:
            prompt = f"""
You are an expert sports performance coach. Analyze this athlete's telemetry and provide concise, actionable coaching.

Heart Rate: {workout.get('heart_rate')} BPM
SpO2: {workout.get('spo2')}%
Fatigue: {workout.get('fatigue')}%
Performance Score: {workout.get('performance')}/100
Activity: {workout.get('activity')}
Steps: {workout.get('steps')}
Cadence: {workout.get('cadence')} spm
Stride Length: {workout.get('stride_length')} m
Temperature: {workout.get('temperature')}°C
Posture: {workout.get('posture', 'Good')}

Return plain text (no Markdown symbols like ** or ##) covering:
1. Heart Rate & SpO2 Analysis (with reason)
2. Fatigue & Recovery Advice (with reason)
3. Performance & Training Improvement (with reason)
4. Injury Risk Assessment (with reason)
"""
            response = _gemini_model.generate_content(prompt)
            text = (response.text or "").replace("**", "").replace("##", "").replace("#", "").strip()
            if text:
                return {
                    "source": "gemini",
                    "model": GEMINI_MODEL_NAME,
                    "advice": text,
                    "recommendations": local_recs,
                    "readiness_score": readiness,
                    "recovery_plan": recovery_plan,
                    "daily_goals": daily_goals,
                }
        except Exception as e:
            print(f"Gemini request failed, falling back to local engine: {e}")

    return {
        "source": "local",
        "model": "rule-based-sports-engine-v2",
        "advice": format_recommendations_text(local_recs),
        "recommendations": local_recs,
        "readiness_score": readiness,
        "recovery_plan": recovery_plan,
        "daily_goals": daily_goals,
    }
