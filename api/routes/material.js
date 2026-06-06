import express from "express";
import { nanoid } from "nanoid";
import db, {
  calculateMaterialDifference,
  jsonParse,
  jsonStringify,
  parseProjectRow,
} from "../db.js";
import { simpleAuth, success, fail } from "../middleware/auth.js";

const router = express.Router();

function parseMaterialChangeRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    originalMaterial: row.original_material,
    newMaterial: row.new_material,
    originalPrice: row.original_price,
    newPrice: row.new_price,
    quantity: row.quantity,
    priceDifference: row.price_difference,
    differenceRate: row.difference_rate,
    status: row.status,
    requiresApproval: !!row.requires_approval,
    approvedBy: row.approved_by,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    reason: row.reason,
    rejectReason: row.reject_reason,
  };
}

router.get("/projects/:projectId/material-changes", simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const rows = db
    .prepare(
      "SELECT * FROM material_changes WHERE project_id = ? ORDER BY submitted_at DESC"
    )
    .all(projectId);
  const list = rows.map(parseMaterialChangeRow);
  success(res, list);
});

router.post("/projects/:projectId/material-changes", simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const { originalMaterial, newMaterial, originalPrice, newPrice, quantity, reason } =
    req.body || {};

  if (!originalMaterial || !newMaterial || originalPrice == null || newPrice == null || quantity == null) {
    return fail(res, "缺少必要参数", 400);
  }

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
  if (!project) {
    return fail(res, "项目不存在", 404);
  }

  const oP = Number(originalPrice);
  const nP = Number(newPrice);
  const qty = Number(quantity);

  const { priceDifference, differenceRate, requiresApproval } = calculateMaterialDifference(
    oP,
    nP,
    qty
  );

  const id = "mc-" + nanoid(8);
  const now = new Date().toISOString();
  const status = requiresApproval ? "pending" : "approved";

  const participants = jsonParse(project.participants_json, {});
  const culturalUnitId = participants.culturalUnitId || project.cultural_unit_id;
  const constructionId = participants.constructionTeamId || project.construction_team_id;

  try {
    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO material_changes (
          id, project_id, original_material, new_material, original_price, new_price,
          quantity, price_difference, difference_rate, status, requires_approval,
          submitted_at, reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        projectId,
        originalMaterial,
        newMaterial,
        oP,
        nP,
        qty,
        priceDifference,
        differenceRate,
        status,
        requiresApproval ? 1 : 0,
        now,
        reason || null
      );

      if (requiresApproval && culturalUnitId) {
        const approvalId = "a-" + nanoid(8);
        const deadline = new Date(Date.now() + 3 * 86400000).toISOString();
        db.prepare(
          `INSERT INTO approval_tasks (
            id, type, title, target_id, project_id, project_name,
            applicant, submitted_at, deadline, status, approver_id, escalation_level
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0)`
        ).run(
          approvalId,
          "material",
          `材料变更待审批：${newMaterial}`,
          id,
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
          ) VALUES (?, ?, 'material', ?, ?, ?, 0, ?, 1, 0)`
        ).run(
          msgId,
          culturalUnitId,
          `材料变更待审批：差异率 ${differenceRate.toFixed(2)}%`,
          `原「${originalMaterial}」变更为「${newMaterial}」，${
            priceDifference >= 0 ? "增加" : "减少"
          } ¥${Math.abs(priceDifference).toLocaleString()}，差异率 ${Math.abs(
            differenceRate
          ).toFixed(2)}%。因差异率超过 10%，需文保单位审批。`,
          jsonStringify({ type: "material", id, projectId }),
          now
        );
      } else if (!requiresApproval) {
        const notifyUserId = req.user.id;
        const msgId = "m-" + nanoid(8);
        db.prepare(
          `INSERT INTO messages (
            id, to_user_id, type, title, content, related_json,
            read, created_at, urgent, escalation_level
          ) VALUES (?, ?, 'material', ?, ?, ?, 0, ?, 0, 0)`
        ).run(
          msgId,
          notifyUserId,
          "材料变更已自动批准",
          `原「${originalMaterial}」变更为「${newMaterial}」，${
            priceDifference >= 0 ? "增加" : "减少"
          } ¥${Math.abs(priceDifference).toLocaleString()}，差异率 ${Math.abs(
            differenceRate
          ).toFixed(2)}%。差异率在 10% 以内，系统已自动批准。`,
          jsonStringify({ type: "material", id, projectId }),
          now
        );
      }
    });
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  const saved = db.prepare("SELECT * FROM material_changes WHERE id = ?").get(id);
  success(res, parseMaterialChangeRow(saved), "提交成功");
});

router.put("/material-changes/:id/review", simpleAuth, (req, res) => {
  const { id } = req.params;
  const { approved, rejectReason } = req.body || {};

  if (approved == null) {
    return fail(res, "缺少 approved 参数", 400);
  }

  const change = db.prepare("SELECT * FROM material_changes WHERE id = ?").get(id);
  if (!change) {
    return fail(res, "材料变更不存在", 404);
  }
  if (change.status !== "pending") {
    return fail(res, "该变更已处理，无法重复审批");
  }

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(change.project_id);
  const participants = project ? jsonParse(project.participants_json, {}) : {};
  const constructionId =
    participants.constructionTeamId || project?.construction_team_id || "u-003";

  const now = new Date().toISOString();
  const status = approved ? "approved" : "rejected";

  try {
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE material_changes
         SET status = ?, approved_by = ?, reviewed_at = ?, reject_reason = ?
         WHERE id = ?`
      ).run(status, req.user.id, now, approved ? null : rejectReason || null, id);

      db.prepare(
        `UPDATE approval_tasks SET status = ? WHERE target_id = ? AND type = 'material'`
      ).run(status, id);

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
          `材料变更已批准：${change.new_material}`,
          `您提交的「${change.original_material}」变更为「${change.new_material}」已批准。`,
          jsonStringify({ type: "material", id, projectId: change.project_id }),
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
          `材料变更被驳回：${change.new_material}`,
          `您提交的「${change.original_material}」变更为「${change.new_material}」被驳回。原因：${
            rejectReason || "未提供"
          }`,
          jsonStringify({ type: "material", id, projectId: change.project_id }),
          now
        );
      }
    });
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  const saved = db.prepare("SELECT * FROM material_changes WHERE id = ?").get(id);
  success(res, parseMaterialChangeRow(saved), approved ? "已批准" : "已驳回");
});

export default router;
