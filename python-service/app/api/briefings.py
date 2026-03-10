from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.briefing import Briefing
from app.schemas.briefing import BriefingCreate, BriefingRead
from app.services.briefing_service import create_briefing, get_briefing
from app.services.report_formatter import ReportFormatter

templates = Jinja2Templates(directory="app/templates")
router = APIRouter(prefix="/briefings", tags=["briefings"])


@router.post("", response_model=BriefingRead, status_code=status.HTTP_201_CREATED)
def create_briefing_endpoint(payload: BriefingCreate, db: Annotated[Session, Depends(get_db)]) -> BriefingRead:
    briefing = create_briefing(db, payload)
    return briefing


@router.get("/{id}", response_model=BriefingRead)
def get_briefing_endpoint(id: int, db: Annotated[Session, Depends(get_db)]) -> BriefingRead:
    briefing = get_briefing(db, id)
    if not briefing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Briefing not found")
    return briefing


@router.post("/{id}/generate", status_code=status.HTTP_200_OK)
def generate_briefing_endpoint(id: int, db: Annotated[Session, Depends(get_db)]) -> dict:
    """Generate/regenerate a briefing report."""
    # Fetch briefing with relationships
    briefing_orm = db.query(Briefing).filter(Briefing.id == id).first()
    if not briefing_orm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Briefing not found")

    # Mark as generated
    briefing_orm.generated_at = datetime.utcnow()
    db.commit()

    return {
        "status": "generated",
        "briefing_id": id,
        "message": "Briefing report generated successfully",
        "html_url": f"/briefings/{id}/html",
    }


@router.get("/{id}/html", response_class=HTMLResponse)
def get_briefing_html_endpoint(id: int, request: Request, db: Annotated[Session, Depends(get_db)]) -> HTMLResponse:
    """Retrieve the rendered HTML report for a briefing."""
    # Fetch briefing by id
    briefing_orm = db.query(Briefing).filter(Briefing.id == id).first()
    if not briefing_orm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Briefing not found")

    # Check if generated
    if not briefing_orm.generated_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Report not generated yet. Please call POST /briefings/{id}/generate first.",
        )

    # Get the briefing data (convert ORM to BriefingRead for relationships)
    briefing_read = get_briefing(db, id)

    # Format into view model
    view_model = ReportFormatter.format_briefing_for_report(briefing_orm)

    # Render template
    return templates.TemplateResponse("briefing_report.html", {"request": request, **view_model})