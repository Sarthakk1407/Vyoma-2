from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import Base, engine

from app.models.organization import Organization
from app.models.user import User
from app.models.object import Rocket
from app.models.mission import Mission
from app.models.telemetry import RocketTelemetry
from app.models.tle_snapshot import TLESnapshot
from app.models.propagated_state import PropagatedState
from app.models.collision_event import CollisionEvent
from app.models.corrected_state import CorrectedState
from app.models.collision_probability import CollisionProbability
from app.models.cdm_message import CDMMessage
from app.models.simulation_run import SimulationRun
from app.models.unknown_debris_prediction import UnknownDebrisPrediction
from app.models.live_tracking import LiveTrackingSnapshot
from app.models.debris_risk_field import DebrisRiskField
from app.models.launch_request import LaunchRequest
from app.models.synthetic_event import SyntheticEvent

from app.api.v1.auth_routes import router as auth_router
from app.api.v1.dashboard_routes import router as dashboard_router
from app.api.v1.fleet_routes import router as fleet_router
from app.api.v1.rocket_detail_routes import router as rocket_detail_router
from app.api.v1.admin_routes import router as admin_router
from app.api.v1.mission_routes import router as mission_router
from app.api.v1.management_routes import router as management_router
from app.api.v1.alert_routes import router as alert_api_router
from app.api.v1.objects_routes import router as objects_router
from app.api.v1.tle_routes import router as tle_router
from app.api.v1.launch_routes import router as launch_router
from app.api.v1.risk_routes import router as risk_router
from app.api.v1.propagation_routes import router as propagation_router
from app.api.v1.collision_routes import router as collision_router
from app.api.v1.correction_routes import router as correction_router
from app.api.v1.probability_routes import router as probability_router
from app.api.v1.avoidance_routes import router as avoidance_router
from app.api.v1.cdm_routes import router as cdm_router
from app.api.v1.simulation_routes import router as simulation_router
from app.api.v1.pinn_routes import router as pinn_router
from app.api.v1.replay_routes import router as replay_router
from app.api.v1.launch_window_routes import router as launch_window_router
from app.api.v1.telemetry_routes import router as telemetry_router
from app.websocket.tracking_socket import router as tracking_socket_router
from app.websocket.alert_socket import router as alert_ws_router

import threading
from apscheduler.schedulers.background import BackgroundScheduler
from app.services.live_tracker_service import poll_live_tle
from app.services.telemetry_service import evolve_all_rockets
from app.services.avoidance_service import warmup_model

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Vyoma — Enterprise-Grade Multi-User Orbital Mission Intelligence API",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

telemetry_scheduler = BackgroundScheduler()
telemetry_scheduler.add_job(evolve_all_rockets, "interval", seconds=10)
telemetry_scheduler.start()

tle_scheduler = BackgroundScheduler()
tle_scheduler.add_job(poll_live_tle, "interval", hours=4)
tle_scheduler.start()

threading.Thread(target=poll_live_tle, daemon=True).start()
threading.Thread(target=warmup_model, daemon=True).start()

API_V1 = "/api/v1"

app.include_router(auth_router, prefix=API_V1)

app.include_router(dashboard_router, prefix=API_V1)

app.include_router(fleet_router, prefix=API_V1)

app.include_router(rocket_detail_router, prefix=API_V1)

app.include_router(mission_router, prefix=API_V1)

app.include_router(management_router, prefix=API_V1)

app.include_router(admin_router, prefix=API_V1)

app.include_router(alert_api_router, prefix=API_V1)

app.include_router(objects_router, prefix=API_V1)

app.include_router(tle_router, prefix=API_V1)
app.include_router(launch_router, prefix=API_V1)
app.include_router(risk_router, prefix=API_V1)
app.include_router(propagation_router, prefix=API_V1)
app.include_router(collision_router, prefix=API_V1)
app.include_router(correction_router, prefix=API_V1)
app.include_router(probability_router, prefix=API_V1)
app.include_router(avoidance_router, prefix=API_V1)
app.include_router(cdm_router, prefix=API_V1)
app.include_router(simulation_router, prefix=API_V1)
app.include_router(pinn_router, prefix=API_V1)
app.include_router(replay_router, prefix=API_V1)
app.include_router(launch_window_router, prefix=API_V1)
app.include_router(telemetry_router, prefix=API_V1)

app.include_router(tracking_socket_router, prefix=API_V1)
app.include_router(alert_ws_router, prefix=API_V1)

@app.get("/")
def health():
    return {
        "status": "running",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
    }
