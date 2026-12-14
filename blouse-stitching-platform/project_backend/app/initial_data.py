from sqlalchemy import text, inspect
from sqlalchemy.orm import Session
from app.database import Base
from app import models
from app.security import get_password_hash
from app.persistent_store import sync_persistent_users

def auto_migrate(engine):
    """
    Safely adds missing columns to existing tables without losing data (supports SQLite & PostgreSQL).
    """
    try:
        inspector = inspect(engine)
        existing_tables = set(inspector.get_table_names())
        with engine.connect() as conn:
            for table_name, table in Base.metadata.tables.items():
                if table_name in existing_tables:
                    existing_cols = {c["name"] for c in inspector.get_columns(table_name)}
                    for col in table.columns:
                        if col.name not in existing_cols:
                            col_type = col.type.compile(engine.dialect)
                            sql = f"ALTER TABLE {table_name} ADD COLUMN {col.name} {col_type};"
                            conn.execute(text(sql))
                            conn.commit()
    except Exception as e:
        print(f"Auto-migrate note: {e}")

def seed_database(db: Session):
    # Ensure all persistent and historical users are restored & synchronized
    try:
        sync_persistent_users(db)
    except Exception as e:
        print(f"Persistent user sync notice: {e}")

    # Ensure default admin account exists
    admin = db.query(models.User).filter(models.User.email == "admin@blouse.com").first()
    if not admin:
        admin = models.User(
            name="Admin",
            email="admin@blouse.com",
            password=get_password_hash("admin123"),
            role="ADMIN"
        )
        db.add(admin)
        db.commit()
        print("Default Admin account seeded: admin@blouse.com / admin123")

    # Seed default categories & designs if empty
    category_count = db.query(models.Category).count()
    if category_count == 0:
        bridal = models.Category(
            name="Bridal",
            description="Exquisite bridal collection with rich embroidery",
            active=True
        )
        traditional = models.Category(
            name="Traditional",
            description="Classic South Indian traditional patterns and motifs",
            active=True
        )
        designer = models.Category(
            name="Designer",
            description="Contemporary chic and modern trendy cuts",
            active=True
        )
        db.add_all([bridal, traditional, designer])
        db.commit()
        db.refresh(bridal)
        db.refresh(traditional)
        db.refresh(designer)

        d1 = models.Design(
            name="Bridal Heavy Maggam Work",
            price=3500.0,
            categoryId=bridal.id,
            imageUrl="/static/images/design-bridal-maggam.jpg",
            description="Exquisite heavy maggam work blouse with intricate gold zardosi embroidery and bridal stone detailing.",
            featured=True,
            active=True
        )
        d2 = models.Design(
            name="Temple Silk Embroidery",
            price=1800.0,
            categoryId=traditional.id,
            imageUrl="/static/images/design-temple-silk.jpg",
            description="Classic temple jewelry inspired silk blouse with pure gold zari piping and elbow sleeves.",
            featured=True,
            active=True
        )
        d3 = models.Design(
            name="Contemporary Minimalist",
            price=1200.0,
            categoryId=designer.id,
            imageUrl="/static/images/design-sweetheart-back.jpg",
            description="Modern sweetheart backless blouse with contrast handcrafted latkans and lightweight silk lining.",
            featured=True,
            active=True
        )
        d4 = models.Design(
            name="Royal Velvet Queen Anne Collar",
            price=2650.0,
            categoryId=bridal.id,
            imageUrl="/static/images/design-velvet-queen.jpg",
            description="Sumptuous midnight velvet blouse crafted with an architectural Queen Anne neckline and zari cuffs.",
            featured=True,
            active=True
        )
        db.add_all([d1, d2, d3, d4])
        db.commit()
        print("Default designs seeded successfully!")

    # Clean up legacy initial seed image URLs once (skip scanning large base64 data URLs)
    legacy_map = [
        ("1550617931", "/static/images/design-sweetheart-back.jpg"),
        ("1610030469983", "/static/images/design-bridal-maggam.jpg"),
        ("1583391733956", "/static/images/design-temple-silk.jpg"),
    ]
    http_designs = db.query(models.Design).filter(models.Design.imageUrl.startswith("http")).all()
    updated_legacy = False
    for row in http_designs:
        url = row.imageUrl or ""
        for fragment, replacement_path in legacy_map:
            if fragment in url:
                row.imageUrl = replacement_path
                updated_legacy = True
                break
    if updated_legacy:
        db.commit()
