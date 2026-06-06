import express from "express";
import { nanoid } from "nanoid";
import db, { parseProjectRow, parseUserRow } from "../db.js";
import simpleAuth from "../middleware/auth.js";

const router = express.Router();

function getUserNameMap() {
  const rows = db.prepare("SELECT id, name FROM users").all();
  const map = {};
  for (const row of rows) {
    map[row.id] = row.name;
  }
  return map;
}

function enrichProject(project, userNameMap) {
  if (!project) return null;
  const participants = project.participants || {};
  const participantNames = {};
  for (const [key, userId] of Object.entries(participants)) {
    if (userId && userNameMap[userId]) {
      participantNames[key] = userNameMap[userId];
    }
  }
  const budget = project.budget || {};
  const budgetUsed = budget.budgetUsed || 0;
  const estimatedBudget = budget.estimatedBudget || 0;
  const budgetUsageRate = estimatedBudget > 0 ? Math.round((budgetUsed / estimatedBudget) * 100) : 0;

  return {
    ...project,
    participantNames,
    budgetUsageRate,
  };
}

router.get("/", simpleAuth, (req, res) => {
  const { status, level, keyword, sortBy } = req.query;

  let sql = "SELECT * FROM projects WHERE 1=1";
  const params = [];

  if (status) {
    sql += " AND status = ?";
    params.push(status);
  }
  if (level) {
    sql += " AND heritage_level = ?";
    params.push(level);
  }
  if (keyword) {
    sql += " AND (name LIKE ? OR heritage_name LIKE ?)";
    params.push(`%${keyword}%`, `%${keyword}%`);
  }

  if (sortBy === "name") {
    sql += " ORDER BY name ASC";
  } else if (sortBy === "budget") {
    sql += " ORDER BY CAST(json_extract(budget_json, '$.estimatedBudget') AS REAL) DESC";
  } else {
    sql += " ORDER BY created_at DESC";
  }

  const rows = db.prepare(sql).all(...params);
  const userNameMap = getUserNameMap();
  const projects = rows.map((r) => enrichProject(parseProjectRow(r), userNameMap));

  res.json({ code: 0, data: projects });
});

router.get("/stats", simpleAuth, (req, res) => {
  const total = db.prepare("SELECT COUNT(*) as count FROM projects").get().count;
  const constructing = db
    .prepare("SELECT COUNT(*) as count FROM projects WHERE status = ?")
    .get("constructing").count;
  const applying = db
    .prepare("SELECT COUNT(*) as count FROM projects WHERE status = ?")
    .get("applying").count;

  const budgetRows = db
    .prepare("SELECT budget_json FROM projects WHERE budget_json IS NOT NULL")
    .all();
  let totalBudget = 0;
  for (const row of budgetRows) {
    const budget = JSON.parse(row.budget_json);
    totalBudget += budget.estimatedBudget || 0;
  }

  res.json({
    code: 0,
    data: {
      total,
      constructing,
      totalBudget,
      pendingApprovals: applying,
    },
  });
});

router.get("/:id", simpleAuth, (req, res) => {
  const { id } = req.params;
  const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  if (!row) {
    return res.json({ code: 1, msg: "项目不存在" });
  }
  const userNameMap = getUserNameMap();
  const project = enrichProject(parseProjectRow(row), userNameMap);
  res.json({ code: 0, data: project });
});

router.post("/", simpleAuth, (req, res) => {
  const { name, heritageName, heritageLevel, heritageAddress, heritageAge, heritageType, coverImage } =
    req.body || {};

  if (!name || !heritageName || !heritageLevel || !heritageAddress) {
    return res.json({ code: 1, msg: "请填写必填项" });
  }

  const id = `p-${nanoid(6)}`;
  const now = new Date().toISOString();
  const participants = { culturalUnitId: req.user.id };
  const timeline = [
    { phase: "立项申请", status: "active", time: now.split("T")[0] },
    { phase: "方案设计", status: "pending" },
    { phase: "施工阶段", status: "pending" },
    { phase: "竣工验收", status: "pending" },
    { phase: "结算归档", status: "pending" },
  ];
  const budget = { estimatedBudget: 0, estimatedDays: 0, budgetUsed: 0 };

  db.prepare(
    `INSERT INTO projects (
      id, name, heritage_name, heritage_level, heritage_address,
      heritage_age, heritage_type, status, cover_image, created_at,
      budget_json, participants_json, timeline_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)`
  ).run(
    id,
    name,
    heritageName,
    heritageLevel,
    heritageAddress,
    heritageAge || null,
    heritageType || null,
    coverImage || null,
    now,
    JSON.stringify(budget),
    JSON.stringify(participants),
    JSON.stringify(timeline)
  );

  const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  const userNameMap = getUserNameMap();
  const project = enrichProject(parseProjectRow(row), userNameMap);
  res.json({ code: 0, data: project, msg: "创建成功" });
});

