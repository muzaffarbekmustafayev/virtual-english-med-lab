// Login/Register uchun umumiy premium qobiq: chap tomonda brend paneli, o'ngda forma
import { useLanguage } from '../../contexts/LanguageContext';
import LanguageSelector from '../../components/LanguageSelector';
import { RiHeartPulseLine, RiRobot2Line, RiHospitalLine, RiBarChartBoxLine, RiShieldCheckLine } from 'react-icons/ri';

export default function AuthShell({ heroTitle1, heroTitle2, heroDesc, features, title, subtitle, children, footer }) {
  const { t } = useLanguage();
  const FEATURES = features || [
    { icon: RiRobot2Line, label: t('login_feature_ai') },
    { icon: RiHospitalLine, label: t('login_feature_specialties') },
    { icon: RiBarChartBoxLine, label: t('login_feature_scoring') },
  ];

  return (
    <div className="min-h-[100dvh] flex bg-white">
      {/* ── Brand pane ── */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-1/2 relative overflow-hidden flex-col justify-between p-10 xl:p-14 bg-[#0f172a] text-white border-r border-slate-800">
        <div className="absolute inset-0 opacity-[0.04] bg-[linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] bg-[size:40px_40px]" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 bg-teal-600 rounded-xl flex items-center justify-center text-white border border-teal-400/30">
            <RiHeartPulseLine size={22} />
          </div>
          <div>
            <p className="text-white text-lg font-bold tracking-tight leading-none">Clinical English Hub</p>
            <p className="text-slate-400 text-[10px] font-semibold tracking-[0.14em] uppercase mt-1">{t('app_title')} · {t('app_subtitle')}</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <h1 className="text-4xl xl:text-[2.75rem] font-extrabold leading-[1.12] tracking-tight text-balance">
            {heroTitle1} <br /><span className="text-teal-300">{heroTitle2}</span>
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed font-normal mt-5 max-w-md">{heroDesc}</p>
          <div className="mt-8 flex flex-wrap gap-2.5">
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <span key={i} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-medium">
                  <Icon className="text-teal-400" /> {f.label}
                </span>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-slate-400 text-xs font-medium">
          <span>© {new Date().getFullYear()} Clinical English Hub. {t('login_footer_rights')}.</span>
          <span className="inline-flex items-center gap-1.5"><RiShieldCheckLine className="text-teal-400" /> {t('login_secure')}</span>
        </div>
      </div>

      {/* ── Form pane ── */}
      <div className="flex-1 flex flex-col relative bg-[#f7f8fa]">
        <div className="flex items-center justify-between p-3.5 sm:p-6">
          <div className="lg:hidden flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-slate-900 rounded-xl flex items-center justify-center text-white shrink-0"><RiHeartPulseLine size={18} /></div>
            <span className="text-slate-900 text-base sm:text-lg font-bold tracking-tight truncate">Clinical English Hub</span>
          </div>
          <div className="ml-auto shrink-0"><LanguageSelector variant="compact" /></div>
        </div>

        <div className="flex-1 flex items-center justify-center px-5 sm:px-8 pb-10">
          <div className="w-full max-w-[420px] animate-fade-up">
            <div className="mb-7">
              <h2 className="text-2xl sm:text-[1.9rem] font-extrabold text-slate-900 tracking-tight">{title}</h2>
              <p className="text-sm text-slate-500 mt-1.5 font-medium">{subtitle}</p>
            </div>
            {children}
            {footer && <div className="mt-7 text-center text-sm text-slate-500 font-medium">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
