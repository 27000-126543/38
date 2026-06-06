import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, Landmark, Palette, Hammer, ShieldCheck, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUserStore } from '../../store/user';
import type { UserRole } from '../../types';

interface RoleItem {
  key: UserRole;
  name: string;
  icon: typeof ShieldCheck;
  sealColor: string;
  borderColor: string;
  bgActive: string;
}

const ROLES: RoleItem[] = [
  { key: 'cultural', name: '文保单位', icon: Landmark, sealColor: 'text-seal-red border-seal-red', borderColor: 'border-seal-red', bgActive: 'bg-red-50' },
  { key: 'design', name: '设计院', icon: Palette, sealColor: 'text-heritage-600 border-heritage-600', borderColor: 'border-heritage-600', bgActive: 'bg-heritage-50' },
  { key: 'construction', name: '施工队', icon: Hammer, sealColor: 'text-seal-yellow border-seal-yellow', borderColor: 'border-seal-yellow', bgActive: 'bg-yellow-50' },
  { key: 'supervision', name: '监理', icon: ShieldCheck, sealColor: 'text-jade-500 border-jade-500', borderColor: 'border-jade-500', bgActive: 'bg-jade-50' },
  { key: 'finance', name: '财务', icon: Wallet, sealColor: 'text-gold-500 border-gold-500', borderColor: 'border-gold-500', bgActive: 'bg-gold-50' },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useUserStore();

  const [selectedRole, setSelectedRole] = useState<UserRole>('cultural');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(selectedRole);
      const from = (location.state as { from?: Location })?.from?.pathname || '/dashboard';
      navigate(from, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '登录失败，请重试';
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-parchment-100 font-hei">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-heritage-gradient">
        <div className="absolute inset-0 opacity-20">
          <svg viewBox="0 0 800 900" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="silhouette" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FDF8F0" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#FDF8F0" stopOpacity="0.5" />
              </linearGradient>
            </defs>
            <g fill="url(#silhouette)">
              <path d="M0 800 L0 900 L800 900 L800 800 L720 800 L720 650 L700 650 L700 620 L720 620 L720 540 L680 540 L680 510 L720 510 L720 480 L640 480 L640 450 L720 450 L720 400 L640 400 L640 370 L600 370 L600 340 L560 340 L560 290 L520 290 L520 260 L480 260 L480 230 L440 230 L440 200 L400 200 L400 170 L360 170 L360 200 L320 200 L320 230 L280 230 L280 260 L240 260 L240 290 L200 290 L200 340 L160 340 L160 370 L120 370 L120 400 L40 400 L40 450 L120 450 L120 480 L40 480 L40 510 L80 510 L80 540 L40 540 L40 620 L60 620 L60 650 L40 650 L40 800 Z" />
              <path d="M560 800 L560 600 L540 600 L540 570 L560 570 L560 500 L520 500 L520 470 L560 470 L560 430 L480 430 L480 400 L560 400 L560 360 L480 360 L480 330 L440 330 L440 290 L400 290 L400 260 L400 290 L360 290 L360 330 L320 330 L320 360 L240 360 L240 400 L320 400 L320 430 L240 430 L240 470 L280 470 L280 500 L240 500 L240 570 L260 570 L260 600 L240 600 L240 800 Z" opacity="0.6" />
              <path d="M160 800 L160 700 L140 700 L140 680 L160 680 L160 630 L120 630 L120 610 L160 610 L160 580 L80 580 L80 560 L160 560 L160 800 Z" opacity="0.5" />
            </g>
            <g stroke="#DAA520" strokeWidth="1" fill="none" opacity="0.25">
              <path d="M380 220 Q400 200 420 220 L420 260 L380 260 Z" />
              <path d="M500 250 Q520 230 540 250 L540 290 L500 290 Z" />
              <path d="M260 250 Q280 230 300 250 L300 290 L260 290 Z" />
            </g>
          </svg>
        </div>

        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-transparent via-gold-400/40 to-transparent" />
        <div className="absolute bottom-0 left-0 w-full h-2 bg-gradient-to-r from-transparent via-gold-400/40 to-transparent" />

        <div className="relative z-10 flex flex-col justify-center items-center h-full px-16 text-center">
          <div className="mb-8">
            <div className="inline-block p-6 border-2 border-gold-400/60 rounded-md" style={{ boxShadow: 'inset 0 0 40px rgba(218,165,32,0.15)' }}>
              <div className="font-song text-6xl font-black tracking-widest shimmer-gold">
                古韵
              </div>
              <div className="mt-2 font-song text-2xl text-gold-300/90 tracking-[0.5em] ml-3">
                修缮
              </div>
            </div>
          </div>

          <div className="max-w-md">
            <h1 className="font-song text-3xl text-parchment-100 mb-4 tracking-wider">
              古建筑保护修缮管理平台
            </h1>
            <div className="w-32 h-0.5 mx-auto mb-6 bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
            <p className="font-hei text-parchment-200/70 leading-relaxed text-sm tracking-wider">
              承千年匠艺 · 守万代瑰宝
            </p>
            <p className="font-hei text-parchment-200/50 leading-relaxed text-xs mt-2 tracking-wider">
              数字化记录 · 科学化修缮 · 永久性传承
            </p>
          </div>

          <div className="absolute bottom-12 left-0 right-0 flex justify-center gap-6">
            <div className="w-16 h-16 border border-gold-400/30 rounded-sm flex items-center justify-center opacity-60">
              <div className="font-song text-gold-300/80 text-xs">斗拱</div>
            </div>
            <div className="w-16 h-16 border border-gold-400/30 rounded-sm flex items-center justify-center opacity-60">
              <div className="font-song text-gold-300/80 text-xs">榫卯</div>
            </div>
            <div className="w-16 h-16 border border-gold-400/30 rounded-sm flex items-center justify-center opacity-60">
              <div className="font-song text-gold-300/80 text-xs">藻井</div>
            </div>
            <div className="w-16 h-16 border border-gold-400/30 rounded-sm flex items-center justify-center opacity-60">
              <div className="font-song text-gold-300/80 text-xs">飞檐</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden text-center mb-10">
            <div className="inline-block p-4 border-2 border-gold-400/60 rounded-md mb-4">
              <div className="font-song text-4xl font-black tracking-widest text-heritage-600">古韵修缮</div>
            </div>
            <p className="font-hei text-heritage-500 text-sm">古建筑保护修缮管理平台</p>
          </div>

          <div className="card-heritage p-8">
            <div className="text-center mb-8">
              <h2 className="font-song text-2xl font-bold text-heritage-700 tracking-wider huiwen-line inline-block">
                身份登录
              </h2>
            </div>

            <div className="mb-7">
              <label className="label-text font-song">请选择您的身份</label>
              <div className="grid grid-cols-5 gap-2">
                {ROLES.map((role) => {
                  const Icon = role.icon;
                  const isActive = selectedRole === role.key;
                  return (
                    <button
                      key={role.key}
                      type="button"
                      onClick={() => setSelectedRole(role.key)}
                      className={cn(
                        'relative group flex flex-col items-center justify-center aspect-square rounded-sm border-2 transition-all duration-200',
                        isActive
                          ? cn(role.borderColor, role.bgActive, 'shadow-md scale-105')
                          : 'border-heritage-200 bg-white/60 hover:border-heritage-300 hover:bg-heritage-50/50'
                      )}
                    >
                      <div
                        className={cn(
                          'absolute inset-1 rounded-sm border transition-opacity',
                          isActive ? cn(role.borderColor, 'opacity-50') : 'opacity-0'
                        )}
                      />
                      <Icon
                        className={cn(
                          'w-5 h-5 mb-1 transition-colors',
                          isActive ? role.sealColor.split(' ')[0] : 'text-heritage-400 group-hover:text-heritage-600'
                        )}
                        strokeWidth={1.8}
                      />
                      <span
                        className={cn(
                          'font-song text-[10px] tracking-wider transition-colors',
                          isActive ? role.sealColor.split(' ')[0] : 'text-heritage-500 group-hover:text-heritage-700'
                        )}
                      >
                        {role.name}
                      </span>
                      {isActive && (
                        <div className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-gold-400 shadow-sm" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="label-text font-song">用户名</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-heritage-400" strokeWidth={1.8} />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="请输入用户名"
                    className="input-field pl-9 font-hei"
                  />
                </div>
              </div>

              <div>
                <label className="label-text font-song">密码</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-heritage-400" strokeWidth={1.8} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="请输入密码"
                    className="input-field pl-9 pr-9 font-hei"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-heritage-400 hover:text-heritage-600 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.8} />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.8} />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="w-4 h-4 rounded border-heritage-300 text-heritage-600 focus:ring-gold-400"
                  />
                  <span className="text-heritage-600 font-hei">记住我</span>
                </label>
                <a href="#" className="text-heritage-500 hover:text-gold-500 transition-colors font-hei">
                  忘记密码？
                </a>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-2.5 font-song tracking-[0.3em] text-base disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    登录中...
                  </span>
                ) : (
                  '登 录'
                )}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-heritage-100 text-center">
              <p className="text-xs text-heritage-400 font-hei tracking-wider">
                © 2025 古韵修缮 · 古建筑保护修缮管理平台
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
