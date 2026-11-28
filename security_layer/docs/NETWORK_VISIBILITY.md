# Falco and Suricata on Windows Docker Desktop

Docker Desktop runs Linux containers inside a WSL2-managed Linux environment. A security sensor
inside a container does not automatically receive visibility into the Windows host kernel,
every container syscall, or physical network adapter traffic.

## Falco
- Use the supplied rules on a supported Linux host with the Falco driver/eBPF prerequisites.
- Validate that Falco reports container process events before treating it as operational.
- On Docker Desktop, a container may not be able to load/attach the required driver to the host
  kernel. If it cannot, run Falco in a dedicated Linux VM or Linux host.

## Suricata
- The supplied rules are starter examples, not a complete IDS configuration.
- Configure Suricata against an interface it can actually capture.
- Verify visibility with a known test packet and Suricata's eve.json/fast.log.
- Docker Desktop's virtual networking can hide or transform traffic; use a Linux VM bridged
  to an isolated lab network for realistic network IDS exercises.

Keep all tests inside systems and networks you own or are authorized to assess.
