"""Idempotent database seed script for comparison sample data, demo accounts, and marketplace catalog."""

import logging
import re

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.catalog import Category, Inventory, Product
from app.models.user import User, Vendor
from app.providers.fixture_adapter import FixtureProviderAdapter
from app.providers.matcher import parse_pack_size, strip_pack_from_name
from app.services.ingestion_service import run_ingestion

logger = logging.getLogger(__name__)

DEMO_USERS = [
    {
        "email": "admin@quickbasket.in",
        "full_name": "Platform Admin",
        "password": "AdminDemoPassword123!",
        "role": "admin",
    },
    {
        "email": "customer@quickbasket.in",
        "full_name": "Demo Customer",
        "password": "CustomerDemoPassword123!",
        "role": "customer",
    },
    {
        "email": "vendor1@quickbasket.in",
        "full_name": "FreshMart Owner",
        "password": "VendorDemoPassword123!",
        "role": "vendor",
        "business_name": "FreshMart Groceries",
        "vendor_status": "approved",
    },
    {
        "email": "vendor2@quickbasket.in",
        "full_name": "DailyBasket Owner",
        "password": "VendorDemoPassword123!",
        "role": "vendor",
        "business_name": "DailyBasket Essentials",
        "vendor_status": "approved",
    },
    {
        "email": "pending_vendor@quickbasket.in",
        "full_name": "Pending Seller",
        "password": "VendorDemoPassword123!",
        "role": "vendor",
        "business_name": "Pending Organic Store",
        "vendor_status": "pending",
    },
]

DEMO_CATEGORIES = [
    ("Dairy & Breakfast", "Fresh milk, curd, butter, and morning staples."),
    ("Staples & Grains", "Atta, rice, salt, pulses, and daily cooking essentials."),
    ("Oils & Ghee", "Cooking oils, mustard oil, sunflower oil, and desi ghee."),
    ("Instant & Packaged Food", "Noodles, snacks, sauces, and ready-to-cook items."),
    ("Beverages", "Tea, coffee, juices, and health drinks."),
]

DEMO_MARKETPLACE_PRODUCTS = [
    {
        "vendor_email": "vendor1@quickbasket.in",
        "category_slug": "dairy-breakfast",
        "name": "FarmFresh Toned Milk 500ml",
        "brand": "FarmFresh",
        "pack_size": "500ml",
        "description": "Pasteurized toned cow milk sourced daily from local dairies.",
        "image_url": "/images/milk.svg",
        "price_paise": 3100,
        "stock_quantity": 25,
    },
    {
        "vendor_email": "vendor1@quickbasket.in",
        "category_slug": "staples-grains",
        "name": "Organic Whole Wheat Chakki Atta 5kg",
        "brand": "FreshMart Select",
        "pack_size": "5kg",
        "description": "Stone-ground 100% MP Sharbati whole wheat flour.",
        "image_url": "/images/atta.svg",
        "price_paise": 25500,
        "stock_quantity": 18,
    },
    {
        "vendor_email": "vendor1@quickbasket.in",
        "category_slug": "dairy-breakfast",
        "name": "FreshMart Thick Dahi Curd 400g",
        "brand": "FreshMart Select",
        "pack_size": "400g",
        "description": "Creamy set curd made with double-toned milk.",
        "image_url": "/images/curd.svg",
        "price_paise": 3300,
        "stock_quantity": 30,
    },
    {
        "vendor_email": "vendor2@quickbasket.in",
        "category_slug": "staples-grains",
        "name": "Iodized Crystal Sea Salt 1kg",
        "brand": "DailyBasket",
        "pack_size": "1kg",
        "description": "Vacuum-evaporated pure iodized cooking salt.",
        "image_url": "/images/salt.svg",
        "price_paise": 2500,
        "stock_quantity": 40,
    },
    {
        "vendor_email": "vendor2@quickbasket.in",
        "category_slug": "oils-ghee",
        "name": "Cold-Pressed Sunflower Cooking Oil 1L",
        "brand": "DailyBasket",
        "pack_size": "1L",
        "description": "Light refined & cold-pressed sunflower oil for everyday cooking.",
        "image_url": "/images/oil.svg",
        "price_paise": 14200,
        "stock_quantity": 15,
    },
    {
        "vendor_email": "vendor2@quickbasket.in",
        "category_slug": "instant-packaged-food",
        "name": "Masala Instant Noodles 70g",
        "brand": "QuickBite",
        "pack_size": "70g",
        "description": "2-minute spiced masala instant wheat noodles.",
        "image_url": "/images/noodles.svg",
        "price_paise": 1400,
        "stock_quantity": 50,
    },
]


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def seed_database(db: Session) -> None:
    """Seed demo users, approved/pending vendors, categories, marketplace products, and comparison fixtures."""
    vendors_by_email: dict[str, Vendor] = {}

    for entry in DEMO_USERS:
        user = db.query(User).filter(User.email == entry["email"]).first()
        if not user:
            user = User(
                email=entry["email"],
                full_name=entry["full_name"],
                password_hash=hash_password(entry["password"]),
                role=entry["role"],
                active=True,
            )
            db.add(user)
            db.flush()

        if entry["role"] == "vendor":
            vendor = db.query(Vendor).filter(Vendor.user_id == user.id).first()
            if not vendor:
                vendor = Vendor(
                    user_id=user.id,
                    business_name=entry["business_name"],
                    contact_email=entry["email"],
                    status=entry["vendor_status"],
                )
                db.add(vendor)
                db.flush()
            vendors_by_email[entry["email"]] = vendor

    categories_by_slug: dict[str, Category] = {}
    for cat_name, cat_desc in DEMO_CATEGORIES:
        slug = _slugify(cat_name)
        cat = db.query(Category).filter(Category.slug == slug).first()
        if not cat:
            cat = Category(name=cat_name, slug=slug, description=cat_desc, active=True)
            db.add(cat)
            db.flush()
        categories_by_slug[slug] = cat

    for item in DEMO_MARKETPLACE_PRODUCTS:
        vendor = vendors_by_email.get(item["vendor_email"])
        category = categories_by_slug.get(item["category_slug"])
        if not vendor or not category:
            continue
        existing_product = (
            db.query(Product)
            .filter(
                Product.vendor_id == vendor.id,
                Product.product_type == "marketplace",
                Product.name == item["name"],
            )
            .first()
        )
        if not existing_product:
            parsed = parse_pack_size(item["pack_size"])
            product = Product(
                vendor_id=vendor.id,
                category_id=category.id,
                name=item["name"],
                normalized_name=strip_pack_from_name(item["name"], item["pack_size"]),
                brand=item["brand"],
                description=item["description"],
                pack_size=item["pack_size"],
                pack_quantity_value=parsed.quantity_value,
                pack_unit=parsed.base_unit,
                image_url=item["image_url"],
                price_paise=item["price_paise"],
                active=True,
                archived=False,
                product_type="marketplace",
            )
            db.add(product)
            db.flush()
            db.add(Inventory(product_id=product.id, quantity=item["stock_quantity"]))

    db.commit()

    # Seed comparison fixture offers for both supported demo locations
    adapter = FixtureProviderAdapter(mode="json")
    for location in ("Bengaluru-560001", "Mumbai-400001"):
        run = run_ingestion(db=db, adapter=adapter, location=location)
        logger.info(
            "Seeded comparison offers for %s: status=%s fetched=%s persisted=%s",
            location,
            run.status,
            run.records_fetched,
            run.records_persisted,
        )


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    with SessionLocal() as db:
        seed_database(db)
    print("Database seed completed successfully.")


if __name__ == "__main__":
    main()
