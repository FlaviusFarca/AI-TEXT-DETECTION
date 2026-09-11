import os
import time
import logging
from collections import defaultdict
from typing import Optional

logger = logging.getLogger("textscan.services.rate_limiter")

LUA_ATOMIC_RATE_LIMIT = """
local key = KEYS[1]
local window_start = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local member = ARGV[4]
local ttl = tonumber(ARGV[5])

redis.call('ZREMRANGEBYSCORE', key, '-inf', window_start)
local count = redis.call('ZCARD', key)

if count < limit then
    redis.call('ZADD', key, now, member)
    redis.call('EXPIRE', key, ttl)
    return count + 1
else
    return count + 1
end
"""

class InMemoryRateLimiter:
    """In-memory sliding window rate limiter supporting per-user, per-API-key, and per-IP keys."""
    def __init__(self, requests_per_minute: int = 120):
        self.rpm = requests_per_minute
        self.requests = defaultdict(list)
        self.last_cleanup = time.time()
        
    def check(self, key: str) -> bool:
        now = time.time()
        window = now - 60
        if len(self.requests) > 1000 or (now - self.last_cleanup > 60):
            self.last_cleanup = now
            dead_keys = [k for k, v in list(self.requests.items()) if not v or v[-1] <= window]
            for k in dead_keys:
                self.requests.pop(k, None)

        self.requests[key] = [t for t in self.requests[key] if t > window]
        if len(self.requests[key]) >= self.rpm:
            return False
        self.requests[key].append(now)
        return True

class RateLimiter:
    """Distributed Redis sliding-window rate limiter with transparent fallback to in-memory sliding window."""
    def __init__(self, requests_per_minute: int = 120):
        self.rpm = requests_per_minute
        self.in_memory = InMemoryRateLimiter(requests_per_minute=requests_per_minute)
        self.redis_client = None
        
        redis_url = os.environ.get("REDIS_URL")
        if redis_url:
            try:
                import redis
                client = redis.from_url(redis_url, decode_responses=True)
                client.ping()
                self.redis_client = client
                logger.info("Distributed Redis rate limiter initialized (%s)", redis_url)
            except Exception as e:
                logger.warning("Redis rate limiter unavailable (%s), falling back to in-memory: %s", redis_url, e)
                self.redis_client = None

    def check(self, key: str) -> bool:
        if self.redis_client:
            try:
                r_key = f"ratelimit:{key}"
                now = time.time()
                window_start = now - 60
                member = f"{now}:{time.perf_counter()}"
                
                if hasattr(self.redis_client, "eval"):
                    try:
                        current = self.redis_client.eval(
                            LUA_ATOMIC_RATE_LIMIT,
                            1,
                            r_key,
                            window_start,
                            self.rpm,
                            now,
                            member,
                            60
                        )
                        return int(current) <= self.rpm
                    except Exception as lua_err:
                        logger.warning("Redis Lua rate limit failed (%s), using atomic pipeline", lua_err)
                
                # Pipeline fallback ensuring sliding-window ZSET semantics
                pipe = self.redis_client.pipeline()
                pipe.zremrangebyscore(r_key, "-inf", window_start)
                pipe.zcard(r_key)
                pipe.zadd(r_key, {member: now})
                pipe.expire(r_key, 60)
                results = pipe.execute()
                count_before = results[1]
                if count_before >= self.rpm:
                    self.redis_client.zrem(r_key, member)
                    return False
                return True
            except Exception as e:
                logger.warning("Redis rate limit check error (%s), using in-memory fallback", e)
                return self.in_memory.check(key)
        return self.in_memory.check(key)

class InMemoryGuestQuotaLimiter:
    def __init__(self, daily_word_limit: int = 1500):
        self.daily_limit = daily_word_limit
        self.usage = defaultdict(lambda: {"words": 0, "reset_at": 0.0})

    def check_and_increment(self, ip: str, words_count: int) -> bool:
        now = time.time()
        if len(self.usage) > 2000:
            stale_ips = [k for k, v in list(self.usage.items()) if now > v["reset_at"] + 86400]
            for sip in stale_ips:
                self.usage.pop(sip, None)

        data = self.usage[ip]
        if now >= data["reset_at"]:
            data["words"] = 0
            data["reset_at"] = now + 86400

        if data["words"] + words_count > self.daily_limit:
            return False
        data["words"] += words_count
        return True

    def get_remaining(self, ip: str) -> int:
        now = time.time()
        data = self.usage[ip]
        if now >= data["reset_at"]:
            return self.daily_limit
        return max(0, self.daily_limit - data["words"])

    def refund(self, ip: str, words_count: int):
        data = self.usage[ip]
        data["words"] = max(0, data["words"] - words_count)

