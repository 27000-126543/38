import { Router } from 'express';
import { nanoid } from 'nanoid';
import db, { jsonParse, jsonStringify } from '../db.js';
import { simpleAuth, success, fail } from '../middleware/auth.js';

const router = Router();

router.get('/projects/:projectId/progress-overview', simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) {
    return fail(res, '项目不存在', 404);
  }

  const processes = db.prepare(`
    SELECT * FROM work_processes
    WHERE project_id = ?
    ORDER BY order_num ASC
  `).all(projectId);

  const overview = processes.map(p => {
    const actual = p.progress;
    const planned = p.planned_progress;
    const deviationRate = planned > 0
      ? ((actual - planned) / planned) * 100
      : 0;
    const warning = Math.abs(deviationRate) > 10;

    return {
      id: p.id,
      name: p.name,
      isKeyProcess: !!p.is_key_process,
      status: p.status,
      order: p.order_num,
      plannedStart: p.planned_start,
      plannedEnd: p.planned_end,
      actualStart: p.actual_start,
      actualEnd: p.actual_end,
      plannedProgress: planned,
      actualProgress: actual,
      deviationRate: Number(deviationRate.toFixed(2)),
      warning,
    };
  });

  const totalPlanned = overview.reduce((s, p) => s + p.plannedProgress, 0);
  const totalActual = overview.reduce((s, p) => s + p.actualProgress, 0);
  const overallRate = overview.length > 0
    ? ((totalActual - totalPlanned) / Math.max(1, totalPlanned)) * 100
    : 0;

  success(res, {
    projectId,
    projectName: project.name,
    status: project.status,
    overallPlannedProgress: Number((totalPlanned / Math.max(1, overview.length)).toFixed(1)),
    overallActualProgress: Number((totalActual / Math.max(1, overview.length)).toFixed(1)),
    overallDeviationRate: Number(overallRate.toFixed(2)),
    warningCount: overview.filter(o => o.warning).length,
    processes: overview,
  });
});

router.post('/projects/:projectId/push-warning', simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const { processIds, message } = req.body;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) {
    return fail(res, '项目不存在', 404);
  }

  const participants = jsonParse(project.participants_json, {});
  const supervisorId = participants.supervisorId;
  if (!supervisorId) {
    return fail(res, '项目未分配监理');
  }

  let targetProcesses = [];
  if (processIds && processIds.length > 0) {
    targetProcesses = db.prepare(`
      SELECT * FROM work_processes
      WHERE project_id = ? AND id IN (${processIds.map(() => '?').join(',')})
    `).all(projectId, ...processIds);
  } else {
    targetProcesses = db.prepare(`
      SELECT * FROM work_processes
      WHERE project_id = ? AND status IN ('pending', 'in-progress')
    `).all(projectId);
  }

  if (targetProcesses.length === 0) {
    return fail(res, '没有可预警的工序');
  }

  const now = new Date().toISOString();
  const pushedIds = [];

  const tx = db.transaction(() => {
    for (const p of targetProcesses) {
      const msgId = 'm-' + nanoid(8);
      db.prepare(`
        INSERT INTO messages (
          id, to_user_id, type, title, content,
          related_id_json, read, created_at, urgent
        ) VALUES (?, ?, 'warning', ?, ?, ?, 0, ?, 1)
      `).run(
        msgId, supervisorId,
        `手动预警：${p.name}`,
        message || `${project.name}的工序《${p.name}》进度需要关注，请监理及时核查。`,
        jsonStringify({ type: 'process', id: p.id, projectId }),
        now
      );
      pushedIds.push(msgId);
    }
  });

  try {
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  success(res, { pushedCount: pushedIds.length, messageIds: pushedIds }, '预警推送成功');
});

export default router;
