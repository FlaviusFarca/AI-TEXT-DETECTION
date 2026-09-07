import pytest
from unittest.mock import patch, MagicMock
from main import task_store, process_detection_task
import uuid

def test_create_background_task_and_poll(client):
    response = client.post("/api/tasks/detect", json={
        "text": "Artificial intelligence models are rapidly changing how students write academic essays and research papers.",
        "model": "v2",
        "threshold": 0.5,
    })
    assert response.status_code == 200
    data = response.json()
    assert "task_id" in data
    assert data["status"] == "queued"
    task_id = data["task_id"]
    assert data["poll_url"] == f"/api/tasks/{task_id}"

    # Poll status
    poll_resp = client.get(f"/api/tasks/{task_id}")
    assert poll_resp.status_code == 200
    poll_data = poll_resp.json()
    assert poll_data["task_id"] == task_id
    assert poll_data["status"] in ["queued", "processing", "completed"]

def test_poll_non_existent_task(client):
    fake_id = str(uuid.uuid4())
    response = client.get(f"/api/tasks/{fake_id}")
    assert response.status_code == 404
    assert "Task not found" in response.json()["detail"]

def test_create_background_task_validation_empty_text(client):
    response = client.post("/api/tasks/detect", json={
        "text": "    ",
        "model": "v2",
        "threshold": 0.5,
    })
    assert response.status_code == 400
    assert "cannot be empty" in response.json()["detail"]

def test_background_worker_execution_success():
    task_id = str(uuid.uuid4())
    task_store[task_id] = {
        "task_id": task_id,
        "status": "queued",
        "created_at": "2026-09-06T12:00:00Z",
        "timestamp": 1700000000,
        "result": None,
        "error": None,
    }

    mock_result = {
        "results": [{"model": "RoBERTa v2", "label": "AI-Generated", "prob_ai": 0.95}],
        "mode": "single",
        "linguistics": {},
        "sha256_hash": "abc123hash",
    }

    with patch("main.execute_detection_pipeline", return_value=mock_result):
        process_detection_task(
            task_id=task_id,
            text="Sample text for testing background task worker.",
            models=["v2"],
            model="v2",
            threshold=0.5,
            user_id=None,
        )

    assert task_store[task_id]["status"] == "completed"
    assert task_store[task_id]["result"] == mock_result
    assert task_store[task_id]["completed_at"] is not None

def test_background_worker_handles_exception():
    task_id = str(uuid.uuid4())
    task_store[task_id] = {
        "task_id": task_id,
        "status": "queued",
        "created_at": "2026-09-06T12:00:00Z",
        "timestamp": 1700000000,
        "result": None,
        "error": None,
    }

    with patch("main.execute_detection_pipeline", side_effect=RuntimeError("Model CUDA OOM")):
        process_detection_task(
            task_id=task_id,
            text="Sample text causing error.",
            models=["v2"],
            model="v2",
            threshold=0.5,
            user_id=None,
        )

    assert task_store[task_id]["status"] == "failed"
    assert "CUDA OOM" in task_store[task_id]["error"]


def test_distributed_task_store_with_mock_redis():
    from main import DistributedTaskStore
    import json

    storage = {}
    mock_redis = MagicMock()
    mock_redis.get.side_effect = lambda k: storage.get(k)
    def fake_setex(k, ttl, v):
        storage[k] = v
    mock_redis.setex.side_effect = fake_setex
    mock_redis.delete.side_effect = lambda k: storage.pop(k, None)
    mock_redis.exists.side_effect = lambda k: k in storage

    store = DistributedTaskStore(redis_client=mock_redis)
    test_id = "test-task-123"
    payload = {"status": "queued", "progress": 10}
    store[test_id] = payload

    assert mock_redis.setex.called
    assert f"task:{test_id}" in storage

    retrieved = store[test_id]
    assert retrieved["status"] == "queued"
    assert retrieved["progress"] == 10

    # Mutate retrieved TaskDict to verify sync
    retrieved["status"] = "processing"
    assert json.loads(storage[f"task:{test_id}"])["status"] == "processing"

    # Test update
    store.update(test_id, {"progress": 100, "status": "completed"})
    assert json.loads(storage[f"task:{test_id}"])["progress"] == 100

    # Test pop
    store.pop(test_id)
    assert f"task:{test_id}" not in storage