LUA_ATOMIC_GUEST_QUOTA = """
local current = redis.call('GET', KEYS[1])
local inc = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])

local current_val = current and tonumber(current) or 0
if current_val + inc > limit then
    return 0
else
    local val = redis.call('INCRBY', KEYS[1], inc)
    if val == inc then
        redis.call('EXPIRE', KEYS[1], ttl)
    end
    return 1
end
"""

class GuestQuotaLimiter:
    def __init__(self, daily_word_limit: int = 1500, redis_client=None):
        self.daily_limit = daily_word_limit
        self.in_memory = InMemoryGuestQuotaLimiter(daily_word_limit=daily_word_limit)
        self.redis_client = redis_client

        if self.redis_client is None:
            redis_url = os.environ.get("REDIS_URL")
            if redis_url:
                try:
                    import redis
                    client = redis.from_url(redis_url, decode_responses=True)
                    client.ping()
                    self.redis_client = client
                    logger.info("Distributed Redis guest quota tracker initialized (%s)", redis_url)
                except Exception as e:
                    logger.warning("Redis guest quota unavailable (%s), falling back to in-memory: %s", redis_url, e)
                    self.redis_client = None

    def _sync_in_memory(self, ip: str, used_words: int) -> None:
        """Sync into local in-memory store without resetting or sliding the 24h window."""
        now = time.time()
        current_entry = self.in_memory.usage.get(ip)
        existing_reset = current_entry["reset_at"] if current_entry else 0.0

        if existing_reset > now:
            target_reset = existing_reset
        else:
            r_ttl = 86400
            if self.redis_client:
                try:
                    ttl_val = self.redis_client.ttl(f"guest_quota:{ip}")
                    if ttl_val and ttl_val > 0:
                        r_ttl = ttl_val
                except Exception:
                    pass
            target_reset = now + r_ttl

        self.in_memory.usage[ip] = {"words": int(used_words), "reset_at": target_reset}

    def check_and_increment(self, ip: str, words_count: int) -> bool:
        if self.redis_client:
            try:
                r_key = f"guest_quota:{ip}"
                if hasattr(self.redis_client, "eval"):
                    try:
                        res = self.redis_client.eval(LUA_ATOMIC_GUEST_QUOTA, 1, r_key, words_count, self.daily_limit, 86400)
                        if res:
                            val = self.redis_client.get(r_key)
                            if val:
                                self._sync_in_memory(ip, int(val))
                        return bool(res)
                    except Exception as lua_err:
                        logger.warning("Redis Lua script failed (%s), falling back to incrby pipeline", lua_err)
                current = self.redis_client.incrby(r_key, words_count)
                if current == words_count:
                    self.redis_client.expire(r_key, 86400)
                if current > self.daily_limit:
                    self.redis_client.decrby(r_key, words_count)
                    return False
                self._sync_in_memory(ip, int(current))
                return True
            except Exception as e:
                logger.warning("Redis guest quota check error (%s), using in-memory fallback", e)
                return self.in_memory.check_and_increment(ip, words_count)
        return self.in_memory.check_and_increment(ip, words_count)

    def get_remaining(self, ip: str) -> int:
        if self.redis_client:
            try:
                r_key = f"guest_quota:{ip}"
                val = self.redis_client.get(r_key)
                used = int(val) if val else 0
                self._sync_in_memory(ip, used)
                return max(0, self.daily_limit - used)
            except Exception as e:
                logger.warning("Redis guest quota get_remaining error (%s), using in-memory fallback", e)
                return self.in_memory.get_remaining(ip)
        return self.in_memory.get_remaining(ip)

    def refund(self, ip: str, words_count: int):
        if self.redis_client:
            try:
                r_key = f"guest_quota:{ip}"
                val = self.redis_client.decrby(r_key, words_count)
                if val < 0:
                    self.redis_client.set(r_key, 0)
            except Exception as e:
                logger.warning("Redis guest quota refund error (%s)", e)
        self.in_memory.refund(ip, words_count)
