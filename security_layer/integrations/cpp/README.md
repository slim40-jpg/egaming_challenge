# C++ Windows agent integration

Include `security_event.hpp` in the Windows agent project and link `winhttp.lib`.
Example:

```cpp
#include "security_event.hpp"

bool ReportUnknownAgent(const std::string& agentId) {
    const std::string attrs = std::string("{\"agent_id\":\"") + agentId + "\"}";
    return SendSecOpsEvent(
        L"127.0.0.1", 8088, L"<COLLECTOR_API_TOKEN>",
        "pc-agent", "agent.unknown", "high",
        "Agent identity was not recognized", attrs
    );
}
```

Important:
- This is a minimal lab example. It assumes identifiers/messages contain no JSON-special
  characters. For production use a JSON library (nlohmann/json), TLS, certificate validation,
  token rotation, and a bounded asynchronous queue so telemetry never blocks the game loop.
- Never embed a permanent shared token in a distributed game-agent binary. A real deployment
  should use per-agent credentials/certificates and server-side enrollment.
- Do not send player data, passwords, JWTs, API keys, or command contents.
- Use `https://` and `WINHTTP_FLAG_SECURE` for remote servers; this localhost example uses HTTP.
