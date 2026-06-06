import { Bell, Search, UserCircle2 } from "lucide-react";
import { useUserStore } from "../../store/user";
import { useMessageStore } from "../../store/message";
import { Link } from "react-router-dom";
import { userRoleLabel } from "../../utils";

export default function TopNavbar() {
  const { currentUser } = useUserStore();
  const { unreadCount } = useMessageStore();

  if (!currentUser) return null;

  return (
    <header className="h-16 bg-parchment-50 border-b border-gold-200/50 flex items-center px-6 gap-6 shadow-sm">
      <div className="flex items-center gap-2">
        <h1 className="font-song text-xl font-bold text-heritage-800">
          <span className="shimmer-gold">古建筑保护修缮管理平台</span>
        </h1>
      </div>

      <div className="flex-1 max-w-md ml-8">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-heritage-400" />
          <input
            type="text"
            placeholder="搜索项目、文物名称..."
            className="input-field pl-9 py-1.5 text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-4 ml-auto">
        <Link
          to="/messages"
          className="relative w-10 h-10 rounded-full hover:bg-heritage-50 flex items-center justify-center transition-colors"
        >
          <Bell className="w-5 h-5 text-heritage-600" />
          {unreadCount(currentUser.id) > 0 && (
            <span className="absolute top-1.5 right-1.5 inline-flex items-center justify-center min-w-[18px] h-4.5 px-1 rounded-full bg-seal-red text-white text-[10px] font-bold">
              {unreadCount(currentUser.id)}
            </span>
          )}
        </Link>

        <div className="h-8 w-px bg-heritage-200" />

        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-heritage-gradient flex items-center justify-center">
            <UserCircle2 className="w-5 h-5 text-white" />
          </div>
          <div className="text-sm">
            <div className="font-medium text-heritage-800">
              {currentUser.name}
            </div>
            <div className="text-xs text-heritage-500">
              {userRoleLabel[currentUser.role]}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
