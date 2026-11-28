# Optional Wazuh SIEM stage

Wazuh adds centralized agent-based log collection, rule-based analysis, indexing, and a dashboard.
Its official Docker single-node stack consists of manager, indexer, and dashboard. The official
documentation lists 8 GB RAM and 50 GB disk as the single-node baseline. Your Windows laptop has
8 GB total RAM, so this is not the first component to start.

Recommended approach:
1. Finish and validate the lightweight collector/Prometheus/Grafana stack.
2. If you have another Linux VM/host with at least 8 GB RAM available, deploy Wazuh there.
3. Follow the official versioned Docker deployment instructions:
   https://documentation.wazuh.com/current/deployment-options/docker/wazuh-container.html
4. Use the official repository's `single-node` deployment and certificate-generation process.
5. Install Wazuh agents on the Windows host and Linux servers you intend to monitor.
6. Forward the eGaming application logs to the agent using a dedicated log file or supported
   log collection method. Do not assume a containerized agent can inspect the Windows host.

Wazuh documentation: https://documentation.wazuh.com/current/
Docker deployment repository: https://github.com/wazuh/wazuh-docker

Do not copy old compose snippets from random tutorials: the official repository and versioned
documentation may change between releases.
