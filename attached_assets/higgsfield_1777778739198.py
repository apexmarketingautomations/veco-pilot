"""
Higgsfield MCP Client — connects to mcp.higgsfield.ai/mcp
and exposes image/video generation as simple Python calls.

Requires: pip install mcp httpx
Auth: Set HIGGSFIELD_TOKEN env var (grab from browser session)
"""

import asyncio
import json
import os
import time
import httpx
from typing import Optional


class HiggsFieldClient:
    """Sync wrapper around the Higgsfield MCP server."""

    def __init__(self):
        self.mcp_url = os.environ.get(
            "HIGGSFIELD_MCP_URL", "https://mcp.higgsfield.ai/mcp"
        )
        self.token = os.environ.get("HIGGSFIELD_TOKEN", "")
        self._session_url: Optional[str] = None
        self._message_id = 0

    # ── Low-level MCP transport ──────────────────────────────────────────────

    def _headers(self) -> dict:
        h = {"Content-Type": "application/json"}
        if self.token:
            h["Authorization"] = f"Bearer {self.token}"
        return h

    def _next_id(self) -> int:
        self._message_id += 1
        return self._message_id

    def _call_tool_sync(self, tool_name: str, arguments: dict = None) -> dict:
        """
        Call a tool on the Higgsfield MCP server using HTTP.
        Falls back to direct JSON-RPC POST if SSE handshake isn't needed.
        """
        arguments = arguments or {}
        payload = {
            "jsonrpc": "2.0",
            "id": self._next_id(),
            "method": "tools/call",
            "params": {
                "name": tool_name,
                "arguments": arguments,
            },
        }

        try:
            with httpx.Client(timeout=120.0) as client:
                resp = client.post(
                    self.mcp_url,
                    json=payload,
                    headers=self._headers(),
                )
                resp.raise_for_status()
                data = resp.json()

                if "error" in data:
                    return {"success": False, "error": data["error"]}
                if "result" in data:
                    return {"success": True, "data": data["result"]}
                return {"success": True, "data": data}

        except httpx.HTTPStatusError as e:
            return {"success": False, "error": f"HTTP {e.response.status_code}: {e.response.text[:200]}"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def _call_tool_async(self, tool_name: str, arguments: dict = None) -> dict:
        """Async version using the mcp SDK if available."""
        try:
            from mcp.client.session import ClientSession
            from mcp.client.sse import sse_client
        except ImportError:
            return self._call_tool_sync(tool_name, arguments)

        async def _run():
            headers = {}
            if self.token:
                headers["Authorization"] = f"Bearer {self.token}"

            async with sse_client(self.mcp_url, headers=headers) as (read, write):
                async with ClientSession(read, write) as session:
                    await session.initialize()
                    result = await session.call_tool(tool_name, arguments or {})
                    # Extract text content from MCP result
                    content_parts = []
                    for block in result.content:
                        if hasattr(block, "text"):
                            content_parts.append(block.text)
                    return {"success": True, "data": "\n".join(content_parts)}

        try:
            return asyncio.run(_run())
        except Exception as e:
            # Fall back to sync HTTP
            return self._call_tool_sync(tool_name, arguments)

    def call_tool(self, tool_name: str, arguments: dict = None) -> dict:
        """Call a Higgsfield MCP tool. Tries async MCP SDK first, falls back to HTTP."""
        return self._call_tool_async(tool_name, arguments)

    # ── High-level API ───────────────────────────────────────────────────────

    def check_balance(self) -> dict:
        """Get credits and subscription info."""
        return self.call_tool("balance")

    def generate_image(
        self,
        prompt: str,
        model: str = "nano_banana_2",
        aspect_ratio: str = "9:16",
        count: int = 4,
        medias: list = None,
    ) -> dict:
        """Generate images on Higgsfield."""
        params = {
            "model": model,
            "prompt": prompt,
            "aspect_ratio": aspect_ratio,
            "count": count,
        }
        if medias:
            params["medias"] = medias
        return self.call_tool("generate_image", {"params": params})

    def generate_video(
        self,
        prompt: str,
        model: str = "seedance_2_0",
        aspect_ratio: str = "9:16",
        duration: int = 5,
        count: int = 1,
        medias: list = None,
    ) -> dict:
        """Generate video on Higgsfield via Seedance 2.0 or other models."""
        params = {
            "model": model,
            "prompt": prompt,
            "aspect_ratio": aspect_ratio,
            "duration": duration,
            "count": count,
        }
        if medias:
            params["medias"] = medias
        return self.call_tool("generate_video", {"params": params})

    def show_generations(self, media_type: str = None, size: int = 24) -> dict:
        """Browse generation history."""
        args = {"size": size}
        if media_type:
            args["type"] = media_type
        return self.call_tool("show_generations", args)

    def show_medias(self) -> dict:
        """List uploaded media assets."""
        return self.call_tool("show_medias")

    def upload_media(self, file_path: str) -> dict:
        """Upload a file to Higgsfield media library."""
        return self.call_tool("media_upload", {"file_path": file_path})

    def explore_models(self, action: str = "list") -> dict:
        """List or get info about available models."""
        return self.call_tool("models_explore", {"action": action})

    def download_generation(self, url: str, output_path: str) -> bool:
        """Download a generated image/video to local disk."""
        try:
            with httpx.Client(timeout=60.0, follow_redirects=True) as client:
                resp = client.get(url)
                resp.raise_for_status()
                os.makedirs(os.path.dirname(output_path), exist_ok=True)
                with open(output_path, "wb") as f:
                    f.write(resp.content)
                return True
        except Exception:
            return False
