import { Router } from 'express';
import { nanoid } from 'nanoid';
import db, { jsonParse, jsonStringify } from '../db.js';
import { simpleAuth, success, fail } from '../middleware/auth.js';

const router = Router();

router.post('/processes/:processId/daily-reports', simpleAuth, (req, res) => {
  const { processId } = req.params;
  const { date, progress, photos, remark, weather, workers } = req.body;

  const process = db.prepare('SELECT * FROM work_processes WHERE id = ?').get(processId);
  if (!process) {
    return fail(res, '工序不存在', 404);
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(process.project_id);
  if (!project) {
    return fail(res, '项目不存在', 404);
  }

  const id = 'dr-' + nanoid(8);
  const now = new Date().toISOString();
  const reportDate = date || now.slice(0, 10);
  const addProgress = Math.max(0, Math.min(100, Number(progress) || 0));
  const newProgress = Math.min(100, process.progress + addProgress);

  const planned = Math.max(1, process.planned_progress || 1);
  const deviationRate = ((newProgress - planned) / planned) * 100;

  let warningTriggered = false;

  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO daily_reports (
        id, process_id, date, progress, photos_json, remark,
        created_at, weather, workers
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, processId, reportDate, addProgress,
      jsonStringify(photos || []),
      remark || null,
      now,
      weather || null,
      workers || null
    );

    db.prepare('UPDATE work_processes SET progress = ? WHERE id = ?').run(newProgress, processId);

    if (Math.abs(deviationRate) > 10) {
      warningTriggered = true;
      const participants = jsonParse(project.participants_json, {});
      const targets = [participants.supervisorId, participants.culturalUnitId].filter(Boolean);
      const uniqueTargets = [...new Set(targets)];

      for (const uid of uniqueTargets) {
        const msgId = 'm-' + nanoid(8);
        db.prepare(`
          INSERT INTO messages (
            id, to_user_id, type, title, content,
            related_id_json, read, created_at, urgent
          ) VALUES (?, ?, 'warning', ?, ?, ?, 0, ?, 1)
        `).run(
          msgId, uid,
          `进度偏差预警：${process.name}`,
          `${project.name}的工序《${process.name}》当前实际进度${newProgress}%，计划进度${planned}%，偏差${deviationRate.toFixed(1)}%，已超过10%预警阈值，请及时关注。`,
          jsonStringify({ type: 'process', id: processId, projectId: project.id }),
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

  const report = {
    id,
    processId,
    date: reportDate,
    progress: addProgress,
    photos: photos || [],
    remark,
    createdAt: now,
    weather,
    workers,
    cumulativeProgress: newProgress,
    deviationRate: Number(deviationRate.toFixed(2)),
    warningTriggered,
  };

  success(res, report, '日报提交成功');
});

export default router;
