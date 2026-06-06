import express from "express";
import db, { parseUserRow } from "../db.js";
import simpleAuth from "../middleware/auth.js";

const router = express.Router();

router.get("/", simpleAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM users").all();
  const users = rows.map(parseUserRow);
  res.json({ code: 0, data: users });
});

router.get("/:id", simpleAuth, (req, res) => {
  const { id } = req.params;
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!row) {
    return res.json({ code: 1, msg: "用户不存在" });
  }
  res.json({ code: 0, data: parseUserRow(row) });
});

export default router;
