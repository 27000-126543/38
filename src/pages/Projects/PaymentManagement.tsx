import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import {
  ArrowLeft,
  Wallet,
  CreditCard,
  CheckCircle2,
  Clock,
  Eye,
  Send,
  AlertCircle,
  FileText,
  User,
  TrendingUp,
  PieChart as PieChartIcon,
  ListChecks,
  RefreshCw,
  Building2,
  ChevronRight,
  Banknote,
  Receipt,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  paymentStatusLabel,
  userRoleLabel,
  acceptanceResultLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import FileUpload, { type UploadedFile } from "../../components/ui/FileUpload";
import StatusBadge from "../../components/ui/StatusBadge";
import StatCard from "../../components/ui/StatCard";
import type { PaymentNode, WorkProcess, FileData } from "../../types";

function uploadedToFileData(uf: UploadedFile): FileData {
  return {
    id: uf.id,
    name: uf.name,
    url: "#",
    size: uf.size,
    type: uf.file.type,
    uploadedAt: new Date().toISOString(),
  };
}

export default function PaymentManagement() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const processes = useProjectStore((s) =>
    s.getProcessesByProjectId(projectId || "")
  );
  const payments = useProjectStore((s) =>
    s.getPaymentsByProjectId(projectId || "")
  );
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchProcesses = useProjectStore((s) => s.fetchProcesses);
  const fetchPayments = useProjectStore((s) => s.fetchPayments);
  const fetchFinanceOverview = useProjectStore((s) => s.fetchFinanceOverview);
  const createPaymentNode = useProjectStore((s) => s.createPaymentNode);
  const confirmPayment = useProjectStore((s) => s.confirmPayment);
  const markPaymentPaid = useProjectStore((s) => s.markPaymentPaid);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const addApproval = useMessageStore((s) => s.addApproval);
  const currentUser = useUserStore((s) => s.currentUser);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!projectId) return;
      setLoading(true);
      try {
        await Promise.all([
          fetchProject(projectId),
          fetchPayments(projectId),
          fetchFinanceOverview(projectId),
          fetchProcesses(projectId),
        ]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [projectId, fetchProject, fetchPayments, fetchFinanceOverview, fetchProcesses]);

  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(
    payments.find((p) => p.status === "pending")?.id ||
      payments.find((p) => p.status === "confirmed")?.id ||
      payments[0]?.id ||
      null
  );
  const [voucherFiles, setVoucherFiles] = useState<UploadedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showVoucherModal, setShowVoucherModal] = useState(false);

  const stats = useMemo(() => {
    const totalPaid = payments
      .filter((p) => p.status === "paid")
      .reduce((sum, p) => sum + p.amount, 0);
    const totalPending = payments
      .filter((p) => p.status === "pending" || p.status === "confirmed")
      .reduce((sum, p) => sum + p.amount, 0);
    const totalAll = payments.reduce((sum, p) => sum + p.amount, 0);
    const estimatedBudget = project?.budget?.estimatedBudget || 0;
    const usageRate =
      estimatedBudget > 0
        ? Math.round((totalPaid / estimatedBudget) * 10000) / 100
        : 0;
    return { totalPaid, totalPending, totalAll, estimatedBudget, usageRate };
  }, [payments, project]);

  const qualifiedProcessesWithoutPayment = useMemo(() => {
    return processes.filter((p) => {
      const hasPayment = payments.some((pay) => pay.processId === p.id);
      return (
        !hasPayment &&
        p.acceptance?.result === "qualified" &&
        p.paymentAmount !== undefined &&
        p.paymentAmount > 0
      );
    });
  }, [processes, payments]);

  const budgetOption = useMemo(() => {
    const used = stats.totalPaid;
    const remaining = Math.max(
      0,
      (project?.budget?.estimatedBudget || 0) - used
    );
    return {
      tooltip: {
        trigger: "item",
        formatter: "{b}: ¥{c} ({d}%)",
      },
      legend: {
        show: false,
      },
      series: [
        {
          name: "预算使用",
          type: "pie",
          radius: ["55%", "80%"],
          center: ["50%", "50%"],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 6,
            borderColor: "#FDF8F0",
            borderWidth: 3,
          },
          label: {
            show: false,
          },
          emphasis: {
            label: {
              show: false,
            },
          },
          data: [
            {
              value: used,
              name: "已支付",
              itemStyle: { color: "#8B4513" },
            },
            {
              value: remaining,
              name: "剩余预算",
              itemStyle: { color: "#EAD2A9" },
            },
          ],
        },
      ],
      graphic: [
        {
          type: "text",
          left: "center",
          top: "42%",
          style: {
            text: `${stats.usageRate}%`,
            textAlign: "center",
            fill: "#3E2723",
            fontSize: 28,
            fontWeight: 900,
            fontFamily: "Noto Serif SC",
          },
        },
        {
          type: "text",
          left: "center",
          top: "58%",
          style: {
            text: "预算使用率",
            textAlign: "center",
            fill: "#8B4513",
            fontSize: 12,
            fontFamily: "Noto Serif SC",
          },
        },
      ],
    };
  }, [stats, project]);

  const paymentBreakdownOption = useMemo(() => {
    const paid = payments.filter((p) => p.status === "paid");
    const processMap: Record<string, number> = {};
    paid.forEach((p) => {
      processMap[p.processName] =
        (processMap[p.processName] || 0) + p.amount;
    });
    const entries = Object.entries(processMap);
    if (entries.length === 0) {
      return null;
    }
    const colors = ["#8B4513", "#DAA520", "#2F4F4F", "#C99350", "#DDB67B"];
    return {
      tooltip: {
        trigger: "item",
        formatter: "{b}: ¥{c} ({d}%)",
      },
      legend: {
        bottom: 0,
        left: "center",
        textStyle: { color: "#52280D", fontSize: 11 },
      },
      color: colors,
      series: [
        {
          name: "支付明细",
          type: "pie",
          radius: ["40%", "65%"],
          center: ["50%", "45%"],
          itemStyle: {
            borderRadius: 4,
            borderColor: "#FDF8F0",
            borderWidth: 2,
          },
          label: {
            show: true,
            formatter: "{d}%",
            color: "#3E2723",
            fontSize: 10,
          },
          data: entries.map(([name, value]) => ({
            value,
            name: name.length > 8 ? name.slice(0, 8) + "..." : name,
          })),
        },
      ],
    };
  }, [payments]);

  const handleGeneratePayment = async (process: WorkProcess) => {
    if (!project) return;
    await createPaymentNode(
      project.id,
      process.id,
      process.name,
      process.paymentAmount || 0
    );
    await fetchPayments(projectId || "");
    if (currentUser) {
      pushMessage({
        toUserId: project.participants.culturalUnitId || currentUser.id,
        type: "payment",
        title: `付款待确认：${process.name}`,
        content: `工序「${process.name}」验收合格，已生成付款节点 ${formatCurrency(
          process.paymentAmount || 0
        )}，请文保单位确认。`,
        relatedId: {
          type: "payment",
          id: "",
          projectId: project.id,
        },
      });
      addApproval({
        type: "payment",
        title: `付款确认：${process.name}`,
        targetId: "",
        projectId: project.id,
        projectName: project.name,
        applicant: currentUser.name,
        submittedAt: new Date().toISOString(),
        deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
        approverId: project.participants.culturalUnitId || currentUser.id,
      });
    }
  };

  const handleConfirmPayment = async (payment: PaymentNode) => {
    if (!currentUser) return;
    await confirmPayment(payment.id, currentUser.id);
    await fetchPayments(projectId || "");
    pushMessage({
      toUserId: project?.participants.financeId || currentUser.id,
      type: "payment",
      title: `付款已确认：${payment.processName}`,
      content: `文保单位已确认工序「${payment.processName}」付款 ${formatCurrency(
        payment.amount
      )}，请财务安排支付。`,
      relatedId: {
        type: "payment",
        id: payment.id,
        projectId: payment.projectId,
      },
    });
  };

  const handleMarkPaid = async () => {
    if (!selectedPaymentId || !currentUser) return;
    setSubmitting(true);
    try {
      const voucher = voucherFiles[0]
        ? uploadedToFileData(voucherFiles[0])
        : undefined;
      await markPaymentPaid(selectedPaymentId, voucher);
      await fetchPayments(projectId || "");
      const payment = payments.find((p) => p.id === selectedPaymentId);
      if (payment) {
        pushMessage({
          toUserId: project?.participants.constructionTeamId || currentUser.id,
          type: "payment",
          title: `工程款已支付：${payment.processName}`,
          content: `工序「${payment.processName}」工程款 ${formatCurrency(
            payment.amount
          )} 已支付，请查收。`,
          relatedId: {
            type: "payment",
            id: payment.id,
            projectId: payment.projectId,
          },
          voucher,
        });
      }
      setVoucherFiles([]);
      setShowVoucherModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPayment = payments.find((p) => p.id === selectedPaymentId);

  if (loading) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <div className="w-12 h-12 mx-auto mb-3 border-4 border-gold-300 border-t-gold-600 rounded-full animate-spin" />
        <p>加载中...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <AlertCircle className="w-12 h-12 mx-auto mb-3" />
        <p>未找到该项目</p>
      </div>
    );
  }

  const canConfirm =
    currentUser?.role === "cultural" || currentUser?.role === "supervision";
  const canPay = currentUser?.role === "finance";

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-md hover:bg-heritage-50 text-heritage-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-song font-bold text-heritage-800">
              付款管理
            </h1>
            <p className="text-sm text-heritage-500 mt-0.5">{project.name}</p>
          </div>
        </div>
        <StatusBadge
          status="info"
          label={`共 ${payments.length} 笔付款节点`}
          showIcon={false}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          title="预估总预算"
          value={project.budget?.estimatedBudget || 0}
          icon={Wallet}
          prefix="¥"
          variant="heritage"
          decimals={0}
        />
        <StatCard
          title="已支付金额"
          value={stats.totalPaid}
          icon={CheckCircle2}
          prefix="¥"
          variant="jade"
          decimals={0}
        />
        <StatCard
          title="待支付金额"
          value={stats.totalPending}
          icon={Clock}
          prefix="¥"
          variant="gold"
          decimals={0}
        />
        <StatCard
          title="预算使用率"
          value={stats.usageRate}
          icon={TrendingUp}
          suffix="%"
          variant="parchment"
          decimals={1}
          trend={stats.usageRate > 80 ? 5 : -2}
        />
      </div>

      {qualifiedProcessesWithoutPayment.length > 0 && (
        <div className="card-heritage p-5 bg-gold-50/40 border-gold-300">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-gold-100 flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5 text-gold-600" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-song font-semibold text-heritage-800">
                  待生成付款节点
                </h3>
                <span className="px-2 py-0.5 text-xs bg-gold-100 text-gold-700 rounded border border-gold-300">
                  {qualifiedProcessesWithoutPayment.length} 项
                </span>
              </div>
              <p className="text-sm text-heritage-500 mb-3">
                以下工序已通过验收，可匹配生成对应付款节点
              </p>
              <div className="space-y-2">
                {qualifiedProcessesWithoutPayment.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 bg-white rounded-md border border-gold-200/60"
                  >
                    <div className="flex items-center gap-2">
                      <ListChecks className="w-4 h-4 text-seal-green" />
                      <div>
                        <p className="text-sm font-medium text-heritage-800">
                          {p.name}
                        </p>
                        <p className="text-xs text-heritage-400">
                          验收状态：
                          {acceptanceResultLabel[p.acceptance?.result || "pending"]}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-song font-bold text-heritage-700">
                        {formatCurrency(p.paymentAmount || 0)}
                      </span>
                      <button
                        onClick={() => handleGeneratePayment(p)}
                        className="btn-primary text-sm py-1.5 px-3 flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        生成付款
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <Receipt className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">
                付款节点列表
              </h2>
            </div>

            {payments.length === 0 ? (
              <div className="py-12 text-center">
                <CreditCard className="w-14 h-14 mx-auto text-heritage-200 mb-3" />
                <p className="text-heritage-500">暂无付款节点</p>
                <p className="text-sm text-heritage-400 mt-1">
                  工序验收合格后将自动生成付款节点
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {payments.map((pay, idx) => {
                  const statusConfig = {
                    pending: {
                      badge: "reviewing" as const,
                      label: paymentStatusLabel.pending,
                    },
                    confirmed: {
                      badge: "in_progress" as const,
                      label: paymentStatusLabel.confirmed,
                    },
                    paid: {
                      badge: "approved" as const,
                      label: paymentStatusLabel.paid,
                    },
                  };
                  const cfg = statusConfig[pay.status];
                  return (
                    <button
                      key={pay.id}
                      onClick={() => setSelectedPaymentId(pay.id)}
                      className={cn(
                        "w-full text-left p-4 rounded-md border transition-all flex items-center justify-between gap-4",
                        selectedPaymentId === pay.id
                          ? "bg-gold-50 border-gold-300 shadow-sm"
                          : "bg-white border-gold-100/50 hover:bg-parchment-100 hover:border-heritage-200"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "w-10 h-10 rounded-md flex items-center justify-center shrink-0",
                            pay.status === "paid"
                              ? "bg-jade-100"
                              : pay.status === "confirmed"
                              ? "bg-gold-100"
                              : "bg-heritage-100"
                          )}
                        >
                          {pay.status === "paid" ? (
                            <CheckCircle2 className="w-5 h-5 text-seal-green" />
                          ) : pay.status === "confirmed" ? (
                            <Banknote className="w-5 h-5 text-gold-600" />
                          ) : (
                            <Clock className="w-5 h-5 text-heritage-500" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-heritage-400">
                              #{idx + 1}
                            </span>
                            <p className="text-sm font-medium text-heritage-800">
                              {pay.processName}
                            </p>
                          </div>
                          <p className="text-xs text-heritage-400 mt-0.5">
                            创建时间：{formatDate(pay.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-song font-bold text-heritage-800 text-lg">
                            {formatCurrency(pay.amount)}
                          </p>
                          <StatusBadge
                            status={cfg.badge}
                            size="sm"
                            label={cfg.label}
                            showIcon={false}
                          />
                        </div>
                        <ChevronRight className="w-4 h-4 text-heritage-300 shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-4 huiwen-line">
              <PieChartIcon className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">
                预算使用率
              </h2>
            </div>
            <div className="h-56">
              <ReactECharts option={budgetOption} style={{ height: "100%" }} />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <div className="p-2.5 bg-green-50 rounded-md border border-jade-200/60 text-center">
                <p className="text-xs text-heritage-400">已支付</p>
                <p className="text-sm font-song font-bold text-seal-green">
                  {formatCurrency(stats.totalPaid)}
                </p>
              </div>
              <div className="p-2.5 bg-parchment-100 rounded-md border border-heritage-200/60 text-center">
                <p className="text-xs text-heritage-400">剩余</p>
                <p className="text-sm font-song font-bold text-heritage-700">
                  {formatCurrency(
                    Math.max(
                      0,
                      (project.budget?.estimatedBudget || 0) - stats.totalPaid
                    )
                  )}
                </p>
              </div>
            </div>
          </div>

          {paymentBreakdownOption && (
            <div className="card-heritage p-6">
              <div className="flex items-center gap-2 mb-4 huiwen-line">
                <Building2 className="w-5 h-5 text-gold-500" />
                <h2 className="text-sm font-song font-semibold text-heritage-700">
                  支付构成
                </h2>
              </div>
              <div className="h-52">
                <ReactECharts
                  option={paymentBreakdownOption}
                  style={{ height: "100%" }}
                />
              </div>
            </div>
          )}

          {selectedPayment && (
            <div className="card-heritage p-6 sticky top-6">
              <div className="flex items-center gap-2 mb-4 huiwen-line">
                <FileText className="w-5 h-5 text-gold-500" />
                <h2 className="text-lg font-song font-semibold text-heritage-700">
                  付款详情
                </h2>
              </div>

              <div className="space-y-3">
                <div className="p-4 bg-parchment-100 rounded-md text-center">
                  <p className="text-xs text-heritage-400 mb-1">支付金额</p>
                  <p className="text-2xl font-song font-black text-heritage-800">
                    {formatCurrency(selectedPayment.amount)}
                  </p>
                  <StatusBadge
                    status={
                      selectedPayment.status === "paid"
                        ? "approved"
                        : selectedPayment.status === "confirmed"
                        ? "in_progress"
                        : "reviewing"
                    }
                    label={paymentStatusLabel[selectedPayment.status]}
                    className="mt-2"
                  />
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-heritage-400">对应工序</span>
                    <span className="text-heritage-700 font-medium">
                      {selectedPayment.processName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-heritage-400">单据编号</span>
                    <span className="text-heritage-700 font-mono text-xs">
                      {selectedPayment.id.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-heritage-400">创建时间</span>
                    <span className="text-heritage-700">
                      {formatDateTime(selectedPayment.createdAt)}
                    </span>
                  </div>
                  {selectedPayment.confirmedAt && (
                    <div className="flex justify-between">
                      <span className="text-heritage-400">确认时间</span>
                      <span className="text-heritage-700">
                        {formatDateTime(selectedPayment.confirmedAt)}
                      </span>
                    </div>
                  )}
                  {selectedPayment.paidAt && (
                    <div className="flex justify-between">
                      <span className="text-heritage-400">支付时间</span>
                      <span className="text-heritage-700">
                        {formatDateTime(selectedPayment.paidAt)}
                      </span>
                    </div>
                  )}
                </div>

                {selectedPayment.voucher && (
                  <div className="p-3 bg-jade-50 rounded-md border border-jade-200/60">
                    <div className="flex items-center gap-2 text-sm">
                      <FileText className="w-4 h-4 text-seal-green shrink-0" />
                      <span className="text-heritage-600">付款凭证：</span>
                      <button className="text-seal-green hover:underline flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" />
                        {selectedPayment.voucher.name}
                      </button>
                    </div>
                  </div>
                )}

                {selectedPayment.status === "pending" && canConfirm && (
                  <button
                    onClick={() => handleConfirmPayment(selectedPayment)}
                    className="btn-primary w-full flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    文保确认
                  </button>
                )}

                {selectedPayment.status === "confirmed" && canPay && (
                  <button
                    onClick={() => {
                      setSelectedPaymentId(selectedPayment.id);
                      setShowVoucherModal(true);
                    }}
                    className="btn-success w-full flex items-center justify-center gap-2"
                  >
                    <Banknote className="w-4 h-4" />
                    标记已支付
                  </button>
                )}

                {selectedPayment.remark && (
                  <div className="pt-3 border-t border-gold-200/50">
                    <p className="text-xs text-heritage-400 mb-1">备注</p>
                    <p className="text-sm text-heritage-600">
                      {selectedPayment.remark}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {showVoucherModal && (
        <div className="fixed inset-0 bg-heritage-900/50 flex items-center justify-center z-50">
          <div className="card-heritage w-full max-w-lg p-6 mx-4">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-song font-semibold text-heritage-800">
                标记已支付
              </h3>
              <button
                onClick={() => setShowVoucherModal(false)}
                className="p-1 rounded hover:bg-heritage-50 text-heritage-500"
              >
                <Eye className="w-5 h-5" />
              </button>
            </div>

            {selectedPayment && (
              <div className="p-4 bg-parchment-100 rounded-md mb-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-heritage-400">工序</p>
                  <p className="text-sm font-medium text-heritage-800">
                    {selectedPayment.processName}
                  </p>
                </div>
                <p className="text-xl font-song font-bold text-heritage-800">
                  {formatCurrency(selectedPayment.amount)}
                </p>
              </div>
            )}

            <div className="mb-5">
              <label className="label-text">上传付款凭证</label>
              <FileUpload
                files={voucherFiles}
                onChange={setVoucherFiles}
                maxFiles={1}
                accept=".pdf,.jpg,.jpeg,.png"
                hint="上传付款回单、银行凭证等，支持 PDF / 图片"
              />
            </div>

            {currentUser && (
              <div className="p-3 bg-parchment-100 rounded-md flex items-center gap-2 mb-5">
                <User className="w-4 h-4 text-heritage-500 shrink-0" />
                <div className="text-sm">
                  <p className="text-heritage-700 font-medium">
                    {currentUser.name}
                  </p>
                  <p className="text-xs text-heritage-400">
                    {userRoleLabel[currentUser.role]}
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-gold-200/50">
              <button
                onClick={() => setShowVoucherModal(false)}
                className="btn-secondary"
              >
                取消
              </button>
              <button
                onClick={handleMarkPaid}
                disabled={submitting}
                className={cn(
                  "btn-success flex items-center gap-2",
                  submitting && "opacity-50 cursor-not-allowed"
                )}
              >
                <Send className="w-4 h-4" />
                {submitting ? "提交中..." : "确认支付"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
