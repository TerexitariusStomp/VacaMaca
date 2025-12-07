#!/usr/bin/env bash
set -euo pipefail
#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 3 ]; then
  echo "usage: $0 <chain-config.json> <vault-account> <admin>"
  exit 1
fi

CONFIG=$1
VAULT=$2
ADMIN=$3

RPC=$(jq -r '.rpcEndpoint' "$CONFIG")
POOL=$(jq -r '.poolId // 0' "$CONFIG")
TOKA=$(jq -r '.tokenA.contract' "$CONFIG")
SYMA=$(jq -r '.tokenA.symbol' "$CONFIG")
TOKB=$(jq -r '.tokenB.contract' "$CONFIG")
SYMB=$(jq -r '.tokenB.symbol' "$CONFIG")
STRAT=$(jq -r '.strategy // "{\"type\":\"static\"}"' "$CONFIG")

cleos -u "$RPC" push action "$VAULT" init "[${POOL},\"${TOKA}\",\"${SYMA}\",\"${TOKB}\",\"${SYMB}\",\"${STRAT}\",50,500,\"${ADMIN}\"]" -p "$VAULT@active"
