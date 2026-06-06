import { MapPin, Calendar, Users, MoreHorizontal, ChevronRight, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import StatusBadge, { type StatusType } from '@/components/ui/StatusBadge';

type ProjectLevel = 'national' | 'provincial' | 'municipal' | 'county';

interface ProjectCardProps {
  id?: string;
  name: string;
  code?: string;
  location?: string;
  status: StatusType;
  level: ProjectLevel;
  startDate?: string;
  endDate?: string;
  progress?: number;
  budget?: string;
  teamCount?: number;
  image?: string;
  heritageType?: string;
  onClick?: () => void;
  className?: string;
}

const LEVEL_CONFIG: Record<ProjectLevel, { label: string; className: string }> = {
  national: { label: '国家级', className: 'bg-seal-red text-white border-seal-red' },
  provincial: { label: '省级', className: 'bg-jade-600 text-white border-jade-600' },
  municipal: { label: '市级', className: 'bg-seal-yellow text-heritage-800 border-seal-yellow' },
  county: { label: '县级', className: 'bg-heritage-500 text-white border-heritage-500' },
};

export default function ProjectCard({
  name,
  code,
  location,
  status,
  level,
  startDate,
  endDate,
  progress = 0,
  budget,
  teamCount,
  heritageType,
  onClick,
  className,
}: ProjectCardProps) {
  const levelConfig = LEVEL_CONFIG[level];
  const isClickable = Boolean(onClick);

  const safeProgress = Math.max(0, Math.min(100, progress));

  return (
    <div
      onClick={onClick}
      className={cn(
        'group relative card-heritage overflow-hidden transition-all duration-300',
        isClickable && 'cursor-pointer hover:shadow-hover hover:-translate-y-1',
        className
      )}
    >
      <div className="h-36 relative overflow-hidden bg-gradient-to-br from-heritage-100 via-parchment-100 to-gold-50">
        <svg viewBox="0 0 400 200" className="absolute inset-0 w-full h-full opacity-60">
          <defs>
            <linearGradient id="roofGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#8B4513" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#6B3410" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="wallGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#DDA15E" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#BC6C25" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <g>
            <path d="M20 130 L20 180 L380 180 L380 130 Z" fill="url(#wallGrad)" />
            <path d="M10 130 L200 60 L390 130 Z" fill="url(#roofGrad)" />
            <path d="M200 60 L200 50 L210 45 L210 60 Z" fill="#DAA520" opacity="0.8" />
            <path d="M40 140 L55 140 L55 175 L40 175 Z" fill="#52280D" opacity="0.5" />
            <path d="M80 140 L95 140 L95 175 L80 175 Z" fill="#52280D" opacity="0.5" />
            <path d="M180 145 L220 145 L220 180 L180 180 Z" fill="#52280D" opacity="0.6" />
            <path d="M300 140 L315 140 L315 175 L300 175 Z" fill="#52280D" opacity="0.5" />
            <path d="M345 140 L360 140 L360 175 L345 175 Z" fill="#52280D" opacity="0.5" />
            <circle cx="200" cy="100" r="8" fill="#DAA520" opacity="0.6" />
          </g>
        </svg>

        <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
          <div className="flex flex-col gap-2">
            <span
              className={cn(
                'font-song text-[10px] font-bold px-2 py-0.5 rounded-sm border tracking-wider',
                levelConfig.className
              )}
            >
              {levelConfig.label}
            </span>
            {heritageType && (
              <span className="font-song text-[10px] px-2 py-0.5 rounded-sm bg-white/80 text-heritage-600 border border-heritage-200 backdrop-blur-sm">
                {heritageType}
              </span>
            )}
          </div>
          <StatusBadge status={status} size="sm" />
        </div>

        {isClickable && (
          <div className="absolute inset-0 bg-gradient-to-t from-heritage-900/0 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        )}
      </div>

      <div className="p-4">
        <div className="mb-2">
          <h3 className="font-song font-bold text-lg text-heritage-800 leading-snug tracking-wide group-hover:text-gold-600 transition-colors line-clamp-1">
            {name}
          </h3>
          {code && (
            <p className="font-hei text-xs text-heritage-400 mt-0.5 tracking-wider">
              编号：{code}
            </p>
          )}
        </div>

        <div className="space-y-1.5 mb-4">
          {location && (
            <div className="flex items-center gap-1.5 text-heritage-500">
              <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
              <span className="font-hei text-xs truncate">{location}</span>
            </div>
          )}
          {(startDate || endDate) && (
            <div className="flex items-center gap-1.5 text-heritage-500">
              <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
              <span className="font-hei text-xs">
                {startDate ?? '--'}
                {startDate && endDate && ' ~ '}
                {endDate ?? ''}
              </span>
            </div>
          )}
          <div className="flex items-center gap-4">
            {teamCount !== undefined && (
              <div className="flex items-center gap-1.5 text-heritage-500">
                <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                <span className="font-hei text-xs">{teamCount} 人</span>
              </div>
            )}
            {budget && (
              <div className="flex items-center gap-1.5 text-heritage-500">
                <Building2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                <span className="font-hei text-xs">{budget}</span>
              </div>
            )}
          </div>
        </div>

        <div className="mb-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-hei text-xs text-heritage-500">修缮进度</span>
            <span className="font-song text-sm font-bold text-heritage-700 tabular-nums">
              {safeProgress}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-heritage-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-heritage-500 via-gold-500 to-gold-400 rounded-full transition-all duration-500"
              style={{ width: `${safeProgress}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-heritage-100">
          <div className="flex -space-x-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-6 h-6 rounded-full bg-gradient-to-br from-heritage-200 to-heritage-300 border-2 border-parchment-50 flex items-center justify-center"
              >
                <span className="font-song text-[8px] text-heritage-600 font-bold">
                  {['匠', '师', '监'][i]}
                </span>
              </div>
            ))}
          </div>
          {isClickable && (
            <button className="flex items-center gap-1 text-xs font-hei text-heritage-500 group-hover:text-gold-500 transition-colors">
              查看详情
              <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </button>
          )}
          {!isClickable && (
            <button className="p-1 text-heritage-400 hover:text-heritage-600 transition-colors">
              <MoreHorizontal className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-gold-400/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );
}
