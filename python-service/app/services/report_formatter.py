from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, select_autoescape

_TEMPLATE_DIR = Path(__file__).resolve().parents[1] / "templates"


class ReportFormatter:
    """Starter formatter utility for future report-generation work."""

    def __init__(self) -> None:
        self._env = Environment(
            loader=FileSystemLoader(str(_TEMPLATE_DIR)),
            autoescape=select_autoescape(enabled_extensions=("html", "xml"), default_for_string=True),
        )

    def render_base(self, title: str, body: str) -> str:
        template = self._env.get_template("base.html")
        return template.render(title=title, body=body, generated_at=self.generated_timestamp())

    @staticmethod
    def generated_timestamp() -> str:
        return datetime.now(timezone.utc).isoformat()

    @staticmethod
    def format_briefing_for_report(briefing: Any) -> dict[str, Any]:
        """Format a Briefing model instance into a view model dict for template rendering."""
        # Sort nested items by display_order
        key_points = sorted(briefing.key_points, key=lambda x: x.display_order or 0)
        risks = sorted(briefing.risks, key=lambda x: x.display_order or 0)

        return {
            "title": f"Briefing: {briefing.company_name} ({briefing.ticker})",
            "company_info": {
                "name": briefing.company_name,
                "ticker": briefing.ticker,
                "sector": briefing.sector or "N/A",
                "analyst": briefing.analyst_name,
            },
            "executive_summary": briefing.summary,
            "recommendation": briefing.recommendation,
            "key_points": [p.point_text for p in key_points],
            "risks": [r.risk_text for r in risks],
            "metrics": [{"name": m.metric_name, "value": m.metric_value} for m in briefing.metrics],
            "generated_timestamp": (
                briefing.generated_at.strftime("%Y-%m-%d %H:%M:%S UTC")
                if briefing.generated_at
                else "Not yet generated"
            ),
        }
