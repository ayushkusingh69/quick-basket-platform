"""Export all ORM models so Alembic autogenerate and metadata discover every table."""

from app.models.audit import AuditLog
from app.models.catalog import Category, Inventory, Product
from app.models.comparison import IngestionRun, Platform, ProductPrice
from app.models.order import Cart, CartItem, Commission, Order, OrderItem, Payment
from app.models.user import User, Vendor

__all__ = [
    "AuditLog",
    "Cart",
    "CartItem",
    "Category",
    "Commission",
    "IngestionRun",
    "Inventory",
    "Order",
    "OrderItem",
    "Payment",
    "Platform",
    "Product",
    "ProductPrice",
    "User",
    "Vendor",
]
