import express from "express";
import { router as vaults } from "./routes/vaults";
import { router as positions } from "./routes/positions";
import { router as analytics } from "./routes/analytics";

const app = express();
app.use(express.json());

app.use("/vaults", vaults);
app.use("/positions", positions);
app.use("/analytics", analytics);

app.get("/health", (_req, res) => res.json({ ok: true }));

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`API listening on ${port}`));
