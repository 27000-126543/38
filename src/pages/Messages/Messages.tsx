import { useState, useMemo, useEffect } from "react";
import { useUserStore } from "../../store/user";
import { useMessageStore } from "../../store/message";
import {
  formatDateTime,
  messageTypeLabel,
  messageTypeColor,
  formatFileSize,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { Message, MessageType } from "../../types";

const CATEGORY_LIST: Array<{ value: MessageType | "all"; label: string; icon: JSX.Element }> = [
  {
    value: "all",
    label: "全部消息",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
      </svg>
    ),
  },
  {
    value: "approval",
    label: "审批通知",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    value: "acceptance",
    label: "验收通知",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
  },
  {
    value: "warning",
    label: "进度预警",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
  },
  {
    value: "payment",
    label: "付款通知",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    value: "design",
    label: "设计通知",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
      </svg>
    ),
  },
  {
    value: "material",
    label: "材料变更",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    ),
  },
  {
    value: "system",
    label: "系统通知",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
];

export default function Messages() {
  const { currentUser } = useUserStore();
  const { getMessagesByUser, markMessageRead, markAllRead, fetchMessages, fetchUnreadCount } = useMessageStore();

  const [activeCategory, setActiveCategory] = useState<MessageType | "all">("all");
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);

  const userId = currentUser?.id || "u-001";
  const allMessages = useMemo(() => getMessagesByUser(userId), [getMessagesByUser, userId]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        await fetchMessages({ userId });
        await fetchUnreadCount(userId);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [userId, fetchMessages, fetchUnreadCount]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allMessages.length };
    CATEGORY_LIST.forEach((cat) => {
      if (cat.value !== "all") {
        counts[cat.value] = allMessages.filter((m) => m.type === cat.value).length;
      }
    });
    return counts;
  }, [allMessages]);

  const unreadCounts = useMemo(() => {
    const counts: Record<string, number> = { all: allMessages.filter((m) => !m.read).length };
    CATEGORY_LIST.forEach((cat) => {
      if (cat.value !== "all") {
        counts[cat.value] = allMessages.filter((m) => m.type === cat.value && !m.read).length;
      }
    });
    return counts;
  }, [allMessages]);

  const filteredMessages = useMemo(() => {
    if (activeCategory === "all") return allMessages;
    return allMessages.filter((m) => m.type === activeCategory);
  }, [allMessages, activeCategory]);

  const handleSelectMessage = async (message: Message) => {
    if (!message.read) {
      await markMessageRead(message.id);
    }
    setSelectedMessage(message);
  };

  const handleDownloadVoucher = (file: { name: string; url: string }) => {
    const link = document.createElement("a");
    link.href = file.url;
    link.download = file.name;
    link.target = "_blank";
    link.click();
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
    <div className="h-full flex gap-5">
      <aside className="w-60 shrink-0 card-heritage p-4 h-full overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-song font-semibold text-heritage-800">消息分类</h2>
          {unreadCounts.all > 0 && (
            <span className="text-xs bg-seal-red text-white px-2 py-0.5 rounded-full">
              {unreadCounts.all}
            </span>
          )}
        </div>
        <nav className="space-y-1">
          {CATEGORY_LIST.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setActiveCategory(cat.value)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-md transition-all text-left",
                activeCategory === cat.value
                  ? "bg-heritage-gradient text-white shadow-gold"
                  : "text-heritage-600 hover:bg-heritage-50 border border-transparent hover:border-heritage-100"
              )}
            >
              <span className={activeCategory === cat.value ? "text-gold-300" : "text-heritage-400"}>
                {cat.icon}
              </span>
              <span className="flex-1 text-sm font-medium">{cat.label}</span>
              {unreadCounts[cat.value] > 0 && (
                <span
                  className={cn(
                    "text-xs px-1.5 py-0.5 rounded-full",
                    activeCategory === cat.value
                      ? "bg-white/20 text-white"
                      : "bg-seal-red text-white"
                  )}
                >
                  {unreadCounts[cat.value]}
                </span>
              )}
              <span
                className={cn(
                  "text-xs",
                  activeCategory === cat.value ? "text-gold-300/70" : "text-heritage-300"
                )}
              >
                {categoryCounts[cat.value] || 0}
              </span>
            </button>
          ))}
        </nav>
        <div className="mt-6 pt-4 border-t border-gold-200/50">
          <button
            onClick={async () => {
              await markAllRead(userId);
              await fetchUnreadCount(userId);
            }}
            className="w-full text-sm text-gold-600 hover:text-gold-700 font-medium py-2 px-3 rounded-md hover:bg-gold-50 transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            全部标为已读
          </button>
        </div>
      </aside>

      <section className="flex-1 card-heritage h-full flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-gold-200/50 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-song font-bold text-heritage-800 huiwen-line">
              {CATEGORY_LIST.find((c) => c.value === activeCategory)?.label || "消息中心"}
            </h1>
            <p className="mt-1 text-sm text-heritage-500">
              共 {filteredMessages.length} 条消息
            </p>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          <div className="w-[420px] shrink-0 border-r border-gold-200/50 overflow-y-auto">
            {filteredMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full py-16 text-heritage-400">
                <svg className="w-16 h-16 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                </svg>
                <p className="text-sm">暂无消息</p>
              </div>
            ) : (
              <ul className="divide-y divide-gold-100">
                {filteredMessages.map((message) => (
                  <li
                    key={message.id}
                    onClick={() => handleSelectMessage(message)}
                    className={cn(
                      "p-4 cursor-pointer transition-all",
                      selectedMessage?.id === message.id
                        ? "bg-gold-50/70"
                        : message.read
                        ? "hover:bg-parchment-100"
                        : "bg-white hover:bg-gold-50/40"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="pt-1.5 shrink-0">
                        {!message.read && (
                          <span className="block w-2 h-2 rounded-full bg-seal-red" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn("text-xs px-1.5 py-0.5 rounded-sm font-medium", messageTypeColor[message.type])}>
                            {messageTypeLabel[message.type]}
                          </span>
                          {message.urgent && (
                            <span className="text-xs bg-red-100 text-seal-red px-1.5 py-0.5 rounded-sm font-bold">
                              紧急
                            </span>
                          )}
                          {message.escalationLevel && message.escalationLevel > 0 && (
                            <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-sm font-medium">
                              L{message.escalationLevel} 升级
                            </span>
                          )}
                        </div>
                        <h3
                          className={cn(
                            "mt-1.5 text-sm truncate",
                            message.read ? "text-heritage-600" : "text-heritage-800 font-semibold"
                          )}
                        >
                          {message.title}
                        </h3>
                        <p className="mt-1 text-xs text-heritage-500 line-clamp-2">
                          {message.content}
                        </p>
                        <p className="mt-1.5 text-xs text-heritage-400">
                          {formatDateTime(message.createdAt)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex-1 overflow-y-auto bg-parchment-50/50">
            {selectedMessage ? (
              <div className="p-6">
                <div className="mb-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className={cn("text-sm px-2 py-1 rounded-sm font-medium", messageTypeColor[selectedMessage.type])}>
                        {messageTypeLabel[selectedMessage.type]}
                      </span>
                      {selectedMessage.urgent && (
                        <span className="text-sm bg-red-100 text-seal-red px-2 py-1 rounded-sm font-bold">
                          紧急
                        </span>
                      )}
                      {selectedMessage.escalationLevel && selectedMessage.escalationLevel > 0 && (
                        <span className="text-sm bg-orange-100 text-orange-700 px-2 py-1 rounded-sm font-medium">
                          L{selectedMessage.escalationLevel} 升级通知
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-heritage-400 shrink-0">
                      {formatDateTime(selectedMessage.createdAt)}
                    </span>
                  </div>
                  <h2 className="mt-4 text-xl font-song font-bold text-heritage-800">
                    {selectedMessage.title}
                  </h2>
                </div>

                <div className="card-heritage p-6">
                  <div className="prose prose-sm max-w-none text-heritage-700 leading-relaxed whitespace-pre-wrap">
                    {selectedMessage.content}
                  </div>
                </div>

                {selectedMessage.voucher && (
                  <div className="mt-5 card-heritage p-5">
                    <h4 className="text-sm font-song font-semibold text-heritage-800 mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-heritage-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                      </svg>
                      相关凭证
                    </h4>
                    <div className="flex items-center justify-between p-4 bg-parchment-100 rounded-md border border-gold-200/50">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 bg-gold-100 rounded flex items-center justify-center shrink-0">
                          <svg className="w-5 h-5 text-gold-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-heritage-800 truncate">
                            {selectedMessage.voucher.name}
                          </p>
                          <p className="text-xs text-heritage-400 mt-0.5">
                            {formatFileSize(selectedMessage.voucher.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDownloadVoucher(selectedMessage.voucher!)}
                        className="btn-secondary shrink-0 ml-4 flex items-center gap-2"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        下载凭证
                      </button>
                    </div>
                  </div>
                )}

                {selectedMessage.relatedId && (
                  <div className="mt-5 card-heritage p-5">
                    <h4 className="text-sm font-song font-semibold text-heritage-800 mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-heritage-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                      </svg>
                      关联信息
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-heritage-500 shrink-0">关联类型：</span>
                        <span className="text-heritage-700 font-medium">
                          {messageTypeLabel[selectedMessage.relatedId.type as MessageType] ||
                            selectedMessage.relatedId.type}
                        </span>
                      </div>
                      {selectedMessage.relatedId.projectId && (
                        <div className="flex items-center gap-2">
                          <span className="text-heritage-500 shrink-0">项目ID：</span>
                          <span className="text-heritage-700 font-mono text-xs">
                            {selectedMessage.relatedId.projectId}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-heritage-400 py-16">
                <svg className="w-20 h-20 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <p className="text-sm">选择一条消息查看详情</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
