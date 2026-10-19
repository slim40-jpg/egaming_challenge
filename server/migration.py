# migration.py
"""
One-time migration to add new columns to existing tables.
Run: python migration.py
"""
from sqlalchemy import inspect, text
from server import app
from models import db

with app.app_context():
    inspector = inspect(db.engine)

    # ── sessions table ──
    if 'sessions' in inspector.get_table_names():
        cols = [c['name'] for c in inspector.get_columns('sessions')]
        with db.engine.connect() as conn:
            if 'active' not in cols:
                conn.execute(text("ALTER TABLE sessions ADD COLUMN active BOOLEAN DEFAULT 1"))
                print("✅ Added sessions.active")
            if 'paid' not in cols:
                conn.execute(text("ALTER TABLE sessions ADD COLUMN paid BOOLEAN DEFAULT 0"))
                print("✅ Added sessions.paid")
            if 'wallet_tx_id' not in cols:
                conn.execute(text("ALTER TABLE sessions ADD COLUMN wallet_tx_id VARCHAR(36)"))
                print("✅ Added sessions.wallet_tx_id")
            conn.commit()

    # ── Create any new tables (wallet_transactions, subscriptions, vouchers) ──
    db.create_all()
    print("✅ New tables created (if missing)")
    print("✅ Migration complete")