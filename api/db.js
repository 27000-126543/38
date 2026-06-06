import Database from "better-sqlite3";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import {
  calculateBudgetByLevel,
  calculateProgressDeviation,
  calculateMaterialDifference,
  detectDesignConflicts,
  evaluateAcceptance,
  generateId,
} from "./utils/calculator.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, "data.sqlite");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

function jsonParse(str, fallback) {
  if (str == null || str === "") return fallback;
  try {
    return JSON.parse(str);
  } catch (_) {
    return fallback;
  }
}

function jsonStringify(val) {
  if (val === undefined || val === null) return null;
  try {
    return JSON.stringify(val);
  } catch (_) {
    return null;
  }
}

function parseUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    avatar: row.avatar,
    phone: row.phone,
    orgName: row.org_name,
  };
}

function parseProjectRow(row) {
  if (!row) return null;
  const budget = jsonParse(row.budget_json, {
    estimatedBudget: row.estimated_budget || 0,
    estimatedDays: row.estimated_days || 0,
    actualBudget: row.actual_budget,
    budgetUsed: row.budget_used || 0,
    breakdown: jsonParse(row.budget_breakdown_json, undefined),
  });
  const participants = jsonParse(row.participants_json, {
    culturalUnitId: row.cultural_unit_id,
    designInstituteId: row.design_institute_id,
    constructionTeamId: row.construction_team_id,
    supervisorId: row.supervisor_id,
    financeId: row.finance_id,
  });
  const timeline = jsonParse(row.timeline_json, []);
  const applyData = jsonParse(row.apply_data_json, {
    reason: row.apply_reason,
    submitAt: row.apply_submitted_at,
    surveyReport: jsonParse(row.survey_report_json, undefined),
  });
  return {
    id: row.id,
    name: row.name,
    heritageName: row.heritage_name,
    heritageLevel: row.heritage_level,
    heritageAddress: row.heritage_address,
    heritageAge: row.heritage_age,
    heritageType: row.heritage_type,
    status: row.status,
    coverImage: row.cover_image,
    createdAt: row.created_at,
    budget,
    participants,
    timeline,
    applyData,
  };
}

function initDB() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT CHECK (role IN ('cultural', 'design', 'construction', 'supervision', 'finance')) NOT NULL,
      avatar TEXT,
      phone TEXT,
      org_name TEXT,
      password TEXT DEFAULT '123456'
    );

    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      size INTEGER,
      type TEXT,
      uploaded_at TEXT,
      uploaded_by TEXT,
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      heritage_name TEXT NOT NULL,
      heritage_level TEXT NOT NULL,
      heritage_address TEXT NOT NULL,
      heritage_age TEXT,
      heritage_type TEXT,
      status TEXT NOT NULL,
      cover_image TEXT,
      created_at TEXT NOT NULL,
      apply_reason TEXT,
      apply_submitted_at TEXT,
      survey_report_json TEXT,
      estimated_budget INTEGER DEFAULT 0,
      estimated_days INTEGER DEFAULT 0,
      actual_budget INTEGER,
      budget_used INTEGER DEFAULT 0,
      budget_breakdown_json TEXT,
      cultural_unit_id TEXT,
      design_institute_id TEXT,
      construction_team_id TEXT,
      supervisor_id TEXT,
      finance_id TEXT,
      timeline_json TEXT,
      budget_json TEXT,
      participants_json TEXT,
      apply_data_json TEXT,
      FOREIGN KEY (cultural_unit_id) REFERENCES users(id),
      FOREIGN KEY (design_institute_id) REFERENCES users(id),
      FOREIGN KEY (construction_team_id) REFERENCES users(id),
      FOREIGN KEY (supervisor_id) REFERENCES users(id),
      FOREIGN KEY (finance_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS design_plans (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      document_file_id TEXT,
      document_json TEXT,
      structural_changes INTEGER DEFAULT 0,
      conflict_detected INTEGER DEFAULT 0,
      conflict_points_json TEXT,
      approved INTEGER DEFAULT 0,
      approved_by TEXT,
      approved_at TEXT,
      submitted_at TEXT,
      drawings_json TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (document_file_id) REFERENCES files(id),
      FOREIGN KEY (approved_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS work_processes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      is_key_process INTEGER DEFAULT 0,
      planned_start TEXT,
      planned_end TEXT,
      actual_start TEXT,
      actual_end TEXT,
      progress INTEGER DEFAULT 0,
      planned_progress INTEGER DEFAULT 0,
      status TEXT CHECK (status IN ('pending', 'in-progress', 'completed', 'locked')) DEFAULT 'pending',
      order_num INTEGER DEFAULT 0,
      payment_amount INTEGER DEFAULT 0,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS daily_reports (
      id TEXT PRIMARY KEY,
      process_id TEXT NOT NULL,
      date TEXT NOT NULL,
      progress INTEGER DEFAULT 0,
      photos_json TEXT,
      remark TEXT,
      weather TEXT,
      workers INTEGER,
      created_at TEXT,
      FOREIGN KEY (process_id) REFERENCES work_processes(id)
    );

    CREATE TABLE IF NOT EXISTS acceptance_records (
      id TEXT PRIMARY KEY,
      process_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      inspector_id TEXT,
      result TEXT CHECK (result IN ('pending', 'qualified', 'unqualified')) DEFAULT 'pending',
      inspection_report_file_id TEXT,
      inspection_report_json TEXT,
      standards_json TEXT,
      remark TEXT,
      inspected_at TEXT,
      FOREIGN KEY (process_id) REFERENCES work_processes(id),
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (inspector_id) REFERENCES users(id),
      FOREIGN KEY (inspection_report_file_id) REFERENCES files(id)
    );

    CREATE TABLE IF NOT EXISTS rectification_notices (
      id TEXT PRIMARY KEY,
      acceptance_id TEXT NOT NULL,
      issues_json TEXT,
      deadline TEXT,
      rectification_plan_file_id TEXT,
      rectification_plan_json TEXT,
      status TEXT CHECK (status IN ('pending', 'rectifying', 're-inspected')) DEFAULT 'pending',
      created_at TEXT,
      rectified_at TEXT,
      FOREIGN KEY (acceptance_id) REFERENCES acceptance_records(id),
      FOREIGN KEY (rectification_plan_file_id) REFERENCES files(id)
    );

    CREATE TABLE IF NOT EXISTS material_changes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      original_material TEXT NOT NULL,
      new_material TEXT NOT NULL,
      original_price REAL NOT NULL,
      new_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      price_difference INTEGER,
      difference_rate REAL,
      comparison_table_file_id TEXT,
      status TEXT CHECK (status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
      requires_approval INTEGER DEFAULT 0,
      reason TEXT,
      reject_reason TEXT,
      approved_by TEXT,
      submitted_at TEXT,
      reviewed_at TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (comparison_table_file_id) REFERENCES files(id),
      FOREIGN KEY (approved_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS payment_nodes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      process_id TEXT,
      process_name TEXT,
      amount INTEGER NOT NULL,
      status TEXT CHECK (status IN ('pending', 'confirmed', 'paid')) DEFAULT 'pending',
      confirmed_at TEXT,
      paid_at TEXT,
      voucher_file_id TEXT,
      created_at TEXT,
      remark TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (process_id) REFERENCES work_processes(id),
      FOREIGN KEY (voucher_file_id) REFERENCES files(id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      to_user_id TEXT NOT NULL,
      type TEXT,
      title TEXT NOT NULL,
      content TEXT,
      related_json TEXT,
      related_id_json TEXT,
      related_type TEXT,
      related_id TEXT,
      related_project_id TEXT,
      voucher_file_id TEXT,
      read INTEGER DEFAULT 0,
      created_at TEXT,
      urgent INTEGER DEFAULT 0,
      escalation_level INTEGER DEFAULT 0,
      FOREIGN KEY (to_user_id) REFERENCES users(id),
      FOREIGN KEY (voucher_file_id) REFERENCES files(id)
    );

    CREATE TABLE IF NOT EXISTS approval_tasks (
      id TEXT PRIMARY KEY,
      type TEXT CHECK (type IN ('material', 'design', 'payment', 'rectification')),
      title TEXT NOT NULL,
      target_id TEXT,
      project_id TEXT,
      project_name TEXT,
      applicant TEXT,
      submitted_at TEXT,
      deadline TEXT,
      status TEXT CHECK (status IN ('pending', 'approved', 'rejected', 'escalated')) DEFAULT 'pending',
      approver_id TEXT,
      escalation_level INTEGER DEFAULT 0,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (approver_id) REFERENCES users(id)
    );
  `);
}

export default db;
export {
  db,
  initDB,
  jsonParse,
  jsonStringify,
  parseUserRow,
  parseProjectRow,
  calculateBudgetByLevel,
  calculateProgressDeviation,
  calculateMaterialDifference,
  detectDesignConflicts,
  evaluateAcceptance,
  generateId,
};
