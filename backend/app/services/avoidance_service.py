import os
import threading

_model = None
_env = None
_lock = threading.Lock()

_MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "ppo_avoidance.zip")
_MODEL_PATH = os.path.abspath(_MODEL_PATH)

def _get_model():
    global _model, _env
    if _model is not None:
        return _model, _env

    with _lock:
        if _model is not None:
            return _model, _env

        from stable_baselines3 import PPO
        from app.services.ppo_env import OrbitAvoidanceEnv

        env = OrbitAvoidanceEnv()

        if os.path.exists(_MODEL_PATH):
            model = PPO.load(_MODEL_PATH, env=env)
        else:
            model = PPO("MlpPolicy", env, verbose=0)
            model.learn(total_timesteps=5000)
            try:
                model.save(_MODEL_PATH)
            except Exception:
                pass

        _model, _env = model, env
    return _model, _env

def warmup_model():

    try:
        _get_model()
    except Exception:
        pass

def get_avoidance_maneuver():
    model, env = _get_model()
    obs, _ = env.reset()
    action, _ = model.predict(obs)

    return {
        "delta_v_x": round(float(action[0]), 6),
        "delta_v_y": round(float(action[1]), 6),
        "delta_v_z": round(float(action[2]), 6),
        "estimated_fuel_cost": round(float(abs(action).sum()), 6),
    }
