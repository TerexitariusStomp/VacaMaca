#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 4 ]; then
  echo "usage: $0 <chain-config.json> <registry-account> <vault-account> <keeper-account>"
  exit 1
fi

CONFIG=$1
REG=$2
VAULT=$3
KEEPER=$4
RPC=$(jq -r '.rpcEndpoint' "$CONFIG")

# Register vault in registry (id auto-increment)
cleos -u "$RPC" push action "$REG" regvault "[\"${REG}\",\"${VAULT}\",\"dynamic\"]" -p "$REG@active"

# Enable keeper on vault
cleos -u "$RPC" push action "$VAULT" setkeeper "[\"${REG}\",\"${KEEPER}\",true]" -p "$REG@active"
