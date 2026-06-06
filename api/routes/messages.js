import express from "express";
import { nanoid } from "nanoid";
import db, { jsonParse, jsonStringify } from "../db.js";
import { simpleAuth, success, fail } from "../middleware/auth.js";

const router = express.Router();

function parseMessageRow(row) {
  if (!row) return null;
  const related = jsonParse(row.related_json, null);
  return {
    id: row.id,
    toUserId: row.to_user_id,
    type: row.type,
    title: row.title,
    content: row.content,
    relatedId: related
      ? {
          type: related.type || row.related_type || "",
          id: related.id || row.related_id || "",
          projectId: related.projectId || row.related_project_id,
        }
      : undefined,
    voucher: row.voucher_file_id
      ? {
          id: row.voucher_file_id,
          name: "凭证文件",
          url: "#",
          size: 0,
          type: "application/pdf",
          uploadedAt: row.created_at,
        }
      : undefined,
    read: row.read === 1,
    createdAt: row.created_at,
    urgent: row.urgent === 1,
    escalationLevel: row.escalation_level,
  };
}

router.get("/messages", simpleAuth, (req, res) => {
  const { userId, type, unread } = req.query;

  let sql = "SELECT * FROM messages WHERE 1=1";
  const params = [];

  if (userId) {
    sql += " AND to_user_id = ?";
    params.push(String(userId));
  }
  if (type) {
    sql += " AND type = ?";
    params.push(String(type));
  }
  if (unread !== undefined) {
    sql += " AND read = 0";
  }

  sql += " ORDER BY created_at DESC";

  const rows = db.prepare(sql).all(...params);
  success(res, rows.map(parseMessageRow));
});

router.put("/messages/:id/read", simpleAuth, (req, res) => {
  const { id } = req.params;

  const message = db.prepare("SELECT * FROM messages WHERE id = ?").get(id);
  if (!message) {
    return fail(res, "消息不存在", 404);
  }

  db.prepare("UPDATE messages SET read = 1 WHERE id = ?").run(id);
  const saved = db.prepare("SELECT * FROM messages WHERE id = ?").get(id);
  success(res, parseMessageRow(saved));
});

router.put("/messages/read-all", simpleAuth, (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return fail(res, "缺少 userId 参数", 400);
  }

  db.prepare("UPDATE messages SET read = 1 WHERE to_user_id = ?").run(String(userId));
  success(res, { success: true });
});

router.get("/messages/unread-count", simpleAuth, (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return fail(res, "缺少 userId 参数", 400);
  }

  const result = db
    .prepare("SELECT COUNT(*) as count FROM messages WHERE to_user_id = ? AND read = 0")
    .get(String(userId));

  success(res, { count: result.count });
});

router.get("/messages/scan-overdue", (_req, res) => {
  const now = new Date().toISOString();
  const superiorId = "u-001";

  const overdueApprovals = db
    .prepare("SELECT * FROM approval_tasks WHERE deadline < ? AND status = 'pending'")
    .all(now);

  if (overdueApprovals.length === 0) {
    return success(res, { escalated: 0 });
  }

  try {
    const tx = db.transaction(() => {
      for (const approval of overdueApprovals) {
        const newLevel = approval.escalation_level + 1;

        db.prepare(`
          UPDATE approval_tasks
          SET status = 'escalated', escalation_level = ?
          WHERE id = ?
        `).run(newLevel, approval.id);

        const approverMsgId = "m-" + nanoid(8);
        const relatedJson = jsonStringify({
          type: "approval",
          id: approval.id,
          projectId: approval.project_id,
        });
        db.prepare(`
          INSERT INTO messages (
            id, to_user_id, type, title, content, related_json,
            related_type, related_id, related_project_id,
            read, created_at, urgent, escalation_level
          ) VALUES (?, ?, 'system', ?, ?, ?, 'approval', ?, ?, 0, ?, 1, ?)
        `).run(
          approverMsgId,
          approval.approver_id,
          `审批任务超时升级：${approval.title}`,
          `审批任务「${approval.title}」距提交已超期，系统已自动升级至 L${newLevel} 级别，请尽快处理。`,
          relatedJson,
          approval.id,
          approval.project_id,
          now,
          newLevel
        );

        if (approval.approver_id !== superiorId) {
          const superiorMsgId = "m-" + nanoid(8);
          db.prepare(`
            INSERT INTO messages (
              id, to_user_id, type, title, content, related_json,
              related_type, related_id, related_project_id,
              read, created_at, urgent, escalation_level
            ) VALUES (?, ?, 'system', ?, ?, ?, 'approval', ?, ?, 0, ?, 1, ?)
          `).run(
            superiorMsgId,
            superiorId,
            `审批升级通知 L${newLevel}：${approval.title}`,
            `审批任务「${approval.title}」(审批人: ${approval.approver_id}) 已超时未处理，已自动升级至 L${newLevel} 级别，请关注。`,
            relatedJson,
            approval.id,
            approval.project_id,
            now,
            newLevel
          );
        }
      }
    });
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  success(res, { escalated: overdueApprovals.length });
});

export default router;
