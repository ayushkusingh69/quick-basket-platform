"""Admin-only ingestion refresh and run history endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.audit import AuditLog
from app.models.user import User
from app.schemas.comparison import IngestionRefreshRequest, IngestionRunOut
from app.services.ingestion_service import build_adapter, list_ingestion_runs, run_ingestion

router = APIRouter(prefix="/admin/ingestion", tags=["admin-ingestion"])


@router.post("/refresh", response_model=IngestionRunOut)
def trigger_ingestion_refresh(
    payload: IngestionRefreshRequest,
    current_admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> IngestionRunOut:
    """Trigger a permitted fixture or authorized-API price refresh (Admin only)."""
    adapter = build_adapter(payload.adapter)
    result = run_ingestion(db=db, adapter=adapter, location=payload.location)

    db.add(
        AuditLog(
            actor_user_id=current_admin.id,
            action="ingestion_refresh",
            target_type="ingestion_run",
            target_id=str(result.id),
            details={"adapter": payload.adapter, "location": payload.location, "status": result.status},
        )
    )
    db.commit()
    return result


@router.get("/runs", response_model=list[IngestionRunOut])
def get_ingestion_runs(
    limit: int = Query(default=20, ge=1, le=100),
    _current_admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[IngestionRunOut]:
    """Inspect recent ingestion runs (Admin only)."""
    return list_ingestion_runs(db=db, limit=limit)
