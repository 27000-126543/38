import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  FileCheck2,
  MessageSquare,
  Bell,
  LogOut,
  Landmark,
  Palette,
  Hammer,
  ShieldCheck,
  Wallet,
  ChevronRight,
} from "lucide-react";
import { useUserStore } from "../../store/user";
import { useMessageStore } from "../../store/message";
import { userRoleLabel } from "../../utils";
import type { UserRole } from "../../types";
import { useState } from "react";

const roleIcons: Record<UserRole, typeof Landmark> = {
  cultural: Landmark,
  design: Palette,
  construction: Hammer,
  supervision: ShieldCheck,
  finance: Wallet,
};

interface MenuItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const menuItems: MenuItem[] = [
  {
    to: "/dashboard",
    label: "工作台",
    icon: LayoutDashboard,
    roles: ["cultural", "design", "construction", "supervision", "finance"],
  },
  {
    to: "/projects",
    label: "项目管理",
    icon: FolderKanban,
    roles: ["cultural", "design", "construction", "supervision", "finance"],
  },
  {
    to: "/approvals",
    label: "审批任务",
    icon: FileCheck2,
    roles: ["cultural", "design", "supervision", "finance"],
  },
  {
    to: "/messages",
    label: "消息中心",
    icon: MessageSquare,
    roles: ["cultural", "design", "construction", "supervision", "finance"],
  },
];

export default function Sidebar() {
  const { currentUser, logout } = useUserStore();
  const { unreadCount, pendingApprovalsCount } = useMessageStore();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  if (!currentUser) return null;

  const RoleIcon = roleIcons[currentUser.role];
  const filteredMenu = menuItems.filter((m) =>
    m.roles.includes(currentUser.role)
  );

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside
      className={`bg-heritage-gradient h-screen flex flex-col transition-all duration-300 ${
        collapsed ? "w-20" : "w-64"
      }`}
    >
      <div className="h-16 flex items-center gap-3 px-5 border-b border-white/10">
        <div className="w-10 h-10 rounded-full bg-gold-400/90 flex items-center justify-center flex-shrink-0">
          <Landmark className="w-5 h-5 text-heritage-800" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <div className="font-song font-bold text-white text-lg leading-tight whitespace-nowrap">
              古建修缮
            </div>
            <div className="text-gold-300/70 text-xs whitespace-nowrap">
              全流程管理平台
            </div>
          </div>
        )}
      </div>

      {!collapsed && currentUser && (
        <div className="px-4 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gold-400/20 border border-gold-400/40 flex items-center justify-center">
              <RoleIcon className="w-5 h-5 text-gold-300" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white font-medium text-sm truncate">
                {currentUser.name}
              </div>
              <div className="text-gold-300/70 text-xs">
                {currentUser.orgName}
              </div>
              <div className="inline-block mt-0.5 px-1.5 py-0.5 rounded-sm bg-gold-400/20 text-gold-300 text-xs border border-gold-400/30">
                {userRoleLabel[currentUser.role]}
              </div>
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {filteredMenu.map((item) => {
          const Icon = item.icon;
          const badgeCount =
            item.to === "/messages"
              ? unreadCount(currentUser.id)
              : item.to === "/approvals"
              ? pendingApprovalsCount(currentUser.id)
              : 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `nav-link ${isActive ? "nav-link-active" : ""} ${
                  collapsed ? "justify-center px-0" : ""
                }`
              }
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1">{item.label}</span>
                  {badgeCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-seal-red text-white text-xs font-medium">
                      {badgeCount > 99 ? "99+" : badgeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full nav-link !px-3"
        >
          <ChevronRight
            className={`w-5 h-5 flex-shrink-0 transition-transform ${
              collapsed ? "" : "rotate-180"
            }`}
          />
          {!collapsed && <span>收起侧栏</span>}
        </button>
        <button onClick={handleLogout} className="w-full nav-link !px-3 mt-1">
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span>退出登录</span>}
        </button>
      </div>
    </aside>
  );
}
