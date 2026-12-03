"""Database tables.

Chat conversations are deliberately NOT stored here: they live in memory only
and disappear on "forget this conversation" or server restart (no-trace).
"""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Case(Base):
    __tablename__ = "cases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    reference: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    pin_hash: Mapped[str] = mapped_column(String(128))
    path: Mapped[str] = mapped_column(String(32))  # informal | workplace | police
    status: Mapped[str] = mapped_column(String(32), default="submitted")
    urgency: Mapped[str] = mapped_column(String(16), default="normal")
    report: Mapped[dict] = mapped_column(JSON)  # survivor-approved structured report
    consent: Mapped[dict] = mapped_column(JSON, default=dict)
    # how a case worker can reach her safely (phone, safe times, cover story): encrypted, optional
    contact_enc: Mapped[str | None] = mapped_column(Text, nullable=True, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    evidence: Mapped[list["Evidence"]] = relationship(back_populates="case")
    events: Mapped[list["CaseEvent"]] = relationship(
        back_populates="case", order_by="CaseEvent.id"
    )


class Evidence(Base):
    __tablename__ = "evidence"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vault_id: Mapped[str] = mapped_column(String(64), index=True)
    case_id: Mapped[int | None] = mapped_column(ForeignKey("cases.id"), nullable=True)
    filename: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(100))
    size_bytes: Mapped[int] = mapped_column(Integer)
    sha256: Mapped[str] = mapped_column(String(64))
    stored_path: Mapped[str] = mapped_column(String(255))
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    category: Mapped[str] = mapped_column(String(40), default="other")
    labels: Mapped[list] = mapped_column(JSON, default=list)
    extracted_text: Mapped[str] = mapped_column(Text, default="")
    summary_am: Mapped[str] = mapped_column(Text, default="")
    summary_en: Mapped[str] = mapped_column(Text, default="")
    quality: Mapped[dict] = mapped_column(JSON, default=dict)
    analysed_by: Mapped[str] = mapped_column(String(20), default="offline")
    # extra AI findings, e.g. {"injuries": [{body_area, appearance, approx_size}], "what_it_shows": ...}
    details: Mapped[dict | None] = mapped_column(JSON, nullable=True, default=dict)

    case: Mapped[Case | None] = relationship(back_populates="evidence")


class CaseEvent(Base):
    """Tamper-evident history: each event stores the hash of the previous one."""

    __tablename__ = "case_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    case_id: Mapped[int] = mapped_column(ForeignKey("cases.id"), index=True)
    kind: Mapped[str] = mapped_column(String(40))
    detail: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64))

    case: Mapped[Case] = relationship(back_populates="events")


class SafetyCircle(Base):
    """Her trusted people for Silent SOS. Found by HMAC(code word + PIN); contents encrypted.

    The app keeps nothing on her phone, so the circle lives here and she unlocks it
    with her code word and PIN. `token` is a random bearer secret held only in app memory.
    """

    __tablename__ = "safety_circles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    token: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    lookup: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    data_enc: Mapped[str] = mapped_column(Text)  # {name, contacts:[{name, phone}], code_word, lang, her_phone}
    sos_code: Mapped[str] = mapped_column(String(12), default="")  # calculator code, e.g. "999"
    alert_case_worker: Mapped[bool] = mapped_column(Boolean, default=False)
    checkin_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_alert_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    alerts: Mapped[list["SosAlert"]] = relationship(back_populates="circle", cascade="all, delete-orphan")


class SosAlert(Base):
    __tablename__ = "sos_alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    circle_id: Mapped[int] = mapped_column(ForeignKey("safety_circles.id"), index=True)
    trigger: Mapped[str] = mapped_column(String(24))  # code_word | tap | calculator | checkin_missed | test
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lon: Mapped[float | None] = mapped_column(Float, nullable=True)
    sent: Mapped[list] = mapped_column(JSON, default=list)  # [{to: masked, status}]
    to_case_worker: Mapped[bool] = mapped_column(Boolean, default=False)
    handled: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    circle: Mapped[SafetyCircle] = relationship(back_populates="alerts")
