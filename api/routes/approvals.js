import express from "express";
import { nanoid } from "nanoid";
import db, { jsonParse, jsonStringify } from "../db.js";
import { simpleAuth, success, fail } from "../middleware/auth.js";

const router = express.Router();

function parseApprovalRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    targetId: row.target_id,
    projectId: row.project_id,
    projectName: row.project_name,
    applicant: row.applicant,
    submittedAt: row.submitted_at,
    deadline: row.deadline,
    status: row.status,
    approverId: row.approver_id,
    escalationLevel: row.escalation_level,
  };
}

router.get("/approvals", simpleAuth, (req, res) => {
  const { approverId, status } = req.query;

  let sql = "SELECT * FROM approval_tasks WHERE 1=1";
  const params = [];

  if (approverId) {
    sql += " AND approver_id = ?";
    params.push(String(approverId));
  }
  if (status) {
    sql += " AND status = ?";
    params.push(String(status));
  }

  sql += " ORDER BY submitted_at DESC";

  const rows = db.prepare(sql).all(...params);
  success(res, rows.map(parseApprovalRow));
});

router.get("/approvals/stats", simpleAuth, (req, res) => {
  const { approverId } = req.query;

  let sql = "SELECT status, COUNT(*) as count FROM approval_tasks WHERE 1=1";
  const params = [];

  if (approverId) {
    sql += " AND approver_id = ?";
    params.push(String(approverId));
  }

  sql += " GROUP BY status";

  const rows = db.prepare(sql).all(...params);

  const stats = {
    pending: 0,
    escalated: 0,
    approved: 0,
    rejected: 0,
  };

  rows.forEach((r) => {
    if (r.status in stats) {
      stats[r.status] = r.count;
    }
  });

  success(res, stats);
});

router.put("/approvals/:id", simpleAuth, (req, res) => {
  const { id } = req.params;
  const { approved, rejectReason } = req.body || {};

  if (approved == null) {
    return fail(res, "缺少 approved 参数", 400);
  }

  const approval = db.prepare("SELECT * FROM approval_tasks WHERE id = ?").get(id);
  if (!approval) {
    return fail(res, "审批任务不存在", 404);
  }
  if (approval.status !== "pending" && approval.status !== "escalated") {
    return fail(res, "该审批已处理，无法重复审批");
  }

  const now = new Date().toISOString();
  const newStatus = approved ? "approved" : "rejected";
  const approverId = req.user.id;

  const project = approval.project_id
    ? db.prepare("SELECT * FROM projects WHERE id = ?").get(approval.project_id)
    : null;
  const participants = project ? jsonParse(project.participants_json, {}) : {};

  try {
    const tx = db.transaction(() => {
      db.prepare("UPDATE approval_tasks SET status = ? WHERE id = ?").run(newStatus, id);

      if (approval.type === "material") {
        const change = db
          .prepare("SELECT * FROM material_changes WHERE id = ?")
          .get(approval.target_id);
        if (change) {
          db.prepare(
            `UPDATE material_changes
             SET status = ?, approved_by = ?, reviewed_at = ?, reject_reason = ?
             WHERE id = ?`
          ).run(newStatus, approverId, now, approved ? null : rejectReason || null, approval.target_id);

          const constructionId =
            participants.constructionTeamId || project?.construction_team_id || "u-003";
          const msgId = "m-" + nanoid(8);
          if (approved) {
            db.prepare(
              `INSERT INTO messages (
                id, to_user_id, type, title, content, related_json,
                read, created_at, urgent, escalation_level
              ) VALUES (?, ?, 'material', ?, ?, ?, 0, ?, 0, 0)`
            ).run(
              msgId,
              constructionId,
              "材料变更已批准",
              `您提交的材料变更申请已批准。`,
              jsonStringify({
                type: "material",
                id: approval.target_id,
                projectId: approval.project_id,
              }),
              now
            );
          } else {
            db.prepare(
              `INSERT INTO messages (
                id, to_user_id, type, title, content, related_json,
                read, created_at, urgent, escalation_level
              ) VALUES (?, ?, 'material', ?, ?, ?, 0, ?, 1, 0)`
            ).run(
              msgId,
              constructionId,
              "材料变更被驳回",
              `您提交的材料变更申请被驳回。原因：${rejectReason || "未提供"}`,
              jsonStringify({
                type: "material",
                id: approval.target_id,
                projectId: approval.project_id,
              }),
              now
            );
          }
        }
      } else if (approval.type === "payment") {
        const payment = db
          .prepare("SELECT * FROM payment_nodes WHERE id = ?")
          .get(approval.target_id);
        if (payment && payment.status === "pending") {
          if (approved) {
            db.prepare(
              `UPDATE payment_nodes SET status = 'confirmed', confirmed_at = ? WHERE id = ?`
            ).run(now, approval.target_id);

            const financeId = participants.financeId || project?.finance_id || "u-005";
            const msgId = "m-" + nanoid(8);
            db.prepare(
              `INSERT INTO messages (
                id, to_user_id, type, title, content, related_json,
                read, created_at, urgent, escalation_level
              ) VALUES (?, ?, 'payment', ?, ?, ?, 0, ?, 0, 0)`
            ).run(
              msgId,
              financeId,
              `付款已确认：${payment.process_name}`,
              `文保单位已确认工序「${payment.process_name}」付款 ¥${payment.amount.toLocaleString()}，请财务安排支付。`,
              jsonStringify({
                type: "payment",
                id: approval.target_id,
                projectId: approval.project_id,
              }),
              now
            );
          } else {
            const constructionId =
              participants.constructionTeamId || project?.construction_team_id || "u-003";
            const msgId = "m-" + nanoid(8);
            db.prepare(
              `INSERT INTO messages (
                id, to_user_id, type, title, content, related_json,
                read, created_at, urgent, escalation_level
              ) VALUES (?, ?, 'payment', ?, ?, ?, 0, ?, 1, 0)`
            ).run(
              msgId,
              constructionId,
              "付款确认被驳回",
              `您的付款确认申请被驳回。原因：${rejectReason || "未提供"}`,
              jsonStringify({
                type: "payment",
                id: approval.target_id,
                projectId: approval.project_id,
              }),
              now
            );
          }
        }
      } else if (approval.type === "design") {
        const plan = db
          .prepare("SELECT * FROM design_plans WHERE id = ?")
          .get(approval.target_id);
        if (plan) {
          db.prepare(
            `UPDATE design_plans SET approved = ?, approved_by = ?, approved_at = ? WHERE id = ?`
          ).run(approved ? 1 : 0, approverId, now, approval.target_id);
        }
      }
    });
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  const saved = db.prepare("SELECT * FROM approval_tasks WHERE id = ?").get(id);
  success(res, parseApprovalRow(saved), approved ? "已批准" : "已驳回");
});

export default router;
