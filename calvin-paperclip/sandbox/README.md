# Umbrel Sandbox Provider · experimental

This update adds an optional community sandbox provider to Paperclip 2026.1214.0. Keep it off production until a complete run has passed on Umbrel. Paperclip labels discovered bundled providers as first-party. This one is community code.

## How it works

Umbrel copies and renders the top-level templates during installation and updates. Read-only mounts put the plugin in the server catalog. The server worker sends commands over a private Unix socket to a broker in a separate container. The broker starts each command as UID 1001 with no effective capabilities. Only the broker needs SETUID, SETGID and CHOWN. The agent has no Docker socket or Paperclip data mount. Sixteen containers wait with lightweight processes. Each enabled slot starts its broker on demand. No CPU or memory is reserved.

## Capacity

Change settings only between runs. Saving settings can restart containers and discard work.

| Umbrel setting | Default | Effect |
| --- | --- | --- |
| UMBREL_SANDBOX_MAX_RUNNERS | 2 | Shared concurrency ceiling across agents using this provider |
| UMBREL_SANDBOX_MEMORY_MIB | 2048 | Monitored working-set budget for each runner |
| UMBREL_SANDBOX_QUEUE_TIMEOUT | 4h | Maximum queue wait (15m, 30m, 1h, 2h, 4h, 8h or 12h) |
| UMBREL_SANDBOX_POOL_GIB | 4 | Shared admission budget for runner jobs |

The number of enabled slots is the smaller of the concurrency ceiling and the shared budget divided by the per-runner budget, rounded down. For example, 8 runners with a 12 GiB pool and 2048 MiB each allow six active jobs. Idle capacity is never promised to another slot.

This is admission control. Actual memory can exceed the budget. Docker has a fixed 4 GiB ceiling per runner on hosts with memory control enabled. The broker samples every 250 ms and resets an over-budget job, which can surface as a connection error. It uses cgroup v2 memory minus inactive file cache when the private 4 GiB cgroup is visible. Otherwise it estimates process RSS plus temporary storage and may double-count shared pages. Leave headroom for spikes, idle containers, the server, relay and other apps.

Each plugin worker queues up to 128 outstanding acquisitions in arrival order. Normal requests use the Umbrel queue timeout. The plugin declares a 12-hour and 30-second acquisition RPC timeout to cover every option. Purpose-specific requests wait up to 20 seconds and probes up to five seconds. The one-hour execution window starts at acquisition. Paperclip can impose shorter deadlines. This SDK does not forward per-run cancellation to the acquisition handler, so canceled requests can remain queued until expiry or shutdown. An earlier requested expiry takes priority. Releases bypass the queue. An app restart drops pending requests. Timed-out jobs need a retry.

The broker exits at release, timeout or lease expiry. Docker restarts it with fresh temporary filesystems. Release checks for a fresh standby FIFO or a new broker generation. During reset, requests may fail and need retrying. The maximum lease is one hour. Command timeouts reset the whole lease and can appear as connection errors. Input and output limits are 48 MiB and 32 MiB respectively. Keep workspaces small. Save outputs through Paperclip before release.

The relay creates a private CA and a short-lived internal trust relationship on startup. It forwards only the runner WebSocket route to the server. No ports are published for these services. Restart the relay before its 364-day certificate expires while no runs are active. Restarting it changes the CA. The server's runner URL and CA apply instance-wide and can break other remote environments.

The two services stay running. There is no CPU or RAM reservation. Temporary filesystem limits are ceilings, allocated on use. A job can consume substantial CPU and memory. The jobs bridge permits outbound traffic including reachable LAN hosts. Use trusted jobs only. Sandbox processes can read credentials and files staged for that job. This is unsuitable for untrusted repositories or multi-tenant use.

## Test the update

1. Back up any important data. Update Paperclip through Umbrel. This keeps the same app ID, port and data directory. The bundled Paperclip version stays at 2026.1214.0.
2. In Settings → System plugins install Umbrel Sandbox Provider. Enable experimental Environments. Select Sandbox under Driver and Umbrel Sandbox Provider under Provider and run the probe.
3. Assign only a test Codex agent to it. Set maximum concurrent runs to 1. After testing, select Umbrel under Settings → Environments → Default for agents that inherit the default. Explicit agent selections still apply. Use a low-risk test account. Run Test your agent, then run a standard task that creates a small file and reports its contents. Check workspace sync, release and a second run. Planning commands may still need Bubblewrap.
4. Test restart and update persistence before using the package on a live system. To roll back, reassign agents to Local, remove the test environment and plugin, and restore the original package and settings. Do not delete the data directory.

## Checks

Run `node --test sandbox/queue-test.mjs` with Node 24 to check timeout options, simulated expiry and worker shutdown.

Run `sh sandbox/check.sh` from the app directory on a Docker host with Compose 2.24.4+ and enough space for the full pinned image. This spins up an isolated test project, exercises SDK RPC and the broker, and removes its test containers and volumes. It leaves generated test files in a temporary directory. It does not test the UI, TLS relay, or live authentication.

Development checks used Node 24 on Debian 13, Codex 0.170.0, and the SDK and manifest validator extracted from the pinned AMD64 Paperclip image. The full image exceeded the test host disk budget. The TLS upgrade was tested separately with a stub backend. Full image startup, Umbrel installation, live account routing, paid model turns, file sync, and restart on Umbrel remain unverified.
