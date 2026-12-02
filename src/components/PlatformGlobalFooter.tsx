import { Headset, ShieldCheck, FileText } from 'lucide-react'

export default function PlatformGlobalFooter() {
  if (window.location.pathname === '/') return null
  return <footer dir="rtl" className="mc-public-site-footer mc-global-platform-footer px-5 py-6 text-sm text-white/75 sm:px-8">
    <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <strong className="text-base font-black text-white">My Car <span className="text-cyan-300">عربيتي</span></strong>
        <span>© {new Date().getFullYear()} My Car عربيتي · الإسكندرية، مصر</span>
      </div>
      <nav aria-label="روابط المنصة" className="flex flex-wrap items-center gap-3">
        <a href="/terms" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 font-bold text-white hover:border-amber-400/70 hover:bg-amber-400/10"><FileText size={16}/> شروط الاستخدام</a>
        <a href="/privacy" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 font-bold text-white hover:border-amber-400/70 hover:bg-amber-400/10"><ShieldCheck size={16}/> سياسة الخصوصية</a>
        <a href="/support" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-400/45 bg-amber-400/10 px-4 font-bold text-white hover:bg-amber-400/20"><Headset size={16}/> الدعم الفني</a>
      </nav>
    </div>
  </footer>
}
