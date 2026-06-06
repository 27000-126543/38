import { Router } from 'express';
import { nanoid } from 'nanoid';
import db, { evaluateAcceptance, jsonParse, jsonStringify } from '../db.js';
import { simpleAuth, success, fail } from '../middleware/auth.js';

const router = Router();

function formatAcceptance(row) {
  if (!row) return null;
  return {
    id: row.id,
    processId: row.process_id,
    projectId: row.project_id,
    inspectorId: row.inspector_id,
    inspectionReport: jsonParse(row.inspection_report_json, undefined),
    result: row.result,
    standards: jsonParse(row.standards_json, []),
    inspectedAt: row.inspected_at,
    remark: row.remark,
  };
}

router.post('/processes/:processId/acceptance', simpleAuth, (req, res) => {
  const { processId } = req.params;
  const { inspectorId, standards, result, remark, inspectionReport } = req.body;

  const process = db.prepare('SELECT * FROM work_processes WHERE id = ?').get(processId);
  if (!process) {
    return fail(res, '工序不存在', 404);
  }
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(process.project_id);
  if (!project) {
    return fail(res, '项目不存在', 404);
  }

  const id = 'acc-' + nanoid(8);
  const now = new Date().toISOString();
  const standardsArr = standards || [];
  const finalResult = result || evaluateAcceptance(standardsArr);
  const finalInspectorId = inspectorId || req.user.id;

  let responseData = {
    id,
    processId,
    projectId: process.project_id,
    inspectorId: finalInspectorId,
    standards: standardsArr,
    result: finalResult,
    remark,
    inspectedAt: now,
    inspectionReport,
  };

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO acceptance_records (
        id, process_id, project_id, inspector_id, inspection_report_json,
        result, standards_json, inspected_at, remark
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, processId, process.project_id, finalInspectorId,
      jsonStringify(inspectionReport),
      finalResult,
      jsonStringify(standardsArr),
      now,
      remark || null
    );

    if (finalResult === 'unqualified') {
      const issues = standardsArr
        .filter(s => s.passed === false)
        .map(s => `${s.name}未达标：要求${s.requirement}`);

      const rectId = 'rect-' + nanoid(8);
      const deadline = new Date(Date.now() + 7 * 86400000).toISOString();
      db.prepare(`
        INSERT INTO rectification_notices (
          id, acceptance_id, issues_json, deadline,
          rectification_plan_json, status, created_at
        ) VALUES (?, ?, ?, ?, NULL, 'pending', ?)
      `).run(
        rectId, id,
        jsonStringify(issues.length > 0 ? issues : ['验收不合格，请整改']),
        deadline,
        now
      );
      responseData.rectificationNotice = {
        id: rectId,
        acceptanceId: id,
        issues: issues.length > 0 ? issues : ['验收不合格，请整改'],
        deadline,
        status: 'pending',
        createdAt: now,
      };

      db.prepare("UPDATE work_processes SET status = 'locked' WHERE id = ?").run(processId);

      const siblings = db.prepare(`
        SELECT * FROM work_processes
        WHERE project_id = ?
        ORDER BY order_num ASC
      `).all(process.project_id);
      const idx = siblings.findIndex(s => s.id === processId);
      if (idx >= 0 && idx + 1 < siblings.length) {
        const next = siblings[idx + 1];
        if (next.status === 'pending' || next.status === 'in-progress') {
          db.prepare("UPDATE work_processes SET status = 'locked' WHERE id = ?").run(next.id);
        }
      }

      const participants = jsonParse(project.participants_json, {});
      const constructionId = participants.constructionTeamId;
      if (constructionId) {
        const msgId = 'm-' + nanoid(8);
        db.prepare(`
          INSERT INTO messages (
            id, to_user_id, type, title, content,
            related_id_json, read, created_at, urgent
          ) VALUES (?, ?, 'acceptance', ?, ?, ?, 0, ?, 1)
        `).run(
          msgId, constructionId,
          `整改通知：${process.name}验收不合格`,
          `${project.name}的工序《${process.name}》验收不合格，请按整改通知单要求于${deadline.slice(0, 10)}前完成整改并提交复查。`,
          jsonStringify({ type: 'rectification', id: rectId, projectId: project.id }),
          now
        );
      }
    } else if (finalResult === 'qualified') {
      const payId = 'pay-' + nanoid(8);
      const amount = process.payment_amount || 0;
      if (amount > 0) {
        db.prepare(`
          INSERT INTO payment_nodes (
            id, project_id, process_id, process_name,
            amount, status, created_at
          ) VALUES (?, ?, ?, ?, ?, 'pending', ?)
        `).run(
          payId, process.project_id, processId, process.name, amount, now
        );
        responseData.paymentNode = {
          id: payId,
          projectId: process.project_id,
          processId,
          processName: process.name,
          amount,
          status: 'pending',
          createdAt: now,
        };
      }

      const budget = jsonParse(project.budget_json, { budgetUsed: 0 });
      budget.budgetUsed = (budget.budgetUsed || 0) + amount;
      db.prepare('UPDATE projects SET budget_json = ? WHERE id = ?').run(
        jsonStringify(budget), project.id
      );
      responseData.updatedBudget = budget;

      const participants = jsonParse(project.participants_json, {});
      const culturalId = participants.culturalUnitId;
      if (culturalId && amount > 0) {
        const msgId = 'm-' + nanoid(8);
        db.prepare(`
          INSERT INTO messages (
            id, to_user_id, type, title, content,
            related_id_json, read, created_at
          ) VALUES (?, ?, 'payment', ?, ?, ?, 0, ?)
        `).run(
          msgId, culturalId,
          `付款待确认：${process.name} ${amount.toLocaleString()}元`,
          `${project.name}的工序《${process.name}》验收通过，已生成付款节点，金额${amount.toLocaleString()}元，请您确认。`,
          jsonStringify({ type: 'payment', id: payId, projectId: project.id }),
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

  success(res, responseData, finalResult === 'qualified' ? '验收通过' : (finalResult === 'unqualified' ? '验收不合格' : '验收记录已提交'));
});

router.post('/acceptance/:id/rectify', simpleAuth, (req, res) => {
  const { id } = req.params;
  const { rectificationPlan } = req.body;

  const rect = db.prepare('SELECT * FROM rectification_notices WHERE id = ?').get(id);
  if (!rect) {
    return fail(res, '整改通知不存在', 404);
  }
  if (rect.status !== 'pending') {
    return fail(res, '整改通知状态不允许提交整改');
  }

  const now = new Date().toISOString();
  const acceptance = db.prepare('SELECT * FROM acceptance_records WHERE id = ?').get(rect.acceptance_id);
  if (!acceptance) {
    return fail(res, '验收记录不存在', 404);
  }

  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE rectification_notices
      SET rectification_plan_json = ?, status = 'rectifying', rectified_at = ?
      WHERE id = ?
    `).run(jsonStringify(rectificationPlan), now, id);

    db.prepare("UPDATE work_processes SET status = 'in-progress' WHERE id = ?").run(acceptance.process_id);
  });

  try {
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  success(res, {
    id,
    status: 'rectifying',
    rectificationPlan,
    rectifiedAt: now,
  }, '整改计划已提交，工序已解锁');
});

router.post('/acceptance/:id/re-inspect', simpleAuth, (req, res) => {
  const { id } = req.params;
  const { inspectorId, standards, result, remark, inspectionReport } = req.body;

  const rect = db.prepare('SELECT * FROM rectification_notices WHERE id = ?').get(id);
  if (!rect) {
    return fail(res, '整改通知不存在', 404);
  }

  const acceptance = db.prepare('SELECT * FROM acceptance_records WHERE id = ?').get(rect.acceptance_id);
  if (!acceptance) {
    return fail(res, '验收记录不存在', 404);
  }

  const standardsArr = standards || jsonParse(rect.issues_json, []).map((issue, i) => ({
    id: 's-r-' + i,
    name: '整改项' + (i + 1),
    requirement: issue,
    passed: null,
  }));
  const finalResult = result || evaluateAcceptance(standardsArr);
  const finalInspectorId = inspectorId || req.user.id;
  const now = new Date().toISOString();

  let responseData = {
    acceptanceId: acceptance.id,
    rectificationId: id,
    result: finalResult,
    standards: standardsArr,
    inspectedAt: now,
  };

  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE rectification_notices
      SET status = 're-inspected'
      WHERE id = ?
    `).run(id);

    db.prepare(`
      UPDATE acceptance_records
      SET inspector_id = ?, result = ?, standards_json = ?,
          inspection_report_json = ?, inspected_at = ?, remark = ?
      WHERE id = ?
    `).run(
      finalInspectorId, finalResult,
      jsonStringify(standardsArr),
      jsonStringify(inspectionReport),
      now,
      remark || null,
      acceptance.id
    );

    if (finalResult === 'qualified') {
      db.prepare("UPDATE work_processes SET status = 'completed', progress = 100 WHERE id = ?").run(acceptance.process_id);

      const process = db.prepare('SELECT * FROM work_processes WHERE id = ?').get(acceptance.process_id);
      const siblings = db.prepare(`
        SELECT * FROM work_processes
        WHERE project_id = ?
        ORDER BY order_num ASC
      `).all(acceptance.project_id);
      const idx = siblings.findIndex(s => s.id === acceptance.process_id);
      if (idx >= 0 && idx + 1 < siblings.length) {
        const next = siblings[idx + 1];
        if (next.status === 'locked') {
          db.prepare("UPDATE work_processes SET status = 'pending' WHERE id = ?").run(next.id);
        }
      }

      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(acceptance.project_id);
      if (process && project) {
        const amount = process.payment_amount || 0;
        if (amount > 0) {
          const payId = 'pay-' + nanoid(8);
          db.prepare(`
            INSERT INTO payment_nodes (
              id, project_id, process_id, process_name,
              amount, status, created_at
            ) VALUES (?, ?, ?, ?, ?, 'pending', ?)
          `).run(payId, project.id, process.id, process.name, amount, now);
          responseData.paymentNode = { id: payId, amount, status: 'pending' };

          const budget = jsonParse(project.budget_json, { budgetUsed: 0 });
          budget.budgetUsed = (budget.budgetUsed || 0) + amount;
          db.prepare('UPDATE projects SET budget_json = ? WHERE id = ?').run(jsonStringify(budget), project.id);
        }
      }
    } else if (finalResult === 'unqualified') {
      db.prepare("UPDATE work_processes SET status = 'locked' WHERE id = ?").run(acceptance.process_id);
    }
  });

  try {
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  success(res, responseData, finalResult === 'qualified' ? '复查通过' : '复查未通过');
});

export default router;
