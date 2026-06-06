import db, { parseUserRow } from "../db.js";

export function simpleAuth(req, res, next) {
  let userId = req.headers["x-user-id"];

  if (!userId) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      userId = authHeader.slice(7);
    }
  }

  if (!userId) {
    return res.status(401).json({ code: 1, msg: "未登录" });
  }

  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  if (!row) {
    return res.status(401).json({ code: 1, msg: "登录已失效" });
  }

  req.user = parseUserRow(row);
  next();
}

export function requireRoles(roles) {
  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({ code: 1, msg: "未登录" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ code: 1, msg: "权限不足" });
    }
    next();
  };
}

export function requireRole(...roles) {
  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({ code: 1, msg: "未登录" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ code: 1, msg: "权限不足" });
    }
    next();
  };
}

export function success(res, data, msg = "ok") {
  res.json({ code: 0, data, msg });
}

export function fail(res, msg, code = 500, data = null) {
  res.status(code >= 400 && code < 600 ? code : 500).json({ code, data, msg });
}

export default simpleAuth;
