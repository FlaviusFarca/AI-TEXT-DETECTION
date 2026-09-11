"""password_reset_jtis_and_stripe_sub

Revision ID: 2a8f9c1b3e4d
Revises: 139dc7ff0a3d
Create Date: 2026-09-11 11:45:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '2a8f9c1b3e4d'
down_revision: Union[str, Sequence[str], None] = '139dc7ff0a3d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add stripe_subscription_id to users table
    op.add_column('users', sa.Column('stripe_subscription_id', sa.String(length=255), nullable=True))

    # 2. Create password_reset_jtis table
    op.create_table(
        'password_reset_jtis',
        sa.Column('jti', sa.String(length=64), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('used_at', sa.DateTime(), nullable=True),
    )
    op.create_index(op.f('ix_password_reset_jtis_jti'), 'password_reset_jtis', ['jti'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_password_reset_jtis_jti'), table_name='password_reset_jtis')
    op.drop_table('password_reset_jtis')
    op.drop_column('users', 'stripe_subscription_id')
