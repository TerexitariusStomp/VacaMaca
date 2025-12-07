import { Router } from "express";

export const router = Router();
router.get("/", (_req, res) => {
  res.json({ apr: 0, tvl: 0 });
});
