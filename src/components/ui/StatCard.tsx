import { useEffect, useRef, useState } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export type StatCardVariant = 'heritage' | 'jade' | 'gold' | 'parchment';

export interface StatCardProps {
  title: string;
  value: number;
  icon?: LucideIcon;
  suffix?: string;
  prefix?: string;
  trend?: number;
  trendLabel?: string;
  variant?: StatCardVariant;
  decimals?: number;
  duration?: number;
  className?: string;
  onClick?: () => void;
}

interface VariantConfig {
  bgGradient: string;
  iconBg: string;
  iconColor: string;
  valueColor: string;
  borderColor: string;
  accent: string;
}

const VARIANT_CONFIG: Record<StatCardVariant, VariantConfig> = {
  heritage: {
    bgGradient: 'from-heritage-50 to-parchment-50',
    iconBg: 'bg-heritage-100',
    iconColor: 'text-heritage-600',
    valueColor: 'text-heritage-700',
    borderColor: 'border-heritage-200',
    accent: 'bg-heritage-500',
  },
  jade: {
    bgGradient: 'from-jade-50 to-parchment-50',
    iconBg: 'bg-jade-100',
    iconColor: 'text-jade-600',
    valueColor: 'text-jade-700',
    borderColor: 'border-jade-200',
    accent: 'bg-jade-500',
  },
  gold: {
    bgGradient: 'from-gold-50 to-parchment-50',
    iconBg: 'bg-gold-100',
    iconColor: 'text-gold-500',
    valueColor: 'text-gold-600',
    borderColor: 'border-gold-200',
    accent: 'bg-gold-400',
  },
  parchment: {
    bgGradient: 'from-parchment-100 to-parchment-50',
    iconBg: 'bg-heritage-100',
    iconColor: 'text-heritage-500',
    valueColor: 'text-heritage-700',
    borderColor: 'border-heritage-200',
    accent: 'bg-heritage-400',
  },
};

function useCountUp(target: number, duration: number = 1500, decimals: number = 0) {
  const [value, setValue] = useState(0);
  const startTime = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    startTime.current = null;

    const animate = (timestamp: number) => {
      if (!startTime.current) startTime.current = timestamp;
      const progress = Math.min((timestamp - startTime.current) / duration, 1);

      const easeOutCubic = 1 - Math.pow(1 - progress, 3);
      const current = target * easeOutCubic;

      setValue(Number(current.toFixed(decimals)));

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [target, duration, decimals]);

  return value;
}

function formatNumber(num: number, decimals: number): string {
  if (num >= 10000) {
    return (num / 10000).toFixed(decimals > 0 ? 1 : 0) + '万';
  }
  return num.toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export default function StatCard({
  title,
  value,
  icon: Icon,
  suffix = '',
  prefix = '',
  trend,
  trendLabel,
  variant = 'heritage',
  decimals = 0,
  duration = 1500,
  className,
  onClick,
}: StatCardProps) {
  const config = VARIANT_CONFIG[variant];
  const displayValue = useCountUp(value, duration, decimals);
  const isClickable = Boolean(onClick);

  const TrendIcon = trend !== undefined ? (trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus) : null;
  const trendColor = trend !== undefined ? (trend > 0 ? 'text-seal-green' : trend < 0 ? 'text-seal-red' : 'text-heritage-400') : '';

  return (
    <div
      onClick={onClick}
      className={cn(
        'relative group rounded-md border p-5 bg-gradient-to-br overflow-hidden transition-all duration-300',
        config.bgGradient,
        config.borderColor,
        'shadow-card hover:shadow-hover',
        isClickable && 'cursor-pointer hover:-translate-y-0.5',
        className
      )}
    >
      <div className="absolute top-0 right-0 w-24 h-24 opacity-5 pointer-events-none">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <circle cx="80" cy="20" r="60" fill="currentColor" className={config.iconColor} />
        </svg>
      </div>

      <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-current to-transparent opacity-10">
        <div className={cn('h-full w-1/3', config.accent, 'opacity-60')} />
      </div>

      <div className="relative z-10">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2">
            {Icon && (
              <div
                className={cn(
                  'w-10 h-10 rounded-sm flex items-center justify-center',
                  config.iconBg
                )}
              >
                <Icon className={cn('w-5 h-5', config.iconColor)} strokeWidth={1.8} />
              </div>
            )}
            <span className="font-song text-sm text-heritage-500 tracking-wider">
              {title}
            </span>
          </div>

          {trend !== undefined && TrendIcon && (
            <div className={cn('flex items-center gap-1 px-2 py-0.5 rounded-sm bg-white/60', trendColor)}>
              <TrendIcon className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className="font-hei text-xs font-medium">
                {trend > 0 ? '+' : ''}
                {trend}%
              </span>
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-1">
          {prefix && (
            <span className={cn('font-song text-base', config.iconColor)}>{prefix}</span>
          )}
          <span
            className={cn(
              'font-song font-black tracking-tight tabular-nums',
              'text-3xl md:text-4xl',
              config.valueColor
            )}
          >
            {formatNumber(displayValue, decimals)}
          </span>
          {suffix && (
            <span className={cn('font-song text-sm ml-1', config.iconColor)}>{suffix}</span>
          )}
        </div>

        {trendLabel && (
          <p className="mt-2 font-hei text-xs text-heritage-400">
            {trendLabel}
          </p>
        )}
      </div>

      <div
        className={cn(
          'absolute top-0 left-0 w-1 h-full transition-all duration-300',
          config.accent,
          isClickable ? 'group-hover:h-full' : 'h-2/3'
        )}
      />
    </div>
  );
}
