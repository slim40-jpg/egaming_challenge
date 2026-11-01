from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), default='player')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    mfa_enabled = db.Column(db.Boolean, default=False, nullable=False)
    mfa_secret = db.Column(db.String(32), nullable=True)
    # 👇 NEW: Player Wallet Balance
    wallet_balance = db.Column(db.Float, default=0.0)

    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'role': self.role,
            'wallet_balance': self.wallet_balance,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }





class PCMirror(db.Model):
    """Minimal public representation of each PC — kept in sync by the local server."""
    __tablename__ = 'pc_mirror'
    id = db.Column(db.Integer, primary_key=True)
    center_id = db.Column(db.String(50), nullable=False, default='main')
    pc_id = db.Column(db.String(100), nullable=False)  # MAC address
    name = db.Column(db.String(100), default='PC')
    online = db.Column(db.Boolean, default=False)
    state = db.Column(db.String(20), default='offline')  # available|reserved|in_session|offline|maintenance
    installed_games = db.Column(db.JSON, default=list)
    last_sync = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (db.UniqueConstraint('center_id', 'pc_id', name='uq_center_pc'),)

    def to_dict(self):
        return {
            'pc_id': self.pc_id,
            'center_id': self.center_id,
            'name': self.name,
            'online': self.online,
            'state': self.state,
            'installed_games': self.installed_games or [],
            'last_sync': self.last_sync.isoformat() if self.last_sync else None,
        }


class Reservation(db.Model):
    __tablename__ = 'reservations'

    id = db.Column(db.String(36), primary_key=True)
    pc_id = db.Column(db.String(50), nullable=False)
    center_id = db.Column(db.String(50), nullable=False, default='main')
    user_name = db.Column(db.String(100), nullable=False)
    user_email = db.Column(db.String(100), nullable=False)
    user_phone = db.Column(db.String(20))
    start_time = db.Column(db.DateTime, nullable=False)
    end_time = db.Column(db.DateTime, nullable=False)
    status = db.Column(db.String(20), default='accepted')
    synced = db.Column(db.Boolean, default=False)
    synced_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(20), default='pending') 


    def to_dict(self):
        return {
            'id': self.id,
            'pc_id': self.pc_id,
            'center_id': self.center_id,
            'user_name': self.user_name,
            'user_email': self.user_email,
            'user_phone': self.user_phone,
            'start_time': self.start_time.isoformat(),
            'end_time': self.end_time.isoformat(),
            'status': self.status,
            'synced': self.synced,
            'synced_at': self.synced_at.isoformat() if self.synced_at else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

class Tournament(db.Model):
    __tablename__ = 'tournaments'
    id = db.Column(db.String(36), primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    game = db.Column(db.String(50), default='Valorant')
    status = db.Column(db.String(20), default='pending') # 'pending', 'active', 'completed'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    teams = db.relationship('TournamentTeam', backref='tournament', lazy=True)

class TournamentTeam(db.Model):
    __tablename__ = 'tournament_teams'
    id = db.Column(db.Integer, primary_key=True)
    tournament_id = db.Column(db.String(36), db.ForeignKey('tournaments.id'), nullable=False)
    name = db.Column(db.String(50), nullable=False)
    score = db.Column(db.Integer, default=0)

class Plan(db.Model):
    """A subscription plan (Free, Basic, Premium, Pro Gamer)"""
    __tablename__ = 'plans'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    price_per_month = db.Column(db.Float, nullable=False, default=0.0)
    included_hours = db.Column(db.Float, nullable=False, default=0.0)
    discount_percent = db.Column(db.Integer, nullable=False, default=0)
    color = db.Column(db.String(20), default='gray')
    description = db.Column(db.String(255))
    is_active = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'price_per_month': self.price_per_month,
            'included_hours': self.included_hours,
            'discount_percent': self.discount_percent,
            'color': self.color,
            'description': self.description,
            'is_active': self.is_active,
        }


class Subscription(db.Model):
    """An active subscription for a user"""
    __tablename__ = 'subscriptions'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    plan_id = db.Column(db.Integer, db.ForeignKey('plans.id'), nullable=False)
    started_at = db.Column(db.DateTime, default=datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=False)
    hours_remaining = db.Column(db.Float, default=0.0)
    is_active = db.Column(db.Boolean, default=True)

    plan = db.relationship('Plan', backref='subscriptions')
    user = db.relationship('User', backref='subscriptions')

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'plan_id': self.plan_id,
            'plan_name': self.plan.name if self.plan else None,
            'plan_color': self.plan.color if self.plan else 'gray',
            'started_at': self.started_at.isoformat() if self.started_at else None,
            'expires_at': self.expires_at.isoformat() if self.expires_at else None,
            'hours_remaining': self.hours_remaining,
            'is_active': self.is_active,
        }   

class Transaction(db.Model):
    __tablename__ = 'transactions'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    type = db.Column(db.String(30), nullable=False)  # recharge | session_deduction | subscription | admin_adjustment | refund
    description = db.Column(db.String(200))
    balance_after = db.Column(db.Float, nullable=True)   # NEW
    created_by = db.Column(db.String(80), nullable=True) # NEW: admin username for admin_adjustment
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'amount': self.amount,
            'type': self.type,
            'description': self.description,
            'balance_after': self.balance_after,
            'created_by': self.created_by,
            'timestamp': self.timestamp.isoformat()
        }  