import { Router } from 'express';
import { nanoid } from 'nanoid';
import db, { detectDesignConflicts, jsonParse, jsonStringify } from '../db.js';
import { simpleAuth, success, fail } from '../middleware/auth.js';

const router = Router();

router.get('/projects/:projectId/design-plans', simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const rows = db.prepare(`
    SELECT * FROM design_plans
    WHERE project_id = ?
    ORDER BY version DESC
  `).all(projectId);

  const plans = rows.map(row => ({
    id: row.id,
    projectId: row.project_id,
    version: row.version,
    name: row.name,
    document: jsonParse(row.document_json, undefined),
    drawings: jsonParse(row.drawings_json, []),
    structuralChanges: !!row.structural_changes,
    conflictDetected: !!row.conflict_detected,
    conflictPoints: jsonParse(row.conflict_points_json, []),
    approved: !!row.approved,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    submittedAt: row.submitted_at,
    description: row.description,
  }));

  success(res, plans);
});

router.post('/projects/:projectId/design-plans', simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const { name, document, drawings, structuralChanges, description } = req.body;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) {
    return fail(res, '项目不存在', 404);
  }

  const maxVersion = db.prepare(`
    SELECT COALESCE(MAX(version), 0) as max_v FROM design_plans WHERE project_id = ?
  `).get(projectId).max_v;
  const version = (maxVersion || 0) + 1;

  const { conflictDetected, conflictPoints } = detectDesignConflicts(
    !!structuralChanges, project.heritage_level
  );

  const id = 'd-' + nanoid(8);
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO design_plans (
        id, project_id, version, name, document_json, drawings_json,
        structural_changes, conflict_detected, conflict_points_json,
        approved, submitted_at, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id, projectId, version, name || `方案V${version}`,
      jsonStringify(document),
      jsonStringify(drawings || []),
      structuralChanges ? 1 : 0,
      conflictDetected ? 1 : 0,
      jsonStringify(conflictPoints),
      now,
      description || null
    );

    if (conflictDetected) {
      const participants = jsonParse(project.participants_json, {});
      const approverId = participants.culturalUnitId;

      const approvalId = 'a-' + nanoid(8);
      db.prepare(`
        INSERT INTO approval_tasks (
          id, type, title, target_id, project_id,
          project_name, applicant, submitted_at,
          deadline, status, approver_id, escalation_level
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0)
      `).run(
        approvalId, 'design',
        `设计方案审批：${name || '方案V' + version}`,
        id, projectId, project.name,
        req.user.name + '(' + (req.user.orgName || req.user.role) + ')',
        now,
        new Date(Date.now() + 3 * 86400000).toISOString(),
        approverId || 'u-001'
      );

      if (approverId) {
        const msgId = 'm-' + nanoid(8);
        db.prepare(`
          INSERT INTO messages (
            id, to_user_id, type, title, content,
            related_id_json, read, created_at, urgent
          ) VALUES (?, ?, 'design', ?, ?, ?, 0, ?, 1)
        `).run(
          msgId, approverId,
          '设计方案待审批：' + (name || '方案V' + version),
          '检测到设计冲突：' + conflictPoints.join('；') + '，请审批。',
          jsonStringify({ type: 'design', id, projectId }),
          now
        );
      }
    }
  });

  try {
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  const plan = {
    id,
    projectId,
    version,
    name: name || `方案V${version}`,
    document: document || undefined,
    drawings: drawings || [],
    structuralChanges: !!structuralChanges,
    conflictDetected,
    conflictPoints,
    approved: false,
    submittedAt: now,
    description,
  };

  success(res, plan, '创建成功');
});

router.put('/design-plans/:id/approve', simpleAuth, (req, res) => {
  const { id } = req.params;

  const plan = db.prepare('SELECT * FROM design_plans WHERE id = ?').get(id);
  if (!plan) {
    return fail(res, '方案不存在', 404);
  }
  if (plan.approved) {
    return fail(res, '方案已审批过');
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(plan.project_id);
  if (!project) {
    return fail(res, '项目不存在', 404);
  }

  const now = new Date().toISOString();
  const participants = jsonParse(project.participants_json, {});

  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE design_plans
      SET approved = 1, approved_by = ?, approved_at = ?
      WHERE id = ?
    `).run(req.user.id, now, id);

    const hasProcesses = db.prepare('SELECT COUNT(*) as cnt FROM work_processes WHERE project_id = ?').get(project.id).cnt;
    const newStatus = hasProcesses > 0 ? 'constructing' : 'designing';
    db.prepare('UPDATE projects SET status = ? WHERE id = ?').run(newStatus, project.id);

    db.prepare(`
      UPDATE approval_tasks
      SET status = 'approved'
      WHERE type = 'design' AND target_id = ?
    `).run(id);

    const designerId = participants.designInstituteId;
    if (designerId) {
      const msgId = 'm-' + nanoid(8);
      db.prepare(`
        INSERT INTO messages (
          id, to_user_id, type, title, content,
          related_id_json, read, created_at
        ) VALUES (?, ?, 'design', ?, ?, ?, 0, ?)
      `).run(
        msgId, designerId,
        '设计方案已通过审批：' + plan.name,
        '您提交的设计方案《' + plan.name + '》已通过文保单位审批，可以开始后续工作。',
        jsonStringify({ type: 'design', id, projectId: project.id }),
        now
      );
    }
  });

  try {
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  success(res, { approved: true, approvedAt: now }, '审批通过');
});

export default router;
