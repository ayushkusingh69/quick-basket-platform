"""Platform, ProductPrice, and IngestionRun ORM models for price comparison."""

import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Platform(Base):
    __tablename__ = "platforms"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    prices: Mapped[list["ProductPrice"]] = relationship("ProductPrice", back_populates="platform")
    ingestion_runs: Mapped[list["IngestionRun"]] = relationship(
        "IngestionRun", back_populates="platform"
    )


class ProductPrice(Base):
    __tablename__ = "product_prices"
    __table_args__ = (
        UniqueConstraint(
            "canonical_product_id",
            "platform_id",
            "location",
            name="uq_product_prices_product_platform_location",
        ),
        CheckConstraint(
            "price_paise IS NULL OR price_paise >= 0",
            name="ck_product_prices_price_nonnegative",
        ),
        CheckConstraint(
            "mrp_paise IS NULL OR mrp_paise >= 0",
            name="ck_product_prices_mrp_nonnegative",
        ),
        CheckConstraint(
            "availability IN ('in_stock', 'out_of_stock', 'unknown')",
            name="ck_product_prices_availability",
        ),
        CheckConstraint(
            "source_type IN ('sample', 'local_fixture', 'authorized_api')",
            name="ck_product_prices_source_type",
        ),
        Index("ix_product_prices_location_avail", "location", "availability"),
        Index("ix_product_prices_price", "price_paise"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    canonical_product_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False
    )
    platform_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("platforms.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    location: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    external_id: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    price_paise: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    mrp_paise: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    discount_percent: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    availability: Mapped[str] = mapped_column(String(20), nullable=False, default="unknown")
    eta_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_type: Mapped[str] = mapped_column(String(30), nullable=False, default="sample")
    source_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_stale: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    needs_manual_review: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    observed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    canonical_product: Mapped["Product"] = relationship("Product", back_populates="prices")
    platform: Mapped["Platform"] = relationship("Platform", back_populates="prices")


class IngestionRun(Base):
    __tablename__ = "ingestion_runs"
    __table_args__ = (
        CheckConstraint(
            "status IN ('running', 'success', 'partial', 'failed')",
            name="ck_ingestion_runs_status",
        ),
        Index("ix_ingestion_runs_started_at", "started_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    platform_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("platforms.id", ondelete="SET NULL"), nullable=True
    )
    adapter_name: Mapped[str] = mapped_column(String(80), nullable=False)
    location: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="running")
    records_fetched: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_persisted: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    finished_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    platform: Mapped[Optional["Platform"]] = relationship(
        "Platform", back_populates="ingestion_runs"
    )
