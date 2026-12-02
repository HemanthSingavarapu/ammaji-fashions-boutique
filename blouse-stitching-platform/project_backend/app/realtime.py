import asyncio
import json
import threading
from typing import Dict, Set, Tuple

_lock = threading.Lock()
_version = 1
_topic_versions: Dict[str, int] = {
    "designs": 1,
    "categories": 1,
    "carousel": 1,
    "orders": 1,
    "users": 1,
}
_subscribers: Set[Tuple[asyncio.Queue, asyncio.AbstractEventLoop]] = set()


def get_sync_state() -> dict:
    with _lock:
        return {
            "version": _version,
            "topics": dict(_topic_versions),
        }


def notify_storefront(topic: str) -> int:
    """Broadcasts a real-time invalidation event to all connected SSE storefront clients."""
    global _version
    with _lock:
        _version += 1
        _topic_versions[topic] = _version
        payload = json.dumps({
            "topic": topic,
            "version": _version,
            "topics": dict(_topic_versions),
        })
        subscribers = list(_subscribers)

    for queue, loop in subscribers:
        try:
            loop.call_soon_threadsafe(queue.put_nowait, payload)
        except Exception:
            pass

    return _version


async def storefront_event_stream():
    """Async generator yielding Server-Sent Events whenever admin mutates storefront data."""
    loop = asyncio.get_running_loop()
    queue: asyncio.Queue = asyncio.Queue(maxsize=100)
    entry = (queue, loop)
    with _lock:
        _subscribers.add(entry)
        initial_payload = json.dumps({
            "topic": "connected",
            "version": _version,
            "topics": dict(_topic_versions),
        })

    try:
        yield f"event: storefront_update\ndata: {initial_payload}\n\n"
        while True:
            try:
                data = await asyncio.wait_for(queue.get(), timeout=20.0)
                yield f"event: storefront_update\ndata: {data}\n\n"
            except asyncio.TimeoutError:
                yield ": keepalive\n\n"
    except asyncio.CancelledError:
        pass
    finally:
        with _lock:
            _subscribers.discard(entry)
