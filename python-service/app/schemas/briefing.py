from datetime import datetime
from typing import List

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class MetricCreate(BaseModel):
    name: str
    value: str


class MetricRead(BaseModel):
    name: str
    value: str


class BriefingCreate(BaseModel):
    company_name: str = Field(alias='companyName', min_length=1)
    ticker: str = Field(alias='ticker')
    sector: str | None = Field(alias='sector', default=None)
    analyst_name: str = Field(alias='analystName')
    summary: str = Field(alias='summary', min_length=20)
    recommendation: str = Field(alias='recommendation', min_length=10)
    key_points: List[str] = Field(alias='keyPoints', min_length=2)
    risks: List[str] = Field(alias='risks', min_length=1)
    metrics: List[MetricCreate] = Field(alias='metrics')

    @field_validator('ticker', mode='before')
    @classmethod
    def uppercase_ticker(cls, v):
        return v.upper() if isinstance(v, str) else v

    @model_validator(mode='after')
    def validate_unique_metric_names(self):
        names = [m.name for m in self.metrics]
        if len(names) != len(set(names)):
            raise ValueError('Metric names must be unique within a briefing')
        return self


class BriefingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_name: str
    ticker: str
    sector: str | None
    analyst_name: str
    summary: str
    recommendation: str
    created_at: datetime
    key_points: List[str]
    risks: List[str]
    metrics: List[MetricRead]