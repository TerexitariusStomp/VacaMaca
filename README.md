# Alcor CLM

Automated concentrated liquidity manager for Alcor Exchange across Antelope chains (EOS, WAX, Telos, Proton). This monorepo mirrors the PRD architecture: C++ vault contracts, AssemblyScript strategies compiled to WASM, a TypeScript keeper service, SDK, web dApp, analytics API, and deploy configs.

## Packages
- `contracts/` – Antelope vault and registry contracts.
- `strategies/` – AssemblyScript strategy modules compiled to WASM.
- `keeper/` – Off-chain keeper loop (WharfKit) for rebalancing/compounding.
- `sdk/` – Client SDK for dApps and CLI usage.
- `web/` – React front-end with wallet integration.
- `api/` – Analytics/indexer API (Hyperion/DB backed).
- `deploy/` – Chain configs and helper scripts.

## Quick start (scaffold)
This repo is a scaffold matching the provided PRD. Code is stubbed to compile/fill in later. To build/run each package:
1. Install pnpm (`npm i -g pnpm`) or npm/yarn.
2. From repo root: `pnpm install` (uses workspaces).
3. Work inside each package (see README sections in subfolders when implemented).

## Deployment note
Actual production deployment requires:
- Funded chain accounts for `clm.vault` and `clm.registry` per chain.
- Keeper private key configured in env (`KEEPER_PRIVATE_KEY`) and resource management settings.
- Alcor pool IDs and token contracts set in `deploy/*/*.config.json`.
- Database and Hyperion endpoints for analytics API.

Until those credentials are provided, this scaffold cannot auto-deploy. Fill in secrets, compile contracts, and run deploy scripts under `deploy/scripts/`.