router.put("/:id", simpleAuth, (req, res) => {
  const { id } = req.params;
  const existing = db.prepare("SELECT id FROM projects WHERE id = ?").get(id);
  if (!existing) {
    return res.json({ code: 1, msg: "项目不存在" });
  }

  const fields = [];
  const values = [];
  const allowed = {
    name: "name",
    heritageName: "heritage_name",
    heritageLevel: "heritage_level",
    heritageAddress: "heritage_address",
    heritageAge: "heritage_age",
    heritageType: "heritage_type",
    coverImage: "cover_image",
  };

  for (const [key, col] of Object.entries(allowed)) {
    if (req.body?.[key] !== undefined) {
      fields.push(`${col} = ?`);
      values.push(req.body[key]);
    }
  }

  if (fields.length > 0) {
    values.push(id);
    db.prepare(`UPDATE projects SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  }

  const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  const userNameMap = getUserNameMap();
  const project = enrichProject(parseProjectRow(row), userNameMap);
  res.json({ code: 0, data: project, msg: "更新成功" });
});

router.put("/:id/status", simpleAuth, (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};

  if (!status) {
    return res.json({ code: 1, msg: "请提供状态" });
  }

  const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  if (!row) {
    return res.json({ code: 1, msg: "项目不存在" });
  }

  const project = parseProjectRow(row);
  const statusPhaseMap = {
    applying: "立项申请",
    designing: "方案设计",
    constructing: "施工阶段",
    accepting: "竣工验收",
    completed: "结算归档",
  };
  const phaseName = statusPhaseMap[status];
  const ordered = ["立项申请", "方案设计", "施工阶段", "竣工验收", "结算归档"];
  const phaseIdx = phaseName ? ordered.indexOf(phaseName) : -1;

  let newTimeline = project.timeline || [];
  if (phaseIdx >= 0) {
    const today = new Date().toISOString().split("T")[0];
    newTimeline = newTimeline.map((t) => {
      const curIdx = ordered.indexOf(t.phase);
      if (curIdx === phaseIdx) {
        return { ...t, status: "active", time: today };
      }
      if (curIdx < phaseIdx) {
        return { ...t, status: "done" };
      }
      return t;
    });
  }

  db.prepare("UPDATE projects SET status = ?, timeline_json = ? WHERE id = ?").run(
    status,
    JSON.stringify(newTimeline),
    id
  );

  const updated = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  const userNameMap = getUserNameMap();
  res.json({ code: 0, data: enrichProject(parseProjectRow(updated), userNameMap), msg: "状态更新成功" });
});

router.post("/:id/apply", simpleAuth, (req, res) => {
  const { id } = req.params;
  const { apply_reason, survey_report_json } = req.body || {};

  if (!apply_reason) {
    return res.json({ code: 1, msg: "请填写修缮原因" });
  }

  const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  if (!row) {
    return res.json({ code: 1, msg: "项目不存在" });
  }

  const project = parseProjectRow(row);
  const applyData = {
    ...(project.applyData || {}),
    reason: apply_reason,
    submitAt: new Date().toISOString(),
  };
  if (survey_report_json !== undefined) {
    applyData.surveyReport = survey_report_json;
  }

  const statusPhaseMap = { applying: "立项申请" };
  const ordered = ["立项申请", "方案设计", "施工阶段", "竣工验收", "结算归档"];
  const phaseName = statusPhaseMap["applying"];
  const phaseIdx = ordered.indexOf(phaseName);
  const today = new Date().toISOString().split("T")[0];
  const newTimeline = (project.timeline || []).map((t) => {
    const curIdx = ordered.indexOf(t.phase);
    if (curIdx === phaseIdx) {
      return { ...t, status: "active", time: today };
    }
    if (curIdx < phaseIdx) {
      return { ...t, status: "done" };
    }
    return t;
  });

  db.prepare(
    "UPDATE projects SET apply_data_json = ?, status = 'applying', timeline_json = ? WHERE id = ?"
  ).run(JSON.stringify(applyData), JSON.stringify(newTimeline), id);

  const updated = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  const userNameMap = getUserNameMap();
  res.json({ code: 0, data: enrichProject(parseProjectRow(updated), userNameMap), msg: "立项申请已提交" });
});

router.post("/:id/budget", simpleAuth, (req, res) => {
  const { id } = req.params;
  const { estimated_budget, estimated_days, budget_breakdown_json } = req.body || {};

  if (estimated_budget === undefined || estimated_days === undefined) {
    return res.json({ code: 1, msg: "请提供预算和工期" });
  }

  const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  if (!row) {
    return res.json({ code: 1, msg: "项目不存在" });
  }

  const project = parseProjectRow(row);
  const newBudget = {
    ...(project.budget || {}),
    estimatedBudget: Number(estimated_budget) || 0,
    estimatedDays: Number(estimated_days) || 0,
  };
  if (budget_breakdown_json !== undefined) {
    newBudget.breakdown = budget_breakdown_json;
  }

  db.prepare("UPDATE projects SET budget_json = ? WHERE id = ?").run(
    JSON.stringify(newBudget),
    id
  );

  const updated = db.prepare("SELECT * FROM projects WHERE id = ?").get(id);
  const userNameMap = getUserNameMap();
  res.json({ code: 0, data: enrichProject(parseProjectRow(updated), userNameMap), msg: "预算保存成功" });
});

export default router;
