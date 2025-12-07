CONTRACT=clm.vault
CPP=clm.vault.cpp

build:
	eosio-cpp -I../libs -abigen $(CPP) -o $(CONTRACT).wasm -contract $(CONTRACT)

clean:
	rm -f $(CONTRACT).wasm $(CONTRACT).abi
