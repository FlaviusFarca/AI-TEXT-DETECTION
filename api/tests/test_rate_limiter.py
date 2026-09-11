import pytest
import time
from unittest.mock import MagicMock, patch
from main import (
    InMemoryRateLimiter,
    RateLimiter,
    InMemoryGuestQuotaLimiter,
    GuestQuotaLimiter,
)

class TestInMemoryRateLimiter:
    def test_allows_under_limit(self):
        limiter = InMemoryRateLimiter(requests_per_minute=5)
        for _ in range(5):
            assert limiter.check("user-1") is True

    def test_blocks_exceeding_limit(self):
        limiter = InMemoryRateLimiter(requests_per_minute=3)
        assert limiter.check("user-2") is True
        assert limiter.check("user-2") is True
        assert limiter.check("user-2") is True
        assert limiter.check("user-2") is False

    def test_sliding_window_expiration(self):
        limiter = InMemoryRateLimiter(requests_per_minute=2)
        old_time = time.time() - 65
        limiter.requests["user-old"] = [old_time, old_time]
        # Since timestamps are older than 60s window, new checks should succeed
        assert limiter.check("user-old") is True

    def test_cleanup_trigger_on_high_key_count(self):
        limiter = InMemoryRateLimiter(requests_per_minute=10)
        old_time = time.time() - 70
        # Populate > 1000 dead keys
        for i in range(1005):
            limiter.requests[f"dead-{i}"] = [old_time]
        
        # Checking any key triggers cleanup of dead keys
        limiter.check("active-user")
        assert len(limiter.requests) < 1000

class TestRedisRateLimiter:
    def test_redis_first_request_atomic_lua(self):
        limiter = RateLimiter(requests_per_minute=60)
        mock_redis = MagicMock()
        mock_redis.eval.return_value = 1
        limiter.redis_client = mock_redis

        result = limiter.check("client-ip-127")
        assert result is True
        mock_redis.eval.assert_called_once()
        args, _ = mock_redis.eval.call_args
        assert "ZREMRANGEBYSCORE" in args[0]
        assert "ZCARD" in args[0]
        assert "ZADD" in args[0]
        assert "EXPIRE" in args[0]
        assert args[2] == "ratelimit:client-ip-127"

    def test_redis_subsequent_request_under_limit(self):
        limiter = RateLimiter(requests_per_minute=60)
        mock_redis = MagicMock()
        mock_redis.eval.return_value = 15
        limiter.redis_client = mock_redis

        result = limiter.check("client-ip-127")
        assert result is True
        mock_redis.eval.assert_called_once()

    def test_redis_request_exceeding_limit(self):
        limiter = RateLimiter(requests_per_minute=60)
        mock_redis = MagicMock()
        mock_redis.eval.return_value = 61
        limiter.redis_client = mock_redis

        result = limiter.check("heavy-requester")
        assert result is False

    def test_redis_exception_falls_back_to_in_memory(self):
        limiter = RateLimiter(requests_per_minute=5)
        mock_redis = MagicMock()
        mock_redis.eval.side_effect = ConnectionError("Redis connection refused")
        limiter.redis_client = mock_redis

        # The check must not throw, must fall back to in-memory limiter
        result = limiter.check("fallback-key")
        assert result is True

    @patch("redis.from_url")
    def test_init_redis_connection_success(self, mock_from_url):
        mock_client = MagicMock()
        mock_from_url.return_value = mock_client
        with patch.dict("os.environ", {"REDIS_URL": "redis://localhost:6379/0"}):
            limiter = RateLimiter(requests_per_minute=100)
            assert limiter.redis_client is not None
            mock_client.ping.assert_called_once()

    @patch("redis.from_url")
    def test_init_redis_connection_failure_falls_back(self, mock_from_url):
        mock_from_url.side_effect = Exception("Cannot resolve hostname")
        with patch.dict("os.environ", {"REDIS_URL": "redis://bad-host:6379/0"}):
            limiter = RateLimiter(requests_per_minute=100)
            assert limiter.redis_client is None

