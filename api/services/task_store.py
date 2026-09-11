import os
import json
import logging
from typing import Dict, Any, Optional

import time

logger = logging.getLogger("textscan.services.task_store")

class TaskDict(dict):
    def __init__(self, store, task_id: str, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._store = store
        self._task_id = task_id

    def __setitem__(self, key, value):
        if self.get(key) == value:
            return  # Skip redundant sync if value did not change
        super().__setitem__(key, value)
        if self._store is not None:
            self._store._sync_task(self._task_id, dict(self))

    def update(self, *args, **kwargs):
        super().update(*args, **kwargs)
        if self._store is not None:
            self._store._sync_task(self._task_id, dict(self))

class DistributedTaskStore:
    def __init__(self, redis_client=None, default_ttl: int = 3600, prefix: str = "task"):
        self.default_ttl = default_ttl
        self.prefix = prefix
        self.in_memory: Dict[str, Dict[str, Any]] = {}
        self.redis_client = redis_client

        if self.redis_client is None:
            redis_url = os.environ.get("REDIS_URL")
            if redis_url:
                try:
                    import redis
                    client = redis.from_url(redis_url, decode_responses=True)
                    client.ping()
                    self.redis_client = client
                    logger.info("Distributed Redis TaskStore initialized (%s)", redis_url)
                except Exception as e:
                    logger.warning("Redis TaskStore unavailable (%s), falling back to in-memory: %s", redis_url, e)
                    self.redis_client = None

    def _redis_key(self, task_id: str) -> str:
        return f"{self.prefix}:{task_id}"

    def _sync_task(self, task_id: str, data: Dict[str, Any]) -> None:
        self.in_memory[task_id] = data
        if self.redis_client:
            try:
                self.redis_client.setex(self._redis_key(task_id), self.default_ttl, json.dumps(data))
            except Exception as e:
                logger.warning("Redis TaskStore sync error (%s)", e)

    def get(self, task_id: str) -> Optional[TaskDict]:
        if self.redis_client:
            try:
                raw = self.redis_client.get(self._redis_key(task_id))
                if raw:
                    data = json.loads(raw)
                    return TaskDict(self, task_id, data)
            except Exception as e:
                logger.warning("Redis TaskStore get error (%s), using in-memory fallback", e)
        val = self.in_memory.get(task_id)
        if val is not None:
            return TaskDict(self, task_id, val)
        return None

    def set(self, task_id: str, data: Dict[str, Any], ttl: Optional[int] = None) -> None:
        expiry = ttl or self.default_ttl
        self.in_memory[task_id] = data
        if self.redis_client:
            try:
                self.redis_client.setex(self._redis_key(task_id), expiry, json.dumps(data))
            except Exception as e:
                logger.warning("Redis TaskStore set error (%s)", e)

    def update(self, task_id: str, updates: Dict[str, Any]) -> None:
        curr = self.get(task_id) or {}
        curr.update(updates)
        self.set(task_id, dict(curr))

    def __getitem__(self, task_id: str) -> TaskDict:
        val = self.get(task_id)
        if val is None:
            raise KeyError(task_id)
        return val

    def __setitem__(self, task_id: str, data: Dict[str, Any]) -> None:
        self.set(task_id, data)

    def __contains__(self, task_id: str) -> bool:
        if self.redis_client:
            try:
                if self.redis_client.exists(self._redis_key(task_id)):
                    return True
            except Exception:
                pass
        return task_id in self.in_memory

    def keys(self):
        if self.redis_client:
            try:
                pattern = f"{self.prefix}:*"
                if hasattr(self.redis_client, "scan_iter"):
                    r_keys = list(self.redis_client.scan_iter(match=pattern, count=100))
                else:
                    r_keys = self.redis_client.keys(pattern)
                return [k.replace(f"{self.prefix}:", "") for k in r_keys]
            except Exception as e:
                logger.warning("Redis TaskStore keys error: %s", e)
                return list(self.in_memory.keys())
        return list(self.in_memory.keys())

    def cleanup_expired(self) -> None:
        now_ts = time.time()
        for tid in list(self.in_memory.keys()):
            t = self.in_memory.get(tid)
            if t and (now_ts - t.get("timestamp", 0) > self.default_ttl):
                self.in_memory.pop(tid, None)

        if self.redis_client:
            try:
                pattern = f"{self.prefix}:*"
                iterator = (
                    self.redis_client.scan_iter(match=pattern, count=100)
                    if hasattr(self.redis_client, "scan_iter")
                    else self.redis_client.keys(pattern)
                )
                for rk in iterator:
                    ttl_val = self.redis_client.ttl(rk)
                    if ttl_val == -1:  # Key exists with no expiry (orphan)
                        self.redis_client.expire(rk, self.default_ttl)
            except Exception as e:
                logger.warning("Redis TaskStore cleanup error: %s", e)

    def pop(self, task_id: str, default=None):
        if self.redis_client:
            try:
                self.redis_client.delete(self._redis_key(task_id))
            except Exception as e:
                logger.warning("Redis TaskStore delete error: %s", e)
        return self.in_memory.pop(task_id, default)
