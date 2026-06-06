import express from "express";
import cors from "cors";
import db, { initDB, jsonParse, jsonStringify, generateId } from "./db.js";
import { runSeed } from "./seed.js";

import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import projectsRouter from "./routes/projects.js";
import designRouter from "./routes/design.js";
import processesRouter from "./routes/processes.js";
import dailyRouter from "./routes/daily.js";
import progressRouter from "./routes/progress.js";
import acceptanceRouter from "./routes/acceptance.js";
import materialRouter from "./routes/material.js";
import paymentRouter from "./routes/payment.js";
import messagesRouter from "./routes/messages.js";
import approvalsRouter from "./routes/approvals.js";

initDB();
runSeed(db);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (req, res) => {
  res.json({
    code: 0,
    data: {
      status: "ok",
      time: new Date().toISOString(),
    },
    msg: "ok",
  });
});

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/projects", projectsRouter);
app.use("/api", designRouter);
app.use("/api", processesRouter);
app.use("/api", dailyRouter);
app.use("/api", progressRouter);
app.use("/api", acceptanceRouter);
app.use("/api", materialRouter);
app.use("/api", paymentRouter);
app.use("/api", messagesRouter);
app.use("/api", approvalsRouter);

app.use((req, res) => {
  res.status(404).json({ code: 404, data: null, msg: "接口不存在" });
});

app.use((err, req, res, next) => {
  console.error("[API Error]", err);
  res.status(500).json({ code: 500, data: null, msg: err.message || "服务器内部错误" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[server] API 服务已启动: http://localhost:${PORT}`);
});

export default app;
