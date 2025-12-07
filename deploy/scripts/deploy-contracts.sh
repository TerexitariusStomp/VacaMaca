#!/usr/bin/env bash
set -euo pipefail
#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "usage: $0 <chain-config.json> <wallet-account>"
  exit 1
fi

CONFIG=$1
ACCOUNT=$2

RPC=$(jq -r '.rpcEndpoint' "$CONFIG")
VAULT=$(jq -r '.vaultContract' "$CONFIG")
REG=$(jq -r '.registryContract' "$CONFIG")

echo "Building contracts..."
pushd contracts/clm.vault >/dev/null
eosio-cpp -abigen clm.vault.cpp -o clm.vault.wasm -contract clm.vault
popd >/dev/null
pushd contracts/clm.registry >/dev/null
eosio-cpp -abigen clm.registry.cpp -o clm.registry.wasm -contract clm.registry
popd >/dev/null

echo "Deploying vault to $VAULT on $RPC"
cleos -u "$RPC" set contract "$VAULT" ./contracts/clm.vault -p "$VAULT@active"
echo "Deploying registry to $REG on $RPC"
cleos -u "$RPC" set contract "$REG" ./contracts/clm.registry -p "$REG@active"

echo "Setting eosio.code permission for $VAULT"
cleos -u "$RPC" set account permission "$VAULT" active --add-code -p "$VAULT@active"
