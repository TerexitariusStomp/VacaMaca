CONTRACT=clm.registry
CPP=clm.registry.cpp

build:
	eosio-cpp -abigen $(CPP) -o $(CONTRACT).wasm -contract $(CONTRACT)

clean:
	rm -f $(CONTRACT).wasm $(CONTRACT).abi
