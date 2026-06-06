import { Check, X, Clock, Pause, AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export type StatusType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'pending'
  | 'in_progress'
  | 'paused'
  | 'approved'
  | 'rejected'
  | 'reviewing';

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  icon?: LucideIcon;
  showIcon?: boolean;
  className?: string;
}

interface StatusConfig {
  label: string;
  icon: LucideIcon;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  pattern: 'solid' | 'double';
}

const STATUS_CONFIG: Record<StatusType, StatusConfig> = {
  success: {
    label: '成功',
    icon: Check,
    colorClass: 'text-seal-green',
    bgClass: 'bg-green-50',
    borderClass: 'border-seal-green',
    pattern: 'solid',
  },
  error: {
    label: '失败',
    icon: X,
    colorClass: 'text-seal-red',
    bgClass: 'bg-red-50',
    borderClass: 'border-seal-red',
    pattern: 'solid',
  },
  warning: {
    label: '警告',
    icon: AlertTriangle,
    colorClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-600',
    pattern: 'double',
  },
  info: {
    label: '信息',
    icon: AlertTriangle,
    colorClass: 'text-jade-600',
    bgClass: 'bg-jade-50',
    borderClass: 'border-jade-500',
    pattern: 'solid',
  },
  pending: {
    label: '待处理',
    icon: Clock,
    colorClass: 'text-heritage-500',
    bgClass: 'bg-heritage-50',
    borderClass: 'border-heritage-500',
    pattern: 'double',
  },
  in_progress: {
    label: '进行中',
    icon: Loader2,
    colorClass: 'text-seal-yellow',
    bgClass: 'bg-yellow-50',
    borderClass: 'border-seal-yellow',
    pattern: 'solid',
  },
  paused: {
    label: '已暂停',
    icon: Pause,
    colorClass: 'text-heritage-600',
    bgClass: 'bg-heritage-50',
    borderClass: 'border-heritage-600',
    pattern: 'double',
  },
  approved: {
    label: '已批准',
    icon: Check,
    colorClass: 'text-seal-green',
    bgClass: 'bg-green-50',
    borderClass: 'border-seal-green',
    pattern: 'double',
  },
  rejected: {
    label: '已驳回',
    icon: X,
    colorClass: 'text-seal-red',
    bgClass: 'bg-red-50',
    borderClass: 'border-seal-red',
    pattern: 'double',
  },
  reviewing: {
    label: '审核中',
    icon: Clock,
    colorClass: 'text-seal-yellow',
    bgClass: 'bg-yellow-50',
    borderClass: 'border-seal-yellow',
    pattern: 'double',
  },
};

const SIZE_STYLES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'px-2 py-0.5 text-[11px] gap-1',
  md: 'px-3 py-1 text-xs gap-1.5',
  lg: 'px-4 py-1.5 text-sm gap-2',
};

export default function StatusBadge({
  status,
  label,
  size = 'md',
  icon: customIcon,
  showIcon = true,
  className,
}: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.info;
  const Icon = customIcon ?? config.icon;
  const isSpinning = status === 'in_progress';

  return (
    <span
      className={cn(
        'relative inline-flex items-center font-song tracking-wider rounded-sm transition-all',
        SIZE_STYLES[size],
        config.colorClass,
        config.bgClass,
        config.pattern === 'double'
          ? 'border-2 border-double'
          : 'border-2 border-solid',
        config.borderClass,
        className
      )}
      style={{
        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.5)',
      }}
    >
      <span
        className={cn(
          'absolute inset-0 rounded-sm opacity-10',
          config.borderClass.replace('border-', 'bg-')
        )}
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, transparent, transparent 3px, currentColor 3px, currentColor 4px)',
        }}
      />

      {showIcon && (
        <Icon
          className={cn(
            size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-3.5 h-3.5' : 'w-4 h-4',
            isSpinning && 'animate-spin'
          )}
          strokeWidth={size === 'sm' ? 2.5 : 2}
        />
      )}
      <span className="relative font-bold">{label ?? config.label}</span>
    </span>
  );
}
