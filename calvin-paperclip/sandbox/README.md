# Calvin Local Runner · experimental

This update adds an optional community sandbox provider to Paperclip 2026.1214.0. Keep it off production until a complete run has passed on Umbrel. Paperclip labels discovered bundled providers as first-party. This one is community code.

## How it works

Umbrel copies and renders the top-level templates during installation and updates. Read-only mounts put the plugin in the server catalog. The server worker sends commands over a private Unix socket to a broker in a separate container. The broker starts each command as UID 1001 with no effective capabilities. Only the broker needs SETUID, SETGID and CHOWN. The agent has no Docker socket or Paperclip data mount. A second worker request is rejected while a lease is active.

The broker exits at release, timeout or lease expiry. Docker restarts it with fresh temporary filesystems. Release checks for a new broker generation. During reset, requests may fail and need retrying. The maximum lease is one hour. Command timeouts reset the whole lease and can appear as connection errors. Input and output limits are 48 MiB and 32 MiB respectively. Keep workspaces small. Save outputs through Paperclip before release.

The relay creates a private CA and a short-lived internal trust relationship on startup. It forwards only the runner WebSocket route to the server. No ports are published for these services. Restart the relay before its 364-day certificate expires while no runs are active. Restarting it changes the CA. The server's runner URL and CA apply instance-wide and can break other remote environments.

The two services stay running. There is no CPU or RAM reservation. Temporary filesystem limits are ceilings, allocated on use. A job can consume substantial CPU and memory. The jobs bridge permits outbound traffic including reachable LAN hosts. Use trusted jobs only. Sandbox processes can read credentials and files staged for that job. This is unsuitable for untrusted repositories or multi-tenant use.

## Test the update

1. Back up any important data. Update Paperclip (Calvin) to package 2026.1214.0-2 through Umbrel. This keeps the same app ID, port and data directory. The bundled Paperclip version stays at 2026.1214.0.
2. In Settings → System plugins install Calvin Local Runner. Enable experimental Environments. Add a sandbox environment with this provider and run the probe.
3. Assign only a test Codex agent to it. Set maximum concurrent runs to 1. Leave the global default unchanged. Use a low-risk test account. Run Test your agent, then run a standard task that creates a small file and reports its contents. Check workspace sync, release and a second run. Planning commands may still need Bubblewrap.
4. Test restart and update persistence before using the package on a live system. To roll back, reassign agents to Local, remove the test environment and plugin, and restore the original package and settings. Do not delete the data directory.

## Checks

Run `sh sandbox/check.sh` from the app directory on a Docker host with Compose 2.24.4+ and enough space for the full pinned image. This spins up an isolated test project, exercises SDK RPC and the broker, and removes its test containers and volumes. It leaves generated test files in a temporary directory. It does not test the UI, TLS relay, or live authentication.

Development checks used Node 24 on Debian 13, Codex 0.170.0, and the SDK and manifest validator extracted from the pinned AMD64 Paperclip image. The full image exceeded the test host disk budget. The TLS upgrade was tested separately with a stub backend. Full image startup, Umbrel installation, live account routing, paid model turns, file sync, and restart on Umbrel remain unverified.
