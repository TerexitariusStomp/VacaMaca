import React from "react";
import { CLMClient } from "@alcorclm/sdk";

const client = new CLMClient({ chain: "wax" });

export default function App() {
  const [vaults, setVaults] = React.useState<any[]>([]);
  const [selected, setSelected] = React.useState<any | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    setLoading(true);
    client
      .getVaults()
      .then((res) => {
        setVaults(res);
        setSelected(res[0] || null);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ padding: "24px", fontFamily: "Inter, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Alcor CLM</h1>
          <p>Automated concentrated liquidity manager.</p>
        </div>
        <button style={{ padding: "8px 12px" }} onClick={() => window.alert("Connect wallet via WharfKit in production")}>
          Connect Wallet
        </button>
      </header>

      {loading && <p>Loading vaults...</p>}
      {!loading && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "16px", marginTop: "16px" }}>
          <div>
            <h3>Vaults</h3>
            <ul style={{ listStyle: "none", padding: 0 }}>
              {vaults.map((v) => (
                <li key={v.contract} style={{ padding: "8px", border: "1px solid #eee", marginBottom: "8px", cursor: "pointer" }} onClick={() => setSelected(v)}>
                  <div>{v.contract}</div>
                  <small>Pool #{v.poolId}</small>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Vault Detail</h3>
            {selected ? (
              <div style={{ border: "1px solid #eee", padding: "16px" }}>
                <p>Contract: {selected.contract}</p>
                <p>Pool: {selected.poolId}</p>
                <p>Strategy: {selected.strategyType || "n/a"}</p>
                <p>Status: {selected.paused ? "Paused" : "Active"}</p>
                <p>Totals: A {selected.totals?.totalA || 0}, B {selected.totals?.totalB || 0}</p>
                <div style={{ marginTop: "12px" }}>
                  <button style={{ marginRight: "8px" }} onClick={() => window.alert("Deposit flow to be implemented with wallet")}>
                    Deposit
                  </button>
                  <button onClick={() => window.alert("Withdraw flow to be implemented with wallet")}>Withdraw</button>
                </div>
              </div>
            ) : (
              <p>Select a vault.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
