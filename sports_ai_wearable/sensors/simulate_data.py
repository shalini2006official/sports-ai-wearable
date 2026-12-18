import math
import random
import time


CONDITIONS = {
    "normal": {
        "label": "Normal Activity",
        "hr_base": 132,
        "hr_amp": 10,
        "spo2_base": 98.0,
        "temp_base": 36.8,
        "cadence_base": 158,
        "stride_base": 1.22,
        "tilt_base": 9.5,
        "accel_scale": 1.35,
        "activity": "Running",
        "step_inc": (2, 4),
    },
    "intense": {
        "label": "Intense Activity",
        "hr_base": 164,
        "hr_amp": 11,
        "spo2_base": 96.3,
        "temp_base": 37.4,
        "cadence_base": 180,
        "stride_base": 1.44,
        "tilt_base": 14.0,
        "accel_scale": 2.15,
        "activity": "Sprinting",
        "step_inc": (4, 6),
    },
    "high_fatigue": {
        "label": "High Fatigue",
        "hr_base": 173,
        "hr_amp": 9,
        "spo2_base": 94.2,
        "temp_base": 37.8,
        "cadence_base": 134,
        "stride_base": 0.94,
        "tilt_base": 23.5,
        "accel_scale": 1.15,
        "activity": "Running",
        "step_inc": (1, 3),
    },
    "recovery": {
        "label": "Recovery",
        "hr_base": 82,
        "hr_amp": 7,
        "spo2_base": 98.9,
        "temp_base": 36.5,
        "cadence_base": 96,
        "stride_base": 0.74,
        "tilt_base": 6.5,
        "accel_scale": 0.72,
        "activity": "Walking",
        "step_inc": (1, 2),
    },
}


class DemoAthleteSimulator:
    """Stateful software-only athlete telemetry simulator."""

    def __init__(self):
        self.condition = "normal"
        self.steps = 3420
        self.tick = 0
        self.start_time = time.time()

    def set_condition(self, condition: str) -> str:
        if condition in CONDITIONS:
            self.condition = condition
        return self.condition

    def reset_steps(self, value: int = 0):
        self.steps = max(0, int(value))

    def step(self) -> dict:
        self.tick += 1
        cfg = CONDITIONS.get(self.condition, CONDITIONS["normal"])
        t = time.time() - self.start_time

        # Smooth physiological oscillations + subtle sensor noise
        hr = cfg["hr_base"] + cfg["hr_amp"] * math.sin(t / 7.5) + random.uniform(-2.0, 2.0)
        hr = round(max(52, min(194, hr)))

        spo2 = cfg["spo2_base"] + 0.4 * math.cos(t / 11.0) + random.uniform(-0.25, 0.25)
        spo2 = round(max(89.0, min(100.0, spo2)), 1)

        temp = cfg["temp_base"] + 0.12 * math.sin(t / 18.0) + random.uniform(-0.05, 0.05)
        temp = round(max(35.8, min(38.6, temp)), 1)

        cadence = cfg["cadence_base"] + 6 * math.sin(t / 6.0) + random.uniform(-2.0, 2.0)
        cadence = round(max(0, cadence))

        stride_length = cfg["stride_base"] + 0.05 * math.cos(t / 5.5) + random.uniform(-0.02, 0.02)
        stride_length = round(max(0.4, stride_length), 2)

        spine_tilt = cfg["tilt_base"] + 2.8 * math.sin(t / 8.0) + random.uniform(-0.8, 0.8)
        spine_tilt = round(max(2.0, min(38.0, spine_tilt)), 1)

        if spine_tilt < 15:
            posture = "Good"
        elif spine_tilt < 25:
            posture = "Fair"
        else:
            posture = "Bad"

        s = cfg["accel_scale"]
        ax = round(s * math.sin(t / 1.4) + random.uniform(-0.15, 0.15), 2)
        ay = round(s * math.cos(t / 1.7) + random.uniform(-0.15, 0.15), 2)
        az = round(9.81 + 0.35 * math.sin(t / 1.2) + random.uniform(-0.1, 0.1), 2)

        gx = round((s * 18) * math.sin(t / 1.3) + random.uniform(-2.5, 2.5), 1)
        gy = round((s * 14) * math.cos(t / 1.6) + random.uniform(-2.0, 2.0), 1)
        gz = round((s * 10) * math.sin(t / 2.1) + random.uniform(-1.5, 1.5), 1)

        lo, hi = cfg["step_inc"]
        self.steps += random.randint(lo, hi)

        return {
            "condition": self.condition,
            "condition_label": cfg["label"],
            "heart_rate": hr,
            "spo2": spo2,
            "temperature": temp,
            "steps": self.steps,
            "cadence": cadence,
            "stride_length": stride_length,
            "spine_tilt": spine_tilt,
            "posture": posture,
            "activity": cfg["activity"],
            "accel_x": ax,
            "accel_y": ay,
            "accel_z": az,
            "gyro_x": gx,
            "gyro_y": gy,
            "gyro_z": gz,
            "timestamp": time.strftime("%H:%M:%S"),
        }
