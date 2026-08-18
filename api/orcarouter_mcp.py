import os
import sys
import json
from typing import Optional

def main():
    """Simple stdio-based MCP-compatible JSON-RPC server for DeepSeek V4 Pro on OrcaRouter."""
    from orcarouter_deepseek import generate_deepseek_text

    for line in sys.stdin:
        if not line.strip():
            continue
        try:
            req = json.loads(line)
            method = req.get("method", "")
            req_id = req.get("id")

            if method == "tools/list":
                res = {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "tools": [
                            {
                                "name": "deepseek_v4_pro",
                                "description": "Generate text or code using DeepSeek V4 Pro via OrcaRouter AI.",
                                "inputSchema": {
                                    "type": "object",
                                    "properties": {
                                        "prompt": {"type": "string", "description": "The user prompt or query."},
                                        "system_prompt": {"type": "string", "description": "Optional system prompt instruction."},
                                        "api_key": {"type": "string", "description": "Optional OrcaRouter API Key if not set in environment."}
                                    },
                                    "required": ["prompt"]
                                }
                            }
                        ]
                    }
                }
                sys.stdout.write(json.dumps(res) + "\n")
                sys.stdout.flush()
            elif method == "tools/call":
                params = req.get("params", {})
                tool_name = params.get("name")
                args = params.get("arguments", {})
                if tool_name == "deepseek_v4_pro":
                    prompt = args.get("prompt", "")
                    sys_p = args.get("system_prompt")
                    key = args.get("api_key")
                    content = generate_deepseek_text(prompt, key, sys_p)
                    res = {
                        "jsonrpc": "2.0",
                        "id": req_id,
                        "result": {
                            "content": [{"type": "text", "text": content}]
                        }
                    }
                    sys.stdout.write(json.dumps(res) + "\n")
                    sys.stdout.flush()
            else:
                sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": req_id, "result": {}}) + "\n")
                sys.stdout.flush()
        except Exception as e:
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": req.get("id"), "error": {"code": -32000, "message": str(e)}}) + "\n")
            sys.stdout.flush()

if __name__ == "__main__":
    main()
