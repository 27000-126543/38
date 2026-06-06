import express from "express";
import { nanoid } from "nanoid";
import db, { jsonParse, jsonStringify } from "../db.js";
import { simpleAuth, success, fail } from "../middleware/auth.js";

const router = express.Router();

function parsePaymentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    processId: row.process_id,
    processName: row.process_name,
    amount: row.amount,
    status: row.status,
    confirmedAt: row.confirmed_at,
    paidAt: row.paid_at,
    voucher: row.voucher_file_id
      ? {
          id: row.voucher_file_id,
          name: "付款凭证",
          url: "#",
          size: 0,
          type: "application/pdf",
          uploadedAt: row.paid_at || "",
        }
      : undefined,
    createdAt: row.created_at,
    remark: row.remark,
  };
}

router.get("/projects/:projectId/payments", simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const rows = db
    .prepare("SELECT * FROM payment_nodes WHERE project_id = ? ORDER BY created_at DESC")
    .all(projectId);
  success(res, rows.map(parsePaymentRow));
});

router.post("/projects/:projectId/payments/generate", simpleAuth, (req, res) => {
  const { projectId } = req.params;

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
  if (!project) {
    return fail(res, "项目不存在", 404);
  }

  const qualifiedProcesses = db
    .prepare(
      `SELECT wp.*, ar.result as acceptance_result
       FROM work_processes wp
       LEFT JOIN acceptance_records ar ON ar.process_id = wp.id
       WHERE wp.project_id = ?
         AND wp.payment_amount IS NOT NULL
         AND wp.payment_amount > 0`
    )
    .all(projectId);

  const existingPayments = db
    .prepare("SELECT process_id FROM payment_nodes WHERE project_id = ?")
    .all(projectId)
    .map((p) => p.process_id);

  const toGenerate = qualifiedProcesses.filter(
    (p) => p.acceptance_result === "qualified" && !existingPayments.includes(p.id)
  );

  if (toGenerate.length === 0) {
    return success(res, { generated: 0, payments: [] }, "没有可生成的付款节点");
  }

  const participants = jsonParse(project.participants_json, {});
  const culturalUnitId = participants.culturalUnitId || project.cultural_unit_id;
  const financeId = participants.financeId || project.finance_id;

  const now = new Date().toISOString();
  const createdPayments = [];

  try {
    const tx = db.transaction(() => {
      for (const proc of toGenerate) {
        const payId = "pay-" + nanoid(8);
        db.prepare(
          `INSERT INTO payment_nodes (
            id, project_id, process_id, process_name, amount,
            status, created_at
          ) VALUES (?, ?, ?, ?, ?, 'pending', ?)`
        ).run(payId, projectId, proc.id, proc.name, proc.payment_amount, now);

        createdPayments.push({
          id: payId,
          processId: proc.id,
          processName: proc.name,
          amount: proc.payment_amount,
        });

        if (culturalUnitId) {
          const approvalId = "a-" + nanoid(8);
          const deadline = new Date(Date.now() + 3 * 86400000).toISOString();
          db.prepare(
            `INSERT INTO approval_tasks (
              id, type, title, target_id, project_id, project_name,
              applicant, submitted_at, deadline, status, approver_id, escalation_level
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0)`
          ).run(
            approvalId,
            "payment",
            `付款确认：${proc.name}`,
            payId,
            projectId,
            project.name,
            req.user.name + "(" + (req.user.orgName || req.user.role) + ")",
            now,
            deadline,
            culturalUnitId
          );

          const msgId = "m-" + nanoid(8);
          db.prepare(
            `INSERT INTO messages (
              id, to_user_id, type, title, content, related_json,
              read, created_at, urgent, escalation_level
            ) VALUES (?, ?, 'payment', ?, ?, ?, 0, ?, 0, 0)`
          ).run(
            msgId,
            culturalUnitId,
            `付款待确认：${proc.name}`,
            `工序「${proc.name}」验收合格，已生成付款节点 ¥${proc.payment_amount.toLocaleString()}，请文保单位确认。`,
            jsonStringify({ type: "payment", id: payId, projectId }),
            now
          );
        }
      }
    });
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  success(res, { generated: createdPayments.length, payments: createdPayments }, "生成成功");
});

router.put("/payments/:id/confirm", simpleAuth, (req, res) => {
  const { id } = req.params;

  const payment = db.prepare("SELECT * FROM payment_nodes WHERE id = ?").get(id);
  if (!payment) {
    return fail(res, "付款节点不存在", 404);
  }
  if (payment.status !== "pending") {
    return fail(res, "仅待确认状态可执行确认操作");
  }

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(payment.project_id);
  const participants = project ? jsonParse(project.participants_json, {}) : {};
  const financeId = participants.financeId || project?.finance_id || "u-005";

  const now = new Date().toISOString();

  try {
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE payment_nodes SET status = 'confirmed', confirmed_at = ? WHERE id = ?`
      ).run(now, id);

      db.prepare(
        `UPDATE approval_tasks SET status = 'approved' WHERE target_id = ? AND type = 'payment'`
      ).run(id);

      if (financeId) {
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
          jsonStringify({ type: "payment", id, projectId: payment.project_id }),
          now
        );
      }
    });
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  const saved = db.prepare("SELECT * FROM payment_nodes WHERE id = ?").get(id);
  success(res, parsePaymentRow(saved), "已确认");
});

router.put("/payments/:id/paid", simpleAuth, (req, res) => {
  const { id } = req.params;
  const { voucher_file_id } = req.body || {};

  const payment = db.prepare("SELECT * FROM payment_nodes WHERE id = ?").get(id);
  if (!payment) {
    return fail(res, "付款节点不存在", 404);
  }
  if (payment.status !== "confirmed") {
    return fail(res, "仅已确认状态可标记已支付");
  }

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(payment.project_id);
  const participants = project ? jsonParse(project.participants_json, {}) : {};
  const constructionId =
    participants.constructionTeamId || project?.construction_team_id || "u-003";

  const now = new Date().toISOString();

  try {
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE payment_nodes
         SET status = 'paid', paid_at = ?, voucher_file_id = ?
         WHERE id = ?`
      ).run(now, voucher_file_id || null, id);

      if (project) {
        db.prepare(
          `UPDATE projects SET budget_used = COALESCE(budget_used, 0) + ? WHERE id = ?`
        ).run(payment.amount, payment.project_id);

        const msgId = "m-" + nanoid(8);
        db.prepare(
          `INSERT INTO messages (
            id, to_user_id, type, title, content, related_json,
            read, created_at, urgent, escalation_level, voucher_file_id
          ) VALUES (?, ?, 'payment', ?, ?, ?, 0, ?, 0, 0, ?)`
        ).run(
          msgId,
          constructionId,
          `工程款已支付：${payment.process_name}`,
          `工序「${payment.process_name}」工程款 ¥${payment.amount.toLocaleString()} 已支付，请查收。`,
          jsonStringify({ type: "payment", id, projectId: payment.project_id }),
          now,
          voucher_file_id || null
        );
      }
    });
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  const saved = db.prepare("SELECT * FROM payment_nodes WHERE id = ?").get(id);
  success(res, parsePaymentRow(saved), "已标记支付");
});

router.get("/projects/:projectId/finance-overview", simpleAuth, (req, res) => {
  const { projectId } = req.params;

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
  if (!project) {
    return fail(res, "项目不存在", 404);
  }

  const payments = db
    .prepare("SELECT * FROM payment_nodes WHERE project_id = ?")
    .all(projectId);

  const totalBudget = project.estimated_budget || 0;
  const budgetUsed = project.budget_used || 0;
  const totalPaid = payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + p.amount, 0);
  const totalPending = payments
    .filter((p) => p.status === "pending" || p.status === "confirmed")
    .reduce((s, p) => s + p.amount, 0);

  const usageRate = totalBudget > 0 ? Math.round((budgetUsed / totalBudget) * 10000) / 100 : 0;

  const nodeStats = {
    total: payments.length,
    pending: payments.filter((p) => p.status === "pending").length,
    confirmed: payments.filter((p) => p.status === "confirmed").length,
    paid: payments.filter((p) => p.status === "paid").length,
  };

  success(res, {
    totalBudget,
    budgetUsed,
    totalPaid,
    totalPending,
    usageRate,
    nodeStats,
  });
});

export default router;
