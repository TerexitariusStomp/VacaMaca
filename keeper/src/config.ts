export interface ChainConfig {
  chainId: string;
  rpcEndpoint: string;
  vaultContracts: string[];
  alcorApiBase: string;
}

export const CHAINS: Record<string, ChainConfig> = {
  eos: {
    chainId: "aca376f206b8fc25a6ed44dbdc66547c36c6c33e3a119ffbeaef943642f0e906",
    rpcEndpoint: "https://eos.greymass.com",
    vaultContracts: ["clmvault1111"],
    alcorApiBase: "https://eos.alcor.exchange/api/v2"
  },
  wax: {
    chainId: "1064487b3cd1a897ce03ae5b6a865651747e2e152090f99c1d19d44e01aea5a4",
    rpcEndpoint: "https://wax.greymass.com",
    vaultContracts: ["clmvault.wax"],
    alcorApiBase: "https://wax.alcor.exchange/api/v2"
  },
  telos: {
    chainId: "4667b205c6838ef70ff7988f6e8257e8be0e1284a2f59699054a018f743b1d11",
    rpcEndpoint: "https://telos.greymass.com",
    vaultContracts: ["clmvaulttlos"],
    alcorApiBase: "https://telos.alcor.exchange/api/v2"
  }
};
