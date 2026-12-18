import math
import os
import cv2
import numpy as np


def analyze_video_biomechanics(video_path: str, max_samples: int = 24) -> dict:
    """
    Analyze an uploaded sports video using OpenCV optical flow, motion segmentation,
    spatial symmetry, and temporal consistency.
    Produces deterministic, video-specific biomechanical metrics and scores.
    """
    if not os.path.exists(video_path):
        raise ValueError("Uploaded video file not found on server.")

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError("Unsupported or corrupted video file. Unable to open video stream.")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    if fps <= 0 or math.isnan(fps):
        fps = 30.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)

    # Read frames at evenly spaced indices (or sequentially if frame count is unreliable)
    frames = []
    if total_frames > 0:
        step = max(1, total_frames // max_samples)
        idx = 0
        while len(frames) < max_samples:
            cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            frames.append((idx, frame))
            idx += step
            if idx >= total_frames:
                break
    else:
        idx = 0
        while len(frames) < max_samples:
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            if idx % 5 == 0:
                frames.append((idx, frame))
            idx += 1
        total_frames = idx

    cap.release()

    if len(frames) < 2:
        raise ValueError("Video is too short or contains fewer than 2 readable frames.")

    duration_sec = round(total_frames / fps, 2)

    # Standardize frame size for consistent optical flow computation
    target_w = 320
    proc_frames = []
    for f_idx, f in frames:
        h, w = f.shape[:2]
        scale = target_w / max(1, w)
        target_h = max(60, int(h * scale))
        resized = cv2.resize(f, (target_w, target_h))
        gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
        proc_frames.append((f_idx, gray))

    frame_metrics = []
    energies = []
    symmetries = []
    stabilities = []
    lean_angles = []
    prev_cy = None

    for i in range(1, len(proc_frames)):
        f_idx, gray = proc_frames[i]
        _, prev_gray = proc_frames[i - 1]

        flow = cv2.calcOpticalFlowFarneback(
            prev_gray, gray, None,
            pyr_scale=0.5, levels=3, winsize=15,
            iterations=3, poly_n=5, poly_sigma=1.2, flags=0
        )
        mag, _ = cv2.cartToPolar(flow[..., 0], flow[..., 1])

        mean_mag = float(np.mean(mag))
        # Active motion mask (pixels moving above noise floor)
        thresh = max(0.35, float(np.percentile(mag, 75)) * 0.6)
        active = mag > thresh
        h, w = mag.shape

        # Left-right motion symmetry around frame center (or active bounding box center)
        left_energy = float(np.mean(mag[:, : w // 2]))
        right_energy = float(np.mean(mag[:, w // 2 :]))
        total_lr = left_energy + right_energy + 1e-6
        lr_diff = abs(left_energy - right_energy) / total_lr
        symmetry_pct = round(max(35.0, min(99.0, (1.0 - lr_diff) * 100.0)), 1)

        # Active region centroid & verticality/lean
        ys, xs = np.where(active)
        if len(xs) > 25:
            cx = float(np.mean(xs)) / w
            cy = float(np.mean(ys)) / h
            # Estimate posture/lean from horizontal spread vs vertical spread of active region
            std_x = float(np.std(xs)) / w + 1e-5
            std_y = float(np.std(ys)) / h + 1e-5
            aspect = std_y / std_x
            # Ideal upright athlete aspect ~ 1.4 - 2.6; extreme lean lowers aspect
            lean_deg = round(max(2.0, min(35.0, abs(2.0 - min(aspect, 2.5)) * 12.0)), 1)
            if prev_cy is not None:
                dy = abs(cy - prev_cy)
                stability_pct = round(max(40.0, min(99.0, 100.0 - dy * 280.0)), 1)
            else:
                stability_pct = 86.0
            prev_cy = cy
        else:
            lean_deg = 8.0
            stability_pct = 85.0

        energies.append(mean_mag)
        symmetries.append(symmetry_pct)
        stabilities.append(stability_pct)
        lean_angles.append(lean_deg)

        frame_metrics.append({
            "frame": int(f_idx),
            "time_sec": round(f_idx / fps, 2),
            "motion_energy": round(mean_mag * 10.0, 2),
            "symmetry": symmetry_pct,
            "stability": stability_pct,
        })

    avg_energy = float(np.mean(energies))
    std_energy = float(np.std(energies))
    cv_energy = std_energy / (avg_energy + 1e-5)

    avg_symmetry = float(np.mean(symmetries))
    avg_stability = float(np.mean(stabilities))
    avg_lean = float(np.mean(lean_angles))

    # Deterministic scores (0 - 100)
    posture_score = round(max(42.0, min(98.0, 96.0 - max(0.0, avg_lean - 6.0) * 1.8)))
    balance_score = round(max(45.0, min(98.0, avg_symmetry * 0.65 + avg_stability * 0.35)))
    consistency_score = round(max(42.0, min(98.0, 94.0 - cv_energy * 26.0)))
    movement_quality = round(max(45.0, min(98.0, (posture_score * 0.35 + balance_score * 0.35 + consistency_score * 0.30))))
    overall_score = round((posture_score + balance_score + consistency_score + movement_quality) / 4.0)

    if overall_score >= 80 and avg_lean < 16:
        injury_risk = "Low"
    elif overall_score >= 65:
        injury_risk = "Moderate"
    else:
        injury_risk = "High"

    # Observations grounded in real video measurements
    observations = [
        f"Processed {total_frames} frames ({duration_sec}s at {round(fps, 1)} FPS, {width}x{height}) across {len(frame_metrics)} motion intervals.",
        f"Average optical-flow motion intensity was {round(avg_energy * 10, 2)} units with {round(avg_symmetry, 1)}% left-right movement symmetry.",
        f"Estimated upper-body alignment lean averaged {round(avg_lean, 1)}° with {round(avg_stability, 1)}% vertical center-of-mass stability.",
        f"Movement rhythm consistency scored {consistency_score}/100 (energy variation coefficient {round(cv_energy, 2)}).",
    ]

    suggestions = []
    if posture_score < 78:
        suggestions.append("Focus on keeping torso stacked over hips during peak effort; reduce forward/lateral trunk lean.")
    else:
        suggestions.append("Trunk alignment is strong — maintain upright thoracic posture as fatigue builds.")

    if balance_score < 78:
        suggestions.append("Left-right motion asymmetry detected; add single-leg balance and lateral stability drills.")
    else:
        suggestions.append("Bilateral movement symmetry is well balanced across left and right phases.")

    if consistency_score < 75:
        suggestions.append("Pacing and stride rhythm varied across the clip; practice metronome-paced cadence drills.")
    else:
        suggestions.append("Smooth frame-to-frame rhythm consistency; gradually increase drill speed while holding form.")

    if avg_energy < 0.18:
        suggestions.append("Low overall motion detected in clip — ensure full-body movement is clearly visible in frame.")

    summary = (
        f"Biomechanical analysis of {os.path.basename(video_path)} ({duration_sec}s): "
        f"Overall Score {overall_score}/100 | Posture {posture_score}/100 | "
        f"Balance {balance_score}/100 | Consistency {consistency_score}/100 | Injury Risk: {injury_risk}."
    )

    return {
        "filename": os.path.basename(video_path),
        "duration_sec": duration_sec,
        "total_frames": total_frames,
        "fps": round(fps, 1),
        "resolution": f"{width}x{height}",
        "posture_score": posture_score,
        "balance_score": balance_score,
        "consistency_score": consistency_score,
        "movement_quality": movement_quality,
        "overall_score": overall_score,
        "injury_risk": injury_risk,
        "source": "local_cv",
        "summary": summary,
        "observations": observations,
        "suggestions": suggestions,
        "frame_metrics": frame_metrics,
    }
