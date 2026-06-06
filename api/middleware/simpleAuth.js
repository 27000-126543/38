import db from '../db.js';

export function simpleAuth(req, res, next) {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ code: 401, data: null, msg: '未登录' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(401).json({ code: 401, data: null, msg: '用户不存在' });
  }
  req.user = {
    id: user.id,
    name: user.name,
    role: user.role,
    phone: user.phone,
    orgName: user.org_name,
  };
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ code: 401, data: null, msg: '未登录' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ code: 403, data: null, msg: '权限不足' });
    }
    next();
  };
}

export function success(res, data, msg = 'ok') {
  res.json({ code: 0, data, msg });
}

export function fail(res, msg, code = 500, data = null) {
  res.status(code >= 400 && code < 600 ? code : 500).json({ code, data, msg });
}
