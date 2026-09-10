"""initial_schema

Revision ID: 139dc7ff0a3d
Revises: 
Create Date: 2026-09-06 21:57:33.012273

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '139dc7ff0a3d'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'users',
        sa.Column('id', sa.Integer(), primary_key=True, index=True),
        sa.Column('email', sa.String(length=255), nullable=False, unique=True),
        sa.Column('full_name', sa.String(length=255), nullable=False),
        sa.Column('password_hash', sa.String(length=255), nullable=True),
        sa.Column('role', sa.String(length=50), server_default='user'),
        sa.Column('is_active', sa.Boolean(), server_default='true'),
        sa.Column('plan', sa.String(length=50), server_default='Free Starter'),
        sa.Column('words_used', sa.Integer(), server_default='0'),
        sa.Column('words_limit', sa.Integer(), server_default='5000'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('password_changed_at', sa.DateTime(), nullable=True),
        sa.Column('reset_token_jti', sa.String(length=64), nullable=True),
    )
    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)
    op.create_index(op.f('ix_users_id'), 'users', ['id'], unique=False)

    op.create_table(
        'api_keys',
        sa.Column('id', sa.String(length=50), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('key', sa.String(length=255), nullable=True),
        sa.Column('key_hash', sa.String(length=64), nullable=True),
        sa.Column('key_prefix', sa.String(length=20), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('last_used', sa.String(length=100), server_default='Never'),
    )
    op.create_index(op.f('ix_api_keys_id'), 'api_keys', ['id'], unique=False)
    op.create_index(op.f('ix_api_keys_key'), 'api_keys', ['key'], unique=False)
    op.create_index(op.f('ix_api_keys_key_hash'), 'api_keys', ['key_hash'], unique=True)

    op.create_table(
        'scan_records',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=True),
        sa.Column('source_filename', sa.String(length=255), server_default='Direct Input'),
        sa.Column('text_snippet', sa.Text(), nullable=False),
        sa.Column('full_text', sa.Text(), nullable=True),
        sa.Column('word_count', sa.Integer(), server_default='0'),
        sa.Column('char_count', sa.Integer(), server_default='0'),
        sa.Column('prob_ai', sa.Float(), nullable=False),
        sa.Column('prob_human', sa.Float(), nullable=False),
        sa.Column('verdict', sa.String(length=50), nullable=False),
        sa.Column('model_key', sa.String(length=50), nullable=False),
        sa.Column('num_chunks', sa.Integer(), server_default='1'),
        sa.Column('sha256_hash', sa.String(length=64), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )
    op.create_index(op.f('ix_scan_records_id'), 'scan_records', ['id'], unique=False)
    op.create_index(op.f('ix_scan_records_sha256_hash'), 'scan_records', ['sha256_hash'], unique=False)


def downgrade() -> None:
    op.drop_table('scan_records')
    op.drop_table('api_keys')
    op.drop_table('users')
