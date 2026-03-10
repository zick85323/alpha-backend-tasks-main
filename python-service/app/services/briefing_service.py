from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.briefing import Briefing, BriefingKeyPoint, BriefingRisk, BriefingMetric
from app.schemas.briefing import BriefingCreate, BriefingRead, MetricRead


def create_briefing(db: Session, briefing_in: BriefingCreate) -> BriefingRead:
    # Create main briefing
    briefing = Briefing(
        company_name=briefing_in.company_name,
        ticker=briefing_in.ticker,
        sector=briefing_in.sector,
        analyst_name=briefing_in.analyst_name,
        summary=briefing_in.summary,
        recommendation=briefing_in.recommendation,
    )
    db.add(briefing)
    db.flush()  # Get the id without committing

    # Create key points
    for i, point_text in enumerate(briefing_in.key_points):
        kp = BriefingKeyPoint(
            briefing_id=briefing.id,
            point_text=point_text,
            display_order=i,
        )
        db.add(kp)

    # Create risks
    for i, risk_text in enumerate(briefing_in.risks):
        risk = BriefingRisk(
            briefing_id=briefing.id,
            risk_text=risk_text,
            display_order=i,
        )
        db.add(risk)

    # Create metrics
    for metric in briefing_in.metrics:
        metric_obj = BriefingMetric(
            briefing_id=briefing.id,
            metric_name=metric.name,
            metric_value=metric.value,
        )
        db.add(metric_obj)

    db.commit()
    db.refresh(briefing)

    # Load relationships for return
    briefing = db.execute(
        select(Briefing)
        .where(Briefing.id == briefing.id)
        .options(
            joinedload(Briefing.key_points),
            joinedload(Briefing.risks),
            joinedload(Briefing.metrics),
        )
    ).unique().scalar_one()

    # Construct BriefingRead
    return BriefingRead(
        id=briefing.id,
        company_name=briefing.company_name,
        ticker=briefing.ticker,
        sector=briefing.sector,
        analyst_name=briefing.analyst_name,
        summary=briefing.summary,
        recommendation=briefing.recommendation,
        created_at=briefing.created_at,
        key_points=[kp.point_text for kp in sorted(briefing.key_points, key=lambda x: x.display_order)],
        risks=[r.risk_text for r in sorted(briefing.risks, key=lambda x: x.display_order)],
        metrics=[MetricRead(name=m.metric_name, value=m.metric_value) for m in briefing.metrics],
    )


def get_briefing(db: Session, briefing_id: int) -> Optional[BriefingRead]:
    query = (
        select(Briefing)
        .where(Briefing.id == briefing_id)
        .options(
            joinedload(Briefing.key_points),
            joinedload(Briefing.risks),
            joinedload(Briefing.metrics),
        )
    )
    briefing = db.execute(query).unique().scalar_one_or_none()
    if not briefing:
        return None

    return BriefingRead(
        id=briefing.id,
        company_name=briefing.company_name,
        ticker=briefing.ticker,
        sector=briefing.sector,
        analyst_name=briefing.analyst_name,
        summary=briefing.summary,
        recommendation=briefing.recommendation,
        created_at=briefing.created_at,
        key_points=[kp.point_text for kp in sorted(briefing.key_points, key=lambda x: x.display_order)],
        risks=[r.risk_text for r in sorted(briefing.risks, key=lambda x: x.display_order)],
        metrics=[MetricRead(name=m.metric_name, value=m.metric_value) for m in briefing.metrics],
    )