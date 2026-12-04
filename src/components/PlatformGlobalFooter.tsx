import { Headset, ShieldCheck, FileText } from 'lucide-react'

export default function PlatformGlobalFooter() {
  const pathname = window.location.pathname
  // The business-services page has its own complete footer; avoid rendering the
  // platform-wide footer there so visitors see only one footer.
  if (pathname === '/' || pathname === '/business-services') return null

  // Signed-in workspaces keep the footer compact: only the three utility links.
  // Public informational pages retain the platform identity and Alexandria location.
  const isWorkspace = pathname.startsWith('/workspace') ||
    pathname === '/assistant' ||
    pathname.startsWith('/messages') ||
    pathname === '/workspace/notifications'

  return <footer dir="rtl" className="mc-public-site-footer mc-global-platform-footer px-5 py-5 text-sm text-white/75 sm:px-8">
    <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {!isWorkspace && <div className="flex items-center gap-3">
        <img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="My Car عربيتي" className="h-10 w-10 shrink-0 rounded-lg bg-white/95 p-1 object-contain"/>
        <div className="flex flex-col gap-1">
        <strong className="text-base font-black text-white">My Car <span className="text-cyan-300">عربيتي</span></strong>
        <span className="text-xs">© {new Date().getFullYear()} My Car عربيتي · الإسكندرية، مصر</span>
        </div>
      </div>}
      <nav aria-label="روابط الشروط والخصوصية والدعم" className="flex flex-row flex-wrap items-center gap-2">
        <a href="/terms" className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white transition hover:border-amber-400/70 hover:bg-amber-400/10"><FileText size={14}/> شروط الاستخدام</a>
        <a href="/privacy" className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white transition hover:border-amber-400/70 hover:bg-amber-400/10"><ShieldCheck size={14}/> سياسة الخصوصية</a>
        <a href="/support" className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-400/20"><Headset size={14}/> الدعم الفني</a>
      </nav>
    </div>
  </footer>
}
