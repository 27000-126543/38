import express from "express";
import db, { parseUserRow } from "../db.js";
import simpleAuth from "../middleware/auth.js";

const router = express.Router();

router.post("/login", (req, res) => {
  const { role, username, password } = req.body || {};

  if (!role) {
    return res.json({ code: 1, msg: "请选择角色" });
  }

  const row = db
    .prepare("SELECT * FROM users WHERE role = ? LIMIT 1")
    .get(role);

  if (!row) {
    return res.json({ code: 1, msg: "用户不存在" });
  }

  const user = parseUserRow(row);
  const token = user.id;

  res.json({ code: 0, data: { user, token } });
});

router.get("/me", simpleAuth, (req, res) => {
  res.json({ code: 0, data: req.user });
});

export default router;