class TestGuestQuotaLimiter:
    def test_in_memory_allows_and_tracks_usage(self):
        limiter = InMemoryGuestQuotaLimiter(daily_word_limit=1500)
        assert limiter.check_and_increment("10.0.0.1", 300) is True
        assert limiter.get_remaining("10.0.0.1") == 1200
        assert limiter.check_and_increment("10.0.0.1", 1000) is True
        assert limiter.get_remaining("10.0.0.1") == 200
        # Exceeding 1500 limit
        assert limiter.check_and_increment("10.0.0.1", 250) is False
        assert limiter.get_remaining("10.0.0.1") == 200

    def test_redis_first_increment_atomic_lua(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock()
        mock_redis.eval.return_value = 1
        limiter.redis_client = mock_redis

        assert limiter.check_and_increment("192.168.1.50", 250) is True
        mock_redis.eval.assert_called_once()

    def test_redis_exceeding_quota_atomic_lua(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock()
        mock_redis.eval.return_value = 0
        limiter.redis_client = mock_redis

        assert limiter.check_and_increment("192.168.1.50", 200) is False
        mock_redis.eval.assert_called_once()

    def test_redis_eval_exception_falls_back_to_incrby(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock()
        mock_redis.eval.side_effect = Exception("Lua script execution error")
        mock_redis.incrby.return_value = 350
        limiter.redis_client = mock_redis

        assert limiter.check_and_increment("192.168.1.75", 350) is True
        mock_redis.eval.assert_called_once()
        mock_redis.incrby.assert_called_once_with("guest_quota:192.168.1.75", 350)
        mock_redis.expire.assert_called_once_with("guest_quota:192.168.1.75", 86400)

    def test_redis_fallback_first_increment_sets_24h_expiration(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock(spec=["incrby", "decrby", "expire", "get"])
        mock_redis.incrby.return_value = 250
        limiter.redis_client = mock_redis

        assert limiter.check_and_increment("192.168.1.50", 250) is True
        mock_redis.incrby.assert_called_once_with("guest_quota:192.168.1.50", 250)
        mock_redis.expire.assert_called_once_with("guest_quota:192.168.1.50", 86400)

    def test_redis_fallback_exceeding_quota_rolls_back(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock(spec=["incrby", "decrby", "expire", "get"])
        mock_redis.incrby.return_value = 1600
        limiter.redis_client = mock_redis

        assert limiter.check_and_increment("192.168.1.50", 200) is False
        # Verifies atomic rollback to prevent infinite limit drift
        mock_redis.decrby.assert_called_once_with("guest_quota:192.168.1.50", 200)

    def test_redis_get_remaining(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock()
        mock_redis.get.return_value = "600"
        limiter.redis_client = mock_redis

        assert limiter.get_remaining("192.168.1.50") == 900

    def test_redis_failure_falls_back_to_in_memory(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock()
        mock_redis.incrby.side_effect = ConnectionError("Redis timed out")
        limiter.redis_client = mock_redis

        # Must cleanly use in_memory fallback without throwing exception
        result = limiter.check_and_increment("10.10.10.10", 100)
        assert result is True

    def test_in_memory_refund(self):
        limiter = InMemoryGuestQuotaLimiter(daily_word_limit=1500)
        limiter.check_and_increment("10.0.0.2", 500)
        assert limiter.get_remaining("10.0.0.2") == 1000
        limiter.refund("10.0.0.2", 200)
        assert limiter.get_remaining("10.0.0.2") == 1200
        # Over-refund does not become negative
        limiter.refund("10.0.0.2", 2000)
        assert limiter.get_remaining("10.0.0.2") == 1500

    def test_redis_shadow_sync_stores_dict_preventing_type_error(self):
        limiter = GuestQuotaLimiter(daily_word_limit=1500)
        mock_redis = MagicMock()
        mock_redis.eval.return_value = 1
        mock_redis.get.return_value = "500"
        limiter.redis_client = mock_redis

        # Calling check_and_increment triggers shadow-sync
        assert limiter.check_and_increment("192.168.1.99", 500) is True
        # Verify in-memory entry is a dict with 'words' and 'reset_at'
        stored = limiter.in_memory.usage["192.168.1.99"]
        assert isinstance(stored, dict)
        assert stored["words"] == 500
        assert "reset_at" in stored

        # Now simulate Redis downtime and fallback to in_memory
        limiter.redis_client = None
        # This MUST NOT raise TypeError: tuple indices must be integers or slices
        rem = limiter.get_remaining("192.168.1.99")
        assert rem == 1000
        assert limiter.check_and_increment("192.168.1.99", 100) is True


@pytest.mark.asyncio
async def test_production_lifespan_requires_redis_for_guest_quota(monkeypatch):
    import main
    from unittest.mock import patch

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("JWT_SECRET", "a8f5b2c9d3e7104856f1a9b2c3d4e5f67890123456789abcdef0123456789abc")
    monkeypatch.delenv("ALLOW_IN_MEMORY_QUOTA_IN_PRODUCTION", raising=False)
    monkeypatch.setattr(main.guest_quota_limiter, "redis_client", None)
    monkeypatch.setattr(main.rate_limiter, "redis_client", None)

    # 1. Without opt-in, startup fails with RuntimeError
    with pytest.raises(RuntimeError) as exc_info:
        async with main.lifespan(main.app):
            pass
    assert "Redis is unreachable in production mode" in str(exc_info.value)

    # 2. With explicit ALLOW_IN_MEMORY_QUOTA_IN_PRODUCTION=true, startup proceeds
    monkeypatch.setenv("ALLOW_IN_MEMORY_QUOTA_IN_PRODUCTION", "true")
    with patch("database.init_db"), patch("model_engine.engine.load"), patch("model_engine.engine.get_model"), patch("stylometric_engine.stylometric_engine.load"):
        async with main.lifespan(main.app):
            pass

