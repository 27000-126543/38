import { useState, useMemo, useEffect } from "react";
import { useUserStore } from "../../store/user";
import { useMessageStore } from "../../store/message";
import {
  formatDate,
  formatDateTime,
  isOverdue,
  getDaysFromNow,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { ApprovalTask } from "../../types";

type ApprovalFilter = "all" | "pending" | "escalated" | "approved" | "rejected";
type ApprovalType = ApprovalTask["type"] | "all";

const TYPE_FILTERS: Array<{ value: ApprovalType; label: string }> = [
  { value: "all", label: "全部类型" },
  { value: "material", label: "材料变更" },
  { value: "design", label: "设计方案" },
  { value: "payment", label: "付款确认" },
  { value: "rectification", label: "整改复核" },
];

const STATUS_FILTERS: Array<{ value: ApprovalFilter; label: string }> = [
  { value: "all", label: "全部状态" },
  { value: "pending", label: "待审批" },
  { value: "escalated", label: "已升级" },
  { value: "approved", label: "已通过" },
  { value: "rejected", label: "已驳回" },
];

const TYPE_LABEL: Record<string, string> = {
  material: "材料变更",
  design: "设计方案",
  payment: "付款确认",
  rectification: "整改复核",
};

const TYPE_BADGE_COLOR: Record<string, string> = {
  material: "bg-orange-50 text-orange-700 border border-orange-200",
  design: "bg-heritage-50 text-heritage-700 border border-heritage-200",
  payment: "bg-gold-50 text-gold-700 border border-gold-200",
  rectification: "bg-red-50 text-seal-red border border-red-200",
};

export default function Approvals() {
  const { currentUser } = useUserStore();
  const { getApprovalsByApprover, resolveApproval, fetchApprovals, fetchApprovalStats } = useMessageStore();

  const [typeFilter, setTypeFilter] = useState<ApprovalType>("all");
  const [statusFilter, setStatusFilter] = useState<ApprovalFilter>("all");
  const [selectedApproval, setSelectedApproval] = useState<ApprovalTask | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [approvalComment, setApprovalComment] = useState("");
  const [rejectComment, setRejectComment] = useState("");
  const [loading, setLoading] = useState(true);

  const userId = currentUser?.id || "u-001";
  const allApprovals = useMemo(
    () => getApprovalsByApprover(userId),
    [getApprovalsByApprover, userId]
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        await fetchApprovals(userId);
        await fetchApprovalStats(userId);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [userId, fetchApprovals, fetchApprovalStats]);

  const filteredApprovals = useMemo(() => {
    return allApprovals.filter((a) => {
      if (typeFilter !== "all" && a.type !== typeFilter) return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      return true;
    });
  }, [allApprovals, typeFilter, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allApprovals.length };
    STATUS_FILTERS.forEach((f) => {
      if (f.value !== "all") {
        counts[f.value] = allApprovals.filter((a) => a.status === f.value).length;
      }
    });
    return counts;
  }, [allApprovals]);

  const handleOpenDetail = (approval: ApprovalTask) => {
    setSelectedApproval(approval);
    setApprovalComment("");
    setRejectComment("");
    setDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    setTimeout(() => setSelectedApproval(null), 300);
  };

  const handleApprove = async () => {
    if (!selectedApproval) return;
    await resolveApproval(selectedApproval.id, true);
    await fetchApprovals(userId);
    await fetchApprovalStats(userId);
    setDrawerOpen(false);
  };

  const handleReject = async () => {
    if (!selectedApproval || !rejectComment.trim()) return;
    await resolveApproval(selectedApproval.id, false, rejectComment);
    await fetchApprovals(userId);
    await fetchApprovalStats(userId);
    setDrawerOpen(false);
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <div className="w-12 h-12 mx-auto mb-3 border-4 border-gold-300 border-t-gold-600 rounded-full animate-spin" />
        <p>加载中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-song font-bold text-heritage-800 huiwen-line">
            审批中心
          </h1>
          <p className="mt-2 text-sm text-heritage-500">
            共 {allApprovals.length} 条审批，当前筛选 {filteredApprovals.length} 条
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            key: "pending",
            label: "待审批",
            count: statusCounts.pending || 0,
            color: "gold",
            gradient: "from-gold-400 to-gold-600",
          },
          {
            key: "escalated",
            label: "已升级",
            count: statusCounts.escalated || 0,
            color: "red",
            gradient: "from-seal-red to-red-700",
          },
          {
            key: "approved",
            label: "已通过",
            count: statusCounts.approved || 0,
            color: "jade",
            gradient: "from-jade-500 to-jade-700",
          },
          {
            key: "rejected",
            label: "已驳回",
            count: statusCounts.rejected || 0,
            color: "gray",
            gradient: "from-heritage-400 to-heritage-600",
          },
        ].map((stat) => (
          <div key={stat.key} className="card-heritage p-4 hover:shadow-hover transition-all">
            <div className="flex items-center justify-between">
              <p className="text-sm text-heritage-500 font-medium">{stat.label}</p>
              <div
                className={cn(
                  "w-2 h-8 rounded-full bg-gradient-to-b",
                  stat.gradient
                )}
              />
            </div>
            <p className="mt-2 text-3xl font-song font-bold text-heritage-800">
              {stat.count}
            </p>
          </div>
        ))}
      </div>

      <div className="card-heritage p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-heritage-500 shrink-0">审批类型：</span>
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setTypeFilter(filter.value)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                  typeFilter === filter.value
                    ? "bg-heritage-gradient text-white shadow-gold"
                    : "bg-parchment-100 text-heritage-600 hover:bg-heritage-50 border border-heritage-100"
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-heritage-500 shrink-0">审批状态：</span>
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              onClick={() => setStatusFilter(filter.value)}
              className={cn(
                "px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                statusFilter === filter.value
                  ? "bg-gold-gradient text-white shadow-gold"
                  : "bg-parchment-100 text-heritage-600 hover:bg-heritage-50 border border-heritage-100"
              )}
            >
              {filter.label}
              {filter.value !== "all" && (
                <span className="ml-1.5 text-xs opacity-75">
                  ({statusCounts[filter.value] || 0})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {filteredApprovals.length === 0 ? (
        <div className="card-heritage p-16 text-center">
          <svg className="w-16 h-16 mx-auto text-heritage-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          <p className="mt-4 text-heritage-500">暂无符合条件的审批任务</p>
          <button
            onClick={() => {
              setTypeFilter("all");
              setStatusFilter("all");
            }}
            className="mt-4 text-sm text-gold-600 hover:text-gold-700 font-medium"
          >
            清除筛选条件
          </button>
        </div>
      ) : (
        <div className="card-heritage overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-heritage-50/50 border-b border-gold-200/50">
                  <th className="text-left px-5 py-3 text-sm font-song font-semibold text-heritage-700">
                    类型
                  </th>
                  <th className="text-left px-5 py-3 text-sm font-song font-semibold text-heritage-700">
                    申请项目
                  </th>
                  <th className="text-left px-5 py-3 text-sm font-song font-semibold text-heritage-700">
                    申请人
                  </th>
                  <th className="text-left px-5 py-3 text-sm font-song font-semibold text-heritage-700">
                    提交时间
                  </th>
                  <th className="text-left px-5 py-3 text-sm font-song font-semibold text-heritage-700">
                    截止时间
                  </th>
                  <th className="text-left px-5 py-3 text-sm font-song font-semibold text-heritage-700">
                    状态
                  </th>
                  <th className="text-right px-5 py-3 text-sm font-song font-semibold text-heritage-700">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold-100">
                {filteredApprovals.map((approval) => (
                  <ApprovalRow
                    key={approval.id}
                    approval={approval}
                    onView={() => handleOpenDetail(approval)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {drawerOpen && selectedApproval && (
        <ApprovalDetailDrawer
          approval={selectedApproval}
          open={drawerOpen}
          onClose={handleCloseDrawer}
          approvalComment={approvalComment}
          setApprovalComment={setApprovalComment}
          rejectComment={rejectComment}
          setRejectComment={setRejectComment}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}

function ApprovalRow({
  approval,
  onView,
}: {
  approval: ApprovalTask;
  onView: () => void;
}) {
  const overdueFlag = isOverdue(approval.deadline);
  const daysLeft = getDaysFromNow(approval.deadline);

  return (
    <tr className="hover:bg-gold-50/30 transition-colors">
      <td className="px-5 py-4">
        <span className={cn("text-xs px-2 py-1 rounded-sm font-medium", TYPE_BADGE_COLOR[approval.type])}>
          {TYPE_LABEL[approval.type]}
        </span>
      </td>
      <td className="px-5 py-4">
        <div>
          <p className="text-sm font-medium text-heritage-800">{approval.title}</p>
          <p className="mt-0.5 text-xs text-heritage-500">{approval.projectName}</p>
        </div>
      </td>
      <td className="px-5 py-4">
        <span className="text-sm text-heritage-700">{approval.applicant}</span>
      </td>
      <td className="px-5 py-4">
        <span className="text-sm text-heritage-600">{formatDateTime(approval.submittedAt)}</span>
      </td>
      <td className="px-5 py-4">
        <div className="flex flex-col">
          <span className={cn("text-sm", overdueFlag ? "text-seal-red font-medium" : "text-heritage-600")}>
            {formatDate(approval.deadline)}
          </span>
          <span className={cn("text-xs mt-0.5", overdueFlag ? "text-seal-red" : "text-heritage-400")}>
            {overdueFlag ? `已逾期 ${Math.abs(daysLeft)} 天` : `剩余 ${daysLeft} 天`}
          </span>
        </div>
      </td>
      <td className="px-5 py-4">
        <div className="flex flex-col gap-1">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-sm w-fit",
              approval.status === "pending" && "bg-gold-100 text-gold-700",
              approval.status === "escalated" && "bg-red-100 text-seal-red",
              approval.status === "approved" && "bg-jade-100 text-jade-700",
              approval.status === "rejected" && "bg-gray-100 text-gray-600"
            )}
          >
            {approval.status === "pending" && "待审批"}
            {approval.status === "escalated" && "已升级"}
            {approval.status === "approved" && "已通过"}
            {approval.status === "rejected" && "已驳回"}
          </span>
          {approval.escalationLevel > 0 && (
            <span className="text-xs text-orange-600 font-medium">
              L{approval.escalationLevel} 升级
            </span>
          )}
        </div>
      </td>
      <td className="px-5 py-4 text-right">
        <button
          onClick={onView}
          className="text-sm text-gold-600 hover:text-gold-700 font-medium inline-flex items-center gap-1"
        >
          查看详情
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </td>
    </tr>
  );
}

interface DrawerProps {
  approval: ApprovalTask;
  open: boolean;
  onClose: () => void;
  approvalComment: string;
  setApprovalComment: (v: string) => void;
  rejectComment: string;
  setRejectComment: (v: string) => void;
  onApprove: () => void;
  onReject: () => void;
}

function ApprovalDetailDrawer({
  approval,
  open,
  onClose,
  approvalComment,
  setApprovalComment,
  rejectComment,
  setRejectComment,
  onApprove,
  onReject,
}: DrawerProps) {
  const overdueFlag = isOverdue(approval.deadline);
  const daysLeft = getDaysFromNow(approval.deadline);
  const [activeTab, setActiveTab] = useState<"approve" | "reject">("approve");

  const isActionable = approval.status === "pending" || approval.status === "escalated";

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 bg-heritage-900/40 backdrop-blur-sm z-40 transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
      />
      <div
        className={cn(
          "fixed right-0 top-0 h-full w-full max-w-xl z-50 transition-transform duration-300 ease-out flex flex-col",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="bg-parchment-50 h-full shadow-2xl flex flex-col">
          <header className="px-6 py-4 border-b border-gold-200/50 bg-white flex items-center justify-between shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <span className={cn("text-xs px-2 py-1 rounded-sm font-medium", TYPE_BADGE_COLOR[approval.type])}>
                  {TYPE_LABEL[approval.type]}
                </span>
                <span
                  className={cn(
                    "text-xs font-medium px-2 py-1 rounded-sm",
                    approval.status === "pending" && "bg-gold-100 text-gold-700",
                    approval.status === "escalated" && "bg-red-100 text-seal-red",
                    approval.status === "approved" && "bg-jade-100 text-jade-700",
                    approval.status === "rejected" && "bg-gray-100 text-gray-600"
                  )}
                >
                  {approval.status === "pending" && "待审批"}
                  {approval.status === "escalated" && "已升级"}
                  {approval.status === "approved" && "已通过"}
                  {approval.status === "rejected" && "已驳回"}
                </span>
                {approval.escalationLevel > 0 && (
                  <span className="text-xs text-orange-600 font-medium">
                    L{approval.escalationLevel}
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-lg font-song font-bold text-heritage-800">
                {approval.title}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-md hover:bg-heritage-50 text-heritage-500 hover:text-heritage-700 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <div className="card-heritage p-5 space-y-4">
              <h3 className="text-sm font-song font-semibold text-heritage-800 flex items-center gap-2">
                <svg className="w-4 h-4 text-heritage-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                审批信息
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-heritage-500">所属项目</span>
                  <p className="mt-1 text-heritage-800 font-medium">{approval.projectName}</p>
                </div>
                <div>
                  <span className="text-heritage-500">申请人</span>
                  <p className="mt-1 text-heritage-800 font-medium">{approval.applicant}</p>
                </div>
                <div>
                  <span className="text-heritage-500">提交时间</span>
                  <p className="mt-1 text-heritage-700">{formatDateTime(approval.submittedAt)}</p>
                </div>
                <div>
                  <span className="text-heritage-500">截止时间</span>
                  <p className={cn("mt-1 font-medium", overdueFlag ? "text-seal-red" : "text-heritage-700")}>
                    {formatDate(approval.deadline)}
                    <span className={cn("ml-2 text-xs", overdueFlag ? "text-seal-red" : "text-heritage-400")}>
                      ({overdueFlag ? `已逾期 ${Math.abs(daysLeft)} 天` : `剩余 ${daysLeft} 天`})
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {isActionable && (
              <div className="card-heritage p-5">
                <h3 className="text-sm font-song font-semibold text-heritage-800 mb-4 flex items-center gap-2">
                  <svg className="w-4 h-4 text-heritage-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  审批操作
                </h3>

                <div className="flex gap-2 mb-4">
                  <button
                    onClick={() => setActiveTab("approve")}
                    className={cn(
                      "flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all",
                      activeTab === "approve"
                        ? "bg-seal-green text-white shadow-sm"
                        : "bg-parchment-100 text-heritage-600 hover:bg-heritage-50 border border-heritage-100"
                    )}
                  >
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      通过
                    </span>
                  </button>
                  <button
                    onClick={() => setActiveTab("reject")}
                    className={cn(
                      "flex-1 px-4 py-2 rounded-md text-sm font-medium transition-all",
                      activeTab === "reject"
                        ? "bg-seal-red text-white shadow-sm"
                        : "bg-parchment-100 text-heritage-600 hover:bg-heritage-50 border border-heritage-100"
                    )}
                  >
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      驳回
                    </span>
                  </button>
                </div>

                {activeTab === "approve" ? (
                  <div className="space-y-3">
                    <label className="label-text">审批意见（可选）</label>
                    <textarea
                      value={approvalComment}
                      onChange={(e) => setApprovalComment(e.target.value)}
                      placeholder="请输入审批意见..."
                      rows={3}
                      className="input-field resize-none"
                    />
                    <button
                      onClick={onApprove}
                      className="btn-success w-full flex items-center justify-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      确认通过
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="label-text">
                      驳回理由 <span className="text-seal-red">*</span>
                    </label>
                    <textarea
                      value={rejectComment}
                      onChange={(e) => setRejectComment(e.target.value)}
                      placeholder="请输入驳回理由..."
                      rows={3}
                      className="input-field resize-none"
                    />
                    <button
                      onClick={onReject}
                      disabled={!rejectComment.trim()}
                      className={cn(
                        "btn-danger w-full flex items-center justify-center gap-2",
                        !rejectComment.trim() && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      确认驳回
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {!isActionable && (
            <footer className="px-6 py-4 border-t border-gold-200/50 bg-white shrink-0">
              <button
                onClick={onClose}
                className="btn-secondary w-full"
              >
                关闭
              </button>
            </footer>
          )}
        </div>
      </div>
    </>
  );
}
