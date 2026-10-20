```mermaid
graph TD
    %% Styling Classes
    classDef internet fill:#4a5568,stroke:#e94560,stroke-width:2px,color:#fff;
    classDef cloud fill:#1a1a2e,stroke:#e94560,stroke-width:2px,color:#fff;
    classDef local fill:#16213e,stroke:#e94560,stroke-width:2px,color:#fff;
    classDef agent fill:#0f0f23,stroke:#2a2a4a,stroke-width:1px,color:#ddd;
    classDef db fill:#2d3748,stroke:#718096,stroke-width:2px,color:#fff;

    %% External Layer
    Internet((🌐 INTERNET)):::internet
    Ngrok[ngrok Tunnel<br/>Port 4040]:::internet
    Internet --- Ngrok

    %% Cloud Layer
    subgraph Cloud_Layer ["☁️ CLOUD SERVER (Flask :5000)"]
        CloudAPI[cloud_server.py<br/>- JWT Auth & MFA<br/>- Reservations & Plans<br/>- Wallets]:::cloud
        CloudDB[(PostgreSQL<br/>cloud_db)]:::db
        CloudAPI <--> CloudDB
    end
    Ngrok <-->|HTTPS| CloudAPI

    %% Local Layer
    subgraph Local_Layer ["🏠 LOCAL SERVER (Flask :8003)"]
        LocalAPI[server.py<br/>- Session Control<br/>- Command Queue]:::local
        LocalDB[(PostgreSQL<br/>gaming_house)]:::db
        Discovery[[UDP Broadcast<br/>Port 9000]]:::local
        LocalAPI <--> LocalDB
    end
    CloudAPI <-->|HTTPS<br/>sync_client.py| LocalAPI

    %% Frontend Layer
    subgraph Frontend_Layer ["💻 FRONTEND (Next.js :3000)"]
        UI[React Dashboard & Player UI]:::agent
    end
    UI <-->|cloudApi: JWT / REST| CloudAPI
    UI <-->|localApi: REST| LocalAPI

    %% Agent Layer
    subgraph Agent_Layer ["🖥️ GAMING PCs (C++ Agent)"]
        Agent1[gaming_agent.exe<br/>PC #1]:::agent
        Agent2[gaming_agent.exe<br/>PC #2]:::agent
    end

    %% Network Connections between Local Server and Agents
    Discovery -.->|UDP :9000 Beacon| Agent1
    Discovery -.->|UDP :9000 Beacon| Agent2
    Agent1 <-->|HTTP :8003<br/>Heartbeat & Poll| LocalAPI
    Agent2 <-->|HTTP :8003<br/>Heartbeat & Poll| LocalAPI

    %% Invisible link to force the layout vertically
    Internet ~~~ Cloud_Layer
```
