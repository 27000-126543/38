import { Router } from 'express';
import { nanoid } from 'nanoid';
import db, { jsonParse, jsonStringify } from '../db.js';
import { simpleAuth, success, fail } from '../middleware/auth.js';

const router = Router();

function formatProcess(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    isKeyProcess: !!row.is_key_process,
    plannedStart: row.planned_start,
    plannedEnd: row.planned_end,
    actualStart: row.actual_start,
    actualEnd: row.actual_end,
    progress: row.progress,
    plannedProgress: row.planned_progress,
    status: row.status,
    order: row.order_num,
    description: row.description,
    paymentAmount: row.payment_amount,
  };
}

function formatDailyReport(row) {
  if (!row) return null;
  return {
    id: row.id,
    processId: row.process_id,
    date: row.date,
    progress: row.progress,
    photos: jsonParse(row.photos_json, []),
    remark: row.remark,
    createdAt: row.created_at,
    weather: row.weather,
    workers: row.workers,
  };
}

router.get('/projects/:projectId/processes', simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const rows = db.prepare(`
    SELECT * FROM work_processes
    WHERE project_id = ?
    ORDER BY order_num ASC
  `).all(projectId);

  const recentReportsStmt = db.prepare(`
    SELECT * FROM daily_reports
    WHERE process_id = ?
    ORDER BY date DESC, created_at DESC
    LIMIT 3
  `);

  const processes = rows.map(row => {
    const process = formatProcess(row);
    const reports = recentReportsStmt.all(row.id).map(formatDailyReport);
    process.dailyReports = reports;
    return process;
  });

  success(res, processes);
});

router.post('/projects/:projectId/processes', simpleAuth, (req, res) => {
  const { projectId } = req.params;
  const body = req.body;

  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
  if (!project) {
    return fail(res, '项目不存在', 404);
  }

  let inputProcesses = [];
  if (Array.isArray(body)) {
    inputProcesses = body;
  } else if (body && typeof body === 'object') {
    inputProcesses = [body];
  }

  if (inputProcesses.length === 0) {
    return fail(res, '请提供工序数据', 400);
  }

  const maxOrder = db.prepare(`
    SELECT COALESCE(MAX(order_num), 0) as max_o FROM work_processes WHERE project_id = ?
  `).get(projectId).max_o;

  let orderCursor = maxOrder || 0;
  const created = [];

  const insertStmt = db.prepare(`
    INSERT INTO work_processes (
      id, project_id, name, is_key_process, planned_start, planned_end,
      actual_start, actual_end, progress, planned_progress, status,
      order_num, description, payment_amount
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    for (const p of inputProcesses) {
      orderCursor += 1;
      const id = 'wp-' + nanoid(8);
      const orderNum = p.order || orderCursor;
      const plannedProgress = p.plannedProgress ?? 0;
      const status = p.status || (orderCursor === 1 ? 'pending' : 'locked');

      insertStmt.run(
        id,
        projectId,
        p.name || '未命名工序',
        p.isKeyProcess ? 1 : 0,
        p.plannedStart || null,
        p.plannedEnd || null,
        p.actualStart || null,
        p.actualEnd || null,
        plannedProgress,
        status,
        orderNum,
        p.description || null,
        p.paymentAmount ?? 0
      );

      created.push({
        id,
        projectId,
        name: p.name || '未命名工序',
        isKeyProcess: !!p.isKeyProcess,
        plannedStart: p.plannedStart,
        plannedEnd: p.plannedEnd,
        actualStart: p.actualStart,
        actualEnd: p.actualEnd,
        progress: 0,
        plannedProgress,
        status,
        order: orderNum,
        description: p.description,
        paymentAmount: p.paymentAmount ?? 0,
        dailyReports: [],
      });
    }
  });

  try {
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  success(res, created.length === 1 ? created[0] : created, '创建成功');
});

router.put('/processes/:id/start', simpleAuth, (req, res) => {
  const { id } = req.params;
  const process = db.prepare('SELECT * FROM work_processes WHERE id = ?').get(id);
  if (!process) {
    return fail(res, '工序不存在', 404);
  }
  if (process.status === 'completed') {
    return fail(res, '工序已完成');
  }
  if (process.status === 'locked') {
    return fail(res, '工序已锁定，请先解锁');
  }

  const today = new Date().toISOString().slice(0, 10);
  db.prepare(`
    UPDATE work_processes
    SET status = 'in-progress', actual_start = ?
    WHERE id = ?
  `).run(process.actual_start || today, id);

  const updated = db.prepare('SELECT * FROM work_processes WHERE id = ?').get(id);
  success(res, formatProcess(updated), '已开始施工');
});

router.put('/processes/:id/complete', simpleAuth, (req, res) => {
  const { id } = req.params;
  const process = db.prepare('SELECT * FROM work_processes WHERE id = ?').get(id);
  if (!process) {
    return fail(res, '工序不存在', 404);
  }
  if (process.status === 'completed') {
    return fail(res, '工序已完成');
  }

  const today = new Date().toISOString().slice(0, 10);
  let unlockedIds = [];

  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE work_processes
      SET status = 'completed', progress = 100, actual_end = ?
      WHERE id = ?
    `).run(process.actual_end || today, id);

    const siblings = db.prepare(`
      SELECT * FROM work_processes
      WHERE project_id = ?
      ORDER BY order_num ASC
    `).all(process.project_id);

    const idx = siblings.findIndex(s => s.id === id);
    if (idx >= 0 && idx + 1 < siblings.length) {
      const next = siblings[idx + 1];
      if (next.status === 'locked') {
        const prevAll = siblings.slice(0, idx + 1);
        const allDone = prevAll.every(p => p.id === id || p.status === 'completed');
        if (allDone) {
          db.prepare("UPDATE work_processes SET status = 'pending' WHERE id = ?").run(next.id);
          unlockedIds.push(next.id);
        }
      }
    }
  });

  try {
    tx();
  } catch (e) {
    return fail(res, e.message);
  }

  const updated = db.prepare('SELECT * FROM work_processes WHERE id = ?').get(id);
  success(res, {
    ...formatProcess(updated),
    unlockedIds,
  }, '工序已完成');
});

router.get('/processes/:id/daily-reports', simpleAuth, (req, res) => {
  const { id } = req.params;
  const process = db.prepare('SELECT id FROM work_processes WHERE id = ?').get(id);
  if (!process) {
    return fail(res, '工序不存在', 404);
  }
  const rows = db.prepare(`
    SELECT * FROM daily_reports
    WHERE process_id = ?
    ORDER BY date DESC, created_at DESC
  `).all(id);
  success(res, rows.map(formatDailyReport));
});

export default router;
