import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useUserStore } from "../../store/user";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  projectStatusLabel,
  projectStatusBadgeClass,
  messageTypeLabel,
  messageTypeColor,
  heritageLevelBadgeClass,
  heritageLevelLabel,
  isOverdue,
  getDaysFromNow,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { Project, Message, ApprovalTask } from "../../types";

const StatIcon = ({ type }: { type: string }) => {
  const icons: Record<string, JSX.Element> = {
    projects: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
    constructing: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
      </svg>
    ),
    budget: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    pending: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
  };
  return icons[type] || icons.projects;
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { currentUser } = useUserStore();
  const { projects, fetchProjects } = useProjectStore();
  const {
    getMessagesByUser,
    getApprovalsByApprover,
    unreadCount,
    pendingApprovalsCount,
    fetchApprovals,
    fetchMessages,
  } = useMessageStore();

  const [loading, setLoading] = useState(true);

  const userId = currentUser?.id || "";

  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    const loadData = async () => {
      try {
        await Promise.all([
          fetchProjects(),
          fetchApprovals(userId),
          fetchMessages({ userId }),
        ]);
      } catch (err) {
        console.error("加载数据失败:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadData();
    return () => {
      mounted = false;
    };
  }, [userId, fetchProjects, fetchApprovals, fetchMessages]);

  const stats = useMemo(() => {
    const totalProjects = projects.length;
    const constructingProjects = projects.filter(p => p.status === "constructing").length;
    const totalBudget = projects.reduce((sum, p) => sum + (p.budget?.estimatedBudget || 0), 0);
    const pendingCount = pendingApprovalsCount(userId) + unreadCount(userId);
    return { totalProjects, constructingProjects, totalBudget, pendingCount };
  }, [projects, pendingApprovalsCount, unreadCount, userId]);

  const userMessages = useMemo(() => getMessagesByUser(userId).slice(0, 8), [getMessagesByUser, userId]);
  const userApprovals = useMemo(() => getApprovalsByApprover(userId).slice(0, 6), [getApprovalsByApprover, userId]);

  const recentActivities = useMemo(() => {
    const activities: Array<{ time: string; type: string; content: string; projectName?: string }> = [];

    projects.forEach(p => {
      if (p.timeline) {
        p.timeline.forEach(t => {
          if (t.time && t.status === "done") {
            activities.push({
              time: t.time,
              type: "project",
              content: `${t.phase}完成`,
              projectName: p.name,
            });
          }
        });
      }
    });

    userMessages.forEach(m => {
      activities.push({
        time: m.createdAt,
        type: m.type,
        content: m.title,
      });
    });

    return activities
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .slice(0, 10);
  }, [projects, userMessages]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="flex flex-col items-center gap-4">
          <svg className="animate-spin w-10 h-10 text-gold-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="text-sm text-heritage-500 font-hei">正在加载工作台数据...</p>
        </div>
      </div>
    );
  }

  const statCards = [
    {
      key: "projects",
      label: "项目总数",
      value: stats.totalProjects,
      unit: "个",
      gradient: "from-heritage-500 to-heritage-700",
      iconBg: "bg-heritage-500/10",
      iconColor: "text-heritage-600",
    },
    {
      key: "constructing",
      label: "施工中项目",
      value: stats.constructingProjects,
      unit: "个",
      gradient: "from-jade-500 to-jade-700",
      iconBg: "bg-jade-500/10",
      iconColor: "text-jade-600",
    },
    {
      key: "budget",
      label: "预算总额",
      value: formatCurrency(stats.totalBudget).replace("¥", "").trim(),
      unit: "元",
      gradient: "from-gold-400 to-gold-600",
      iconBg: "bg-gold-400/10",
      iconColor: "text-gold-500",
    },
    {
      key: "pending",
      label: "待办事项",
      value: stats.pendingCount,
      unit: "项",
      gradient: "from-seal-red to-red-700",
      iconBg: "bg-seal-red/10",
      iconColor: "text-seal-red",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-song font-bold text-heritage-800 huiwen-line">
            工作台
          </h1>
          <p className="mt-2 text-sm text-heritage-500">
            欢迎回来，{currentUser?.name || "管理员"} · {formatDate(new Date())}
          </p>
        </div>
        <button
          onClick={() => navigate("/projects")}
          className="btn-primary"
        >
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            新建项目
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map(card => (
          <div
            key={card.key}
            className="card-heritage p-5 hover:shadow-hover transition-all duration-300 cursor-pointer group"
            onClick={() => {
              if (card.key === "projects" || card.key === "constructing") {
                navigate("/projects");
              }
            }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-heritage-500 font-medium">{card.label}</p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-song font-bold text-heritage-800 group-hover:scale-105 transition-transform">
                    {card.value}
                  </span>
                  <span className="text-sm text-heritage-500">{card.unit}</span>
                </div>
              </div>
              <div className={cn("p-3 rounded-lg", card.iconBg)}>
                <div className={card.iconColor}>
                  <StatIcon type={card.key} />
                </div>
              </div>
            </div>
            <div className={cn("mt-4 h-1 rounded-full bg-gradient-to-r opacity-60", card.gradient)} />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-heritage p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-song font-semibold text-heritage-800">
              活动时间线
            </h2>
            <span className="text-xs text-heritage-400">最近动态</span>
          </div>
          <div className="relative">
            <div className="absolute left-[11px] top-2 bottom-2 w-px bg-gradient-to-b from-gold-300 via-heritage-200 to-transparent" />
            <div className="space-y-4">
              {recentActivities.map((activity, idx) => (
                <div key={idx} className="relative pl-8">
                  <div className={cn(
                    "absolute left-0 top-1.5 w-5 h-5 rounded-full border-2 border-white shadow-sm flex items-center justify-center",
                    idx === 0 ? "bg-gold-400 ring-2 ring-gold-200" : "bg-heritage-300"
                  )}>
                    <div className={cn("w-2 h-2 rounded-full", idx === 0 ? "bg-white" : "bg-white")} />
                  </div>
                  <div className="bg-parchment-50 rounded-md p-3 border border-gold-100/60 hover:border-gold-200 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-heritage-700 leading-relaxed">
                        {activity.content}
                        {activity.projectName && (
                          <span className="ml-2 text-xs text-gold-600 font-medium">
                            「{activity.projectName}」
                          </span>
                        )}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-heritage-400">
                      {formatDateTime(activity.time)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-heritage p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-song font-semibold text-heritage-800">
                待办审批
              </h2>
              {userApprovals.length > 0 && (
                <span className="text-xs bg-seal-red text-white px-2 py-0.5 rounded-full">
                  {userApprovals.filter(a => a.status === "pending").length} 待处理
                </span>
              )}
            </div>
            <div className="space-y-3">
              {userApprovals.length === 0 ? (
                <div className="text-center py-8 text-heritage-400 text-sm">
                  暂无待办审批
                </div>
              ) : (
                userApprovals.map(approval => (
                  <ApprovalItem key={approval.id} approval={approval} />
                ))
              )}
            </div>
          </div>

          <div className="card-heritage p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-song font-semibold text-heritage-800">
                消息通知
              </h2>
              <button
                onClick={() => useMessageStore.getState().markAllRead(userId)}
                className="text-xs text-gold-600 hover:text-gold-700 font-medium"
              >
                全部已读
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {userMessages.length === 0 ? (
                <div className="text-center py-8 text-heritage-400 text-sm">
                  暂无消息
                </div>
              ) : (
                userMessages.map(message => (
                  <MessageItem key={message.id} message={message} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card-heritage p-5">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-song font-semibold text-heritage-800">
            项目概览
          </h2>
          <button
            onClick={() => navigate("/projects")}
            className="text-sm text-gold-600 hover:text-gold-700 font-medium flex items-center gap-1"
          >
            查看全部
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {projects.slice(0, 4).map(project => (
            <ProjectCard key={project.id} project={project} onClick={() => navigate(`/projects/${project.id}`)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ApprovalItem({ approval }: { approval: ApprovalTask }) {
  const overdueFlag = isOverdue(approval.deadline);
  const daysLeft = getDaysFromNow(approval.deadline);

  return (
    <div className={cn(
      "p-3 rounded-md border transition-colors",
      approval.status === "pending"
        ? "bg-gold-50/50 border-gold-200/50 hover:bg-gold-50"
        : approval.status === "escalated"
        ? "bg-red-50 border-red-200/60"
        : "bg-parchment-50 border-heritage-100"
    )}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-heritage-800 truncate">{approval.title}</p>
          <p className="mt-0.5 text-xs text-heritage-500 truncate">{approval.projectName}</p>
          <p className="mt-1 text-xs text-heritage-400">申请人：{approval.applicant}</p>
        </div>
        <span className={cn(
          "shrink-0 text-xs px-2 py-0.5 rounded-sm font-medium",
          approval.status === "pending" && "bg-gold-100 text-gold-700",
          approval.status === "escalated" && "bg-red-100 text-seal-red",
          approval.status === "approved" && "bg-jade-100 text-jade-700",
          approval.status === "rejected" && "bg-gray-100 text-gray-600",
        )}>
          {approval.status === "pending" && "待审批"}
          {approval.status === "escalated" && "已升级"}
          {approval.status === "approved" && "已通过"}
          {approval.status === "rejected" && "已驳回"}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs">
        <span className={overdueFlag ? "text-seal-red" : "text-heritage-400"}>
          {overdueFlag ? `已逾期${Math.abs(daysLeft)}天` : `剩余${daysLeft}天`}
        </span>
        <span className="text-heritage-300">·</span>
        <span className="text-heritage-400">{formatDate(approval.submittedAt)}</span>
      </div>
    </div>
  );
}

function MessageItem({ message }: { message: Message }) {
  return (
    <div className={cn(
      "p-3 rounded-md border cursor-pointer transition-all",
      message.read
        ? "bg-parchment-50 border-transparent hover:border-heritage-100"
        : "bg-white border-gold-200/50 hover:border-gold-300 shadow-sm"
    )}>
      <div className="flex items-start gap-3">
        {!message.read && (
          <span className="mt-1.5 w-2 h-2 rounded-full bg-seal-red shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("text-xs px-1.5 py-0.5 rounded-sm", messageTypeColor[message.type])}>
              {messageTypeLabel[message.type]}
            </span>
            {message.urgent && (
              <span className="text-xs text-seal-red font-medium">紧急</span>
            )}
            {message.escalationLevel && message.escalationLevel > 0 && (
              <span className="text-xs text-orange-600 font-medium">
                L{message.escalationLevel}升级
              </span>
            )}
          </div>
          <p className={cn(
            "mt-1 text-sm truncate",
            message.read ? "text-heritage-600" : "text-heritage-800 font-medium"
          )}>
            {message.title}
          </p>
          <p className="mt-1 text-xs text-heritage-400 truncate">{message.content}</p>
          <p className="mt-1 text-xs text-heritage-300">{formatDateTime(message.createdAt)}</p>
        </div>
      </div>
    </div>
  );
}

function ProjectCard({ project, onClick }: { project: Project; onClick: () => void }) {
  const budgetUsedPercent = project.budget?.estimatedBudget
    ? Math.min(100, Math.round((project.budget.budgetUsed / project.budget.estimatedBudget) * 100))
    : 0;

  return (
    <div
      onClick={onClick}
      className="card-heritage overflow-hidden cursor-pointer hover:shadow-hover transition-all duration-300 group"
    >
      <div className="aspect-[16/9] relative overflow-hidden bg-heritage-100">
        {project.coverImage ? (
          <img
            src={project.coverImage}
            alt={project.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-heritage-100 to-gold-100">
            <svg className="w-12 h-12 text-heritage-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
        )}
        <div className="absolute top-2 left-2">
          <span className={cn("badge-level", heritageLevelBadgeClass[project.heritageLevel])}>
            {heritageLevelLabel[project.heritageLevel]}
          </span>
        </div>
        <div className="absolute top-2 right-2">
          <span className={cn("text-xs px-2 py-0.5 rounded-sm font-medium", projectStatusBadgeClass[project.status])}>
            {projectStatusLabel[project.status]}
          </span>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-song font-semibold text-heritage-800 group-hover:text-gold-600 transition-colors line-clamp-1">
          {project.name}
        </h3>
        <p className="mt-1 text-xs text-heritage-500 line-clamp-1">{project.heritageName}</p>
        <p className="mt-1 text-xs text-heritage-400 flex items-center gap-1 line-clamp-1">
          <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          {project.heritageAddress}
        </p>
        {project.budget && project.budget.estimatedBudget > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-heritage-500">预算使用</span>
              <span className="text-heritage-700 font-medium">{budgetUsedPercent}%</span>
            </div>
            <div className="h-1.5 bg-heritage-100 rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  budgetUsedPercent > 80 ? "bg-seal-red" : budgetUsedPercent > 50 ? "bg-gold-400" : "bg-jade-500"
                )}
                style={{ width: `${budgetUsedPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
