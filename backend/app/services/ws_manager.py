import json
from datetime import datetime, timezone
from typing import Any
from fastapi import WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self._connections:
            self._connections.remove(websocket)

    async def broadcast(
        self,
        event_type: str,
        title: str,
        message: str,
        severity: str = "info",
        payload: dict[str, Any] | None = None,
        is_mock: bool = False,
    ) -> None:
        data = json.dumps(
            {
                "type": event_type,
                "title": title,
                "message": message,
                "severity": severity,
                "payload": payload or {},
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "is_mock": is_mock,
            }
        )
        dead: list[WebSocket] = []
        for ws in list(self._connections):
            try:
                await ws.send_text(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


ws_manager = ConnectionManager()
