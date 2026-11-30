import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { ArrowLeft, Building2, CarFront, ShieldCheck, Menu, X, UserRound, UserRoundPlus, MapPin, CalendarDays, Search, Star, HandCoins, BusFront, RefreshCw, MessageCircle, Megaphone, ClipboardList, Wrench, Bot, Bell, Headset } from 'lucide-react'
const AuthPanel = lazy(() => import('./components/AuthPanel'))
import PlatformLoading from './components/PlatformLoading'
import AccountNotifications from './components/AccountNotifications'
import PlatformEntryBanner from './components/PlatformEntryBanner'
import SupplierPageShell from './components/SupplierPageShell'
import EmployeeWorkspaceHeader from './components/EmployeeWorkspaceHeader'
import CompanyPageSidebar from './components/CompanyPageSidebar'
const MyCarAssistantPage = lazy(() => import('./components/MyCarAssistantPage'))
const SupportCenterPage = lazy(() => import('./components/SupportCenterPage'))
const VisitorContactPage = lazy(() => import('./components/VisitorContactPage'))
const RoleRegistrationPage = lazy(() => import('./components/RoleRegistrationPage'))
const RoleChooserPage = lazy(() => import('./components/RoleRegistrationPage').then(module => ({ default: module.RoleChooserPage })))
const LegalPages = lazy(() => import('./components/LegalPages'))
const WorkspacePage = lazy(() => import('./components/WorkspacePage'))
const CompanyDashboardPage = lazy(() => import('./components/CompanyDashboardPage'))
const EmployeeRegistrationPage = lazy(() => import('./components/EmployeeRegistrationPage'))
const EmployeeWorkspacePage = lazy(() => import('./components/EmployeeWorkspacePage'))
const EmployeeRequestsOffersPage = lazy(() => import('./components/EmployeeRequestsOffersPage'))
const EmployeeAccountPage = lazy(() => import('./components/EmployeeAccountPage'))
const EmployeeRentalMessagesPage = lazy(() => import('./components/EmployeeRentalMessagesPage'))
const EmployeeProviderRequestsPage = lazy(() => import('./components/EmployeeProviderRequestsPage'))
const FleetSupplierInsightsPage = lazy(() => import('./components/FleetSupplierInsightsPage'))
const CompanyInsightsPage = lazy(() => import('./components/CompanyInsightsPage'))
const CompanyTeamPage = lazy(() => import('./components/CompanyTeamPage'))
const CompanySubscriptionsPage = lazy(() => import('./components/CompanySubscriptionsPage'))
const ManagedSourcingPage = lazy(() => import('./components/ManagedSourcingPage'))
const ManagedSourcingAdminCenter = lazy(() => import('./components/ManagedSourcingAdminCenter'))
const ManagedSourcingInvitationsPage = lazy(() => import('./components/ManagedSourcingInvitationsPage'))
const AdminReviewPage = lazy(() => import('./components/AdminReviewPage'))
const AdminAnalyticsPage = lazy(() => import('./components/AdminAnalyticsPage'))
const AdminDashboardPage = lazy(() => import('./components/AdminDashboardPage'))
const PlatformSettingsPage = lazy(() => import('./components/PlatformSettingsPage'))
const SubscriptionPlansPage = lazy(() => import('./components/SubscriptionPlansPage'))
const AdminCompanySubscriptionsPage = lazy(() => import('./components/AdminCompanySubscriptionsPage'))
const AdminDiscountCodesPage = lazy(() => import('./components/AdminDiscountCodesPage'))
const CompanySmartAlertsPage = lazy(() => import('./components/CompanySmartAlertsPage'))
const VehicleCatalogPage = lazy(() => import('./components/VehicleCatalogPage'))
const AutomotiveServicesPage = lazy(() => import('./components/AutomotiveServicesPage'))
const ServiceProviderRegistrationPage = lazy(() => import('./components/ServiceProviderRegistrationPage'))
const AdvertisingPlansAdminPage = lazy(() => import('./components/AdvertisingPlansAdminPage'))
const PaymentInformationPage = lazy(() => import('./components/PaymentInformationPage'))
const VehiclePaymentFlowPage = lazy(() => import('./components/VehiclePaymentFlowPage'))

const AdminManagedAccountsPage = lazy(() => import('./components/AdminManagedAccountsPage'))
const FirstLoginPasswordPage = lazy(() => import('./components/FirstLoginPasswordPage'))
const AdminCommunicationsPage = lazy(() => import('./components/AdminCommunicationsPage'))
const AdminPromotionalSlidesPage = lazy(() => import('./components/AdminPromotionalSlidesPage'))
const AdminHomepageBannersPage = lazy(() => import('./components/AdminHomepageBannersPage'))
const AdvertisingPlansPage = lazy(() => import('./components/AdvertisingPlansPage'))
const PublicBusinessServicesPage = lazy(() => import('./components/PublicBusinessServicesPage'))
const MessagingPage = lazy(() => import('./components/MessagingPage'))
const AuthCallbackPage = lazy(() => import('./components/AuthCallbackPage'))
const GoogleProfileCompletionPage = lazy(() => import('./components/GoogleProfileCompletionPage'))
const ResetPasswordPage = lazy(() => import('./components/ResetPasswordPage'))
const NotificationPreferencesPage = lazy(() => import('./components/NotificationPreferencesPage'))
import { supabase } from './lib/supabase'
import type { User } from '@supabase/supabase-js'

// Release trigger: rebuild the current My Car production branch on Vercel.
// Production retry commit: 2026-10-25; verify partner ticker and platform branding after build.

type PlatformSettings = {
  platform_name: string; tagline: string; description: string; logo_url: string | null; favicon_url: string | null;
  support_email: string | null; support_phone: string | null; website_url: string | null; address: string | null;
  footer_text: string; announcement_text: string | null; primary_color: string; secondary_color: string;
  registration_enabled: boolean; owner_registration_enabled: boolean; company_registration_enabled: boolean;
  supplier_registration_enabled: boolean; maintenance_mode: boolean
}
const defaults: PlatformSettings = {
  platform_name: 'My Car عربيتي', tagline: 'المنصة الأولى لتسويق السيارات للشركات في مصر',
  description: 'منصة تسويقية رقمية متخصصة في عرض وتسويق السيارات للشركات في مصر، تربط الشركات بملاك السيارات وموردي الأساطيل عبر كتالوج وطلبات وعروض منظمة.',
  logo_url: null, favicon_url: null, support_email: null, support_phone: null, website_url: null, address: null,
  footer_text: 'جميع الحقوق محفوظة.', announcement_text: null, primary_color: '#1d4ed8', secondary_color: '#0f172a',
  registration_enabled: true, owner_registration_enabled: true, company_registration_enabled: true,
  supplier_registration_enabled: true, maintenance_mode: false
}
function pathIsHome(path: string) { return path === '/' || path === '' }
const HOME_ACCOUNT_CARD_IMAGES = [
  'https://ymimg1.b8cdn.com/uploads/article/22253/pictures/13772459/______________1.jpg',
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1000&q=90',
  'https://images.unsplash.com/photo-1770319942638-a5989632f2ad?auto=format&fit=crop&fm=jpg&q=85&w=1200',
  'https://www.esic.edu/sites/default/files/2025-03/international-mba_responsive.jpg'
] as const
const HOME_CARD_FALLBACK = '/carhome-icon.svg'
const HOME_BANNER_IMAGE = 'https://i.ibb.co/LDtVLtkT/3-E4722-EB-3946-4526-80-D0-87-A0-E48133-C7.png'
function OwnerPersistentBar() {
  const links = [
    { href: '/workspace/owner/vehicles', label: 'سياراتي', icon: <CarFront size={17}/> },
    { href: '/workspace/owner/offers', label: 'عروضي', icon: <ClipboardList size={17}/> },
    { href: '/workspace/owner/requests', label: 'طلبات الشركات', icon: <Building2 size={17}/> },
    { href: '/workspace/catalog', label: 'كتالوج السيارات · عرض فقط', icon: <Search size={17}/> },
    { href: '/services', label: 'خدمات السيارات', icon: <Wrench size={17}/> },
    { href: '/workspace/advertising-plans', label: 'باقات الإعلانات', icon: <Megaphone size={17}/> },
    { href: '/messages', label: 'المراسلات', icon: <MessageCircle size={17}/> },
    { href: '/workspace/provider-employee-requests', label: 'طلبات الموظفين', icon: <UserRound size={17}/> },
    { href: '/workspace/provider/managed-sourcing', label: 'تفويضات البحث', icon: <Search size={17}/> },
    { href: '/assistant', label: 'مساعد My Car', icon: <Bot size={17}/> },
    { href: '/workspace/notifications', label: 'إعدادات الإشعارات', icon: <Bell size={17}/> },
  ]
  const currentPath = window.location.pathname
  useLayoutEffect(() => {
    document.querySelector('.mc-owner-main-link.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
  }, [currentPath])
  return <><header dir="rtl" className="mc-owner-persistent-bar">
    <a href="/workspace/owner/vehicles" aria-label="العودة إلى سياراتي - My Car عربيتي" className="mc-owner-bar-brand"><span className="mc-owner-bar-mark"><CarFront size={21}/></span><span><strong>My Car <span className="text-cyan-300">عربيتي</span></strong><small>مساحة مالك السيارة</small></span></a>
    <nav aria-label="التنقل الرئيسي لحساب مالك السيارة" className="mc-owner-main-links">{links.map(link => {
      const active = currentPath === link.href
        || (link.href === '/workspace/owner/vehicles' && (currentPath === '/workspace/owner' || currentPath.startsWith('/workspace/owner/vehicles')))
        || (link.href === '/workspace/owner/offers' && currentPath.startsWith('/workspace/owner/offers'))
        || (link.href === '/workspace/owner/requests' && currentPath.startsWith('/workspace/owner/requests'))
        || (link.href === '/workspace/catalog' && currentPath.startsWith('/workspace/catalog'))
        || (link.href === '/services' && (currentPath === '/automotive-services' || currentPath.startsWith('/services')))
        || (link.href === '/messages' && currentPath.startsWith('/messages'))
        || (link.href === '/workspace/advertising-plans' && currentPath.startsWith('/workspace/advertising-plans'))
        || (link.href === '/workspace/provider-employee-requests' && ['/workspace/provider-employee-requests','/workspace/owner/employee-requests','/workspace/supplier/employee-requests'].includes(currentPath))
        || (link.href === '/workspace/provider/managed-sourcing' && currentPath.startsWith('/workspace/provider/managed-sourcing'))
        || (link.href === '/assistant' && currentPath === '/assistant')
      return <a key={link.href} href={link.href} aria-current={active ? 'page' : undefined} className={`mc-owner-main-link ${active ? 'is-active' : ''}`}>{link.icon}<span>{link.label}</span></a>
    })}</nav>
    <div className="mc-owner-bar-actions">
      <button type="button" aria-label="تحديث الصفحة" title="تحديث الصفحة" onClick={()=>window.location.reload()} className="mc-owner-bar-action"><RefreshCw size={18}/><span>تحديث</span></button>
      <AccountNotifications/>
    </div>
  </header>

  </>
}


function CompanyPersistentBar({ employeeView = false }: { employeeView?: boolean }) {
  const currentPath = window.location.pathname
  const links = [
    ['/workspace/company','الرئيسية'],
    ['/workspace/company/requests','طلبات التأجير'],
    ['/workspace/company/requests/new','طلب جديد'],
    ['/workspace/catalog','السيارات المتاحة'],
    ['/workspace/company/managed-sourcing','فوّض My Car للبحث'],
    ['/workspace/company/subscriptions','الاشتراكات والباقات'],
    ['/workspace/company/insights','التقارير والمؤشرات'],
    ['/workspace/company/team','فريق العمل'],
    ['/workspace/company/alerts','التنبيهات الذكية'],
    ['/assistant','مساعد My Car']
  ] as const
  const visibleLinks = employeeView ? links.filter(([href]) => ['/workspace/company','/workspace/company/requests','/workspace/company/requests/new','/workspace/catalog','/assistant'].includes(href)) : links
  const active = (href: string) => {
    if (href === '/workspace/company') return currentPath === href
    if (href === '/workspace/company/requests') return currentPath.startsWith(href) && currentPath !== '/workspace/company/requests/new'
    return currentPath === href || currentPath.startsWith(href + '/')
  }
  return <div className="mc-company-only-chrome" dir="rtl">
    <header className="mc-platform-topbar">
      <a href="/workspace/company" className="mc-platform-brand">
        <img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="شعار My Car عربيتي" />
        <span><strong><span dir="ltr">My Car</span> <b>عربيتي</b></strong><small>إدارة أسطول شركتك واحتياجات التنقل… في مكان واحد</small></span>
      </a>
      <div className="mc-platform-header-actions">
        <button type="button" aria-label="تحديث الصفحة" title="تحديث الصفحة" onClick={() => window.location.reload()}><RefreshCw size={18}/><span>تحديث الصفحة</span></button>
        <a href="/messages" aria-label="المراسلات" title="المراسلات"><MessageCircle size={18}/><span>المراسلات</span></a>
        <AccountNotifications/>
      </div>
    </header>
    <nav className="mc-platform-page-nav" aria-label="التنقل بين صفحات حساب الشركة">
      {visibleLinks.map(([href,label]) => <a key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={active(href) ? 'is-active' : ''}>{label}</a>)}
    </nav>
  </div>
}

function ServiceNotice({ title, message, settings }: { title: string; message: string; settings: PlatformSettings }) {
  return <main dir="rtl" className="grid min-h-screen place-items-center bg-slate-50 px-5">
    <section className="w-full max-w-xl rounded-3xl border bg-white p-8 text-center shadow-sm">
      {settings.logo_url && <img src={settings.logo_url} alt={settings.platform_name} className="mx-auto mb-5 h-20 max-w-40 object-contain"/>}
      <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
      <p className="mt-3 leading-8 text-slate-600">{message}</p>
      <a href="/" className="mt-6 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">العودة للرئيسية</a>
    </section>
  </main>
}

export default function App() {
  const [authOpen, setAuthOpen] = useState(() => window.location.search.includes('login=1') || window.location.search.includes('reset-password=1'))
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [settings, setSettings] = useState<PlatformSettings>(defaults)
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [authUser, setAuthUser] = useState<User | null>(null)
  const [authLoaded, setAuthLoaded] = useState(false)
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false)
  const [adminLookupError, setAdminLookupError] = useState<string | null>(null)
  const [employeeAccountError, setEmployeeAccountError] = useState<string | null>(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [homeImageUrls, setHomeImageUrls] = useState<string[]>([])
  const [homeImagesReady, setHomeImagesReady] = useState(false)
  const [homePreloadCount, setHomePreloadCount] = useState(0)

  const assistantHomeHref = isPlatformAdmin ? '/workspace/admin' : authUser?.user_metadata?.organization_type === 'company' || authUser?.user_metadata?.organization_type === 'company_employee' ? '/workspace/company' : authUser?.user_metadata?.organization_type === 'fleet_supplier' ? '/workspace/supplier/vehicles' : authUser?.user_metadata?.organization_type === 'employee' ? '/workspace/employee' : '/workspace/owner/vehicles'

  useEffect(() => {
    if (!supabase) { setAuthLoaded(true); return }
    let active = true
    let syncSequence = 0
    let validationInFlight = false
    let redirectingForInvalidSession = false
    const isProtectedRoute = () => ['/workspace', '/messages', '/assistant', '/support'].some(prefix => window.location.pathname === prefix || window.location.pathname.startsWith(prefix + '/'))
    async function validateCurrentUser() {
      if (!active || validationInFlight || document.visibilityState === 'hidden') return
      validationInFlight = true
      try {
        const { data: sessionData } = await supabase!.auth.getSession()
        const session = sessionData.session
        if (!session) return
        const { data, error } = await supabase!.auth.getUser()
        if (!active) return
        if (!error && data.user?.id === session.user.id) return
        const message = String(error?.message || '').toLowerCase()
        const code = String((error as { code?: string } | null)?.code || '').toLowerCase()
        const invalidAccount = (!error && (!data.user || data.user.id !== session.user.id)) || Boolean(error && (['user_not_found', 'session_not_found', 'refresh_token_not_found', 'invalid_token'].includes(code) || /user from sub claim.*does not exist|user.*not found|session.*not found|refresh token.*not found|invalid jwt|invalid token/.test(message) || [401, 403, 404].includes(Number((error as { status?: number } | null)?.status))))
        if (!invalidAccount) return
        redirectingForInvalidSession = true
        console.info('My Car: active account is no longer available; clearing its local session.')
        await supabase!.auth.signOut({ scope: 'local' })
        if (active) window.location.replace('/?login=1&account-unavailable=1')
      } catch (error) {
        // Temporary connectivity failures must not sign users out or create redirect loops.
        console.warn('My Car session validation was temporarily unavailable:', error)
      } finally {
        validationInFlight = false
      }
    }
    async function syncSession(user: User | null) {
      const sequence = ++syncSequence
      if (!active) return
      setAuthUser(user)
      setAdminLookupError(null)
      if (!user) {
        setIsPlatformAdmin(false)
        setAuthLoaded(true)
        return
      }
      setAuthLoaded(false)
      // Resolve the trusted admin roster only after the auth event has released its internal lock.
      const { data, error } = await supabase!.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle()
      if (!active || sequence !== syncSequence) return
      if (error) {
        console.error('Platform admin role lookup failed:', error)
        setIsPlatformAdmin(false)
        setAdminLookupError('تعذر التحقق من صلاحيات مدير المنصة. لم يتم تحويلك إلى مساحة مالك السيارة حفاظًا على صلاحيات الحساب.')
      } else {
        setIsPlatformAdmin(Boolean(data))
      }
      // Employee records are the source of truth for employee accounts. Do not
      // let stale/missing Auth user_metadata send a valid employee to the owner workspace.
      setEmployeeAccountError(null)
      const { data: employeeRecord, error: employeeLookupError } = await supabase!
        .from('employee_accounts')
        .select('employment_type, organization_id, account_status')
        .eq('user_id', user.id)
        .maybeSingle()
      if (!active || sequence !== syncSequence) return
      if (employeeLookupError) {
        console.error('Employee account lookup failed:', employeeLookupError)
      } else if (employeeRecord) {
        let employeeMembershipValid = employeeRecord.employment_type === 'independent'
        if (employeeRecord.employment_type === 'company_member' && employeeRecord.organization_id) {
          const { data: membership, error: membershipError } = await supabase!
            .from('organization_memberships')
            .select('organization_id, organizations!inner(id, organization_type, approval_status)')
            .eq('user_id', user.id)
            .eq('organization_id', employeeRecord.organization_id)
            .eq('organizations.organization_type', 'company')
            .eq('organizations.approval_status', 'approved')
            .maybeSingle()
          if (membershipError) {
            console.error('Employee company membership lookup failed:', membershipError)
          } else {
            employeeMembershipValid = Boolean(membership)
          }
        }
        if (employeeRecord.account_status !== 'active') {
          setEmployeeAccountError('حساب الموظف غير مفعّل حاليًا. تواصل مع إدارة My Car لتفعيل الحساب.')
        } else if (!employeeMembershipValid) {
          setEmployeeAccountError('لم يتم التحقق من عضوية الموظف داخل الشركة المعتمدة. لن يتم فتح مساحة مالك السيارة لهذا الحساب.')
        } else {
          setAuthUser({
            ...user,
            user_metadata: {
              ...user.user_metadata,
              organization_type: employeeRecord.employment_type === 'company_member' ? 'company_employee' : 'employee',
              employment_type: employeeRecord.employment_type, 
              organization_id: employeeRecord.organization_id
            }
          })
        }
      }
      setAuthLoaded(true)
    }
    void supabase.auth.getSession().then(({ data }) => {
      void syncSession(data.session?.user ?? null)
      if (data.session) void validateCurrentUser()
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      // Supabase recommends deferring follow-up client calls outside the auth callback.
      window.setTimeout(() => {
        void syncSession(session?.user ?? null)
        if (event === 'SIGNED_OUT' && !redirectingForInvalidSession && isProtectedRoute()) {
          window.location.replace('/?login=1&session-ended=1')
        }
      }, 0)
    })
    const handleResume = () => { void validateCurrentUser() }
    const validationInterval = window.setInterval(() => { void validateCurrentUser() }, 60_000)
    window.addEventListener('focus', handleResume)
    document.addEventListener('visibilitychange', handleResume)
    return () => {
      active = false
      syncSequence++
      window.clearInterval(validationInterval)
      window.removeEventListener('focus', handleResume)
      document.removeEventListener('visibilitychange', handleResume)
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true
    async function loadSettings() {
      if (!supabase) { setSettingsLoaded(true); return }
      const { data, error } = await supabase.from('public_platform_settings').select('*').eq('id', true).maybeSingle()
      if (active && !error && data) {
        const loadedSettings = { ...defaults, ...data, platform_name: ['Carhome', 'My Car'].includes(data.platform_name) ? defaults.platform_name : (data.platform_name || defaults.platform_name), tagline: ['تأجير السيارات للشركات', 'منصة السيارات للشركات والأساطيل في مصر', 'منصة تأجير السيارات للشركات في مصر'].includes(data.tagline) ? defaults.tagline : (data.tagline || defaults.tagline), description: ['منصة وسيطة تجمع ملاك السيارات وموردي الأساطيل مع الشركات التي تحتاج إلى تأجير شهري أو سنوي طويل الأجل، من خلال تجربة عربية منظمة.', 'منصة تجمع الشركات وملاك السيارات وموردي الأساطيل لتسهيل التأجير طويل الأجل.'].includes(data.description) ? defaults.description : (data.description || defaults.description) } as PlatformSettings
        // Apply saved brand tokens synchronously before React is allowed to paint the page.
        // Updating them only in useEffect creates a visible frame with the fallback colors.
        document.documentElement.style.setProperty('--platform-primary', loadedSettings.primary_color || defaults.primary_color)
        document.documentElement.style.setProperty('--platform-secondary', loadedSettings.secondary_color || defaults.secondary_color)
        const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        if (themeMeta) themeMeta.content = loadedSettings.primary_color || defaults.primary_color
        document.title = loadedSettings.platform_name || defaults.platform_name
        setSettings(loadedSettings)
      }
      if (active) setSettingsLoaded(true)
    }
    void loadSettings()
    window.addEventListener('platform-settings-updated', loadSettings)
    return () => { active = false; window.removeEventListener('platform-settings-updated', loadSettings) }
  }, [])

  // Keep page metadata specific to each public route; private workspace routes stay out of search.
  useLayoutEffect(() => {
    const rawPathname = window.location.pathname
    const pathname = rawPathname.length > 1 && rawPathname.endsWith('/') ? rawPathname.slice(0, -1) : rawPathname
    const publicSeo: Record<string, { title: string; description: string }> = {
      '/': {
        title: 'My Car عربيتي | المنصة الأولى لتسويق السيارات للشركات في مصر',
        description: 'المنصة الأولى لتسويق السيارات للشركات في مصر. اعرض سيارتك أو أسطولك، واكتشف الشركات وطلبات السيارات من خلال كتالوج وعروض وأدوات تواصل منظمة.'
      },
      '/business-services': {
        title: 'الخدمات التجارية والباقات المدفوعة | My Car عربيتي',
        description: 'تعرف على خدمات My Car عربيتي ومصادر إيراداتها: تسجيل السيارات، باقات الإعلان العادي والمميز، اشتراكات الشركات وخدمات البحث عن السيارات.'
      },
      '/services': {
        title: 'خدمات السيارات والأساطيل في مصر | My Car عربيتي',
        description: 'اكتشف خدمات السيارات والأساطيل عبر My Car عربيتي، من الصيانة والتأمين وقطع الغيار إلى خدمات دعم وتشغيل الأساطيل ومقدمي الخدمات.'
      },
      '/privacy': {
        title: 'سياسة الخصوصية وحماية البيانات | My Car عربيتي',
        description: 'اطّلع على سياسة الخصوصية في My Car عربيتي وكيفية التعامل مع بيانات الحسابات والمعلومات الشخصية داخل المنصة.'
      },
      '/terms': {
        title: 'شروط الاستخدام | My Car عربيتي',
        description: 'راجع شروط استخدام منصة My Car عربيتي لتنظيم التواصل والطلبات والعروض بين الشركات وملاك السيارات وموردي الأساطيل.'
      }
    }
    const seo = publicSeo[pathname] || {
      title: 'My Car عربيتي | المنصة الأولى لتسويق السيارات للشركات في مصر',
      description: 'My Car عربيتي منصة تربط الشركات بملاك السيارات وموردي الأساطيل في مصر.'
    }
    const isIndexable = Object.prototype.hasOwnProperty.call(publicSeo, pathname)
    document.title = seo.title
    document.documentElement.lang = 'ar'
    document.documentElement.dir = 'rtl'
    const setMeta = (selector: string, attribute: 'name' | 'property', key: string, content: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(selector)
      if (!element) {
        element = document.createElement('meta')
        element.setAttribute(attribute, key)
        document.head.appendChild(element)
      }
      element.content = content
    }
    setMeta('meta[name="description"]', 'name', 'description', seo.description)
    setMeta('meta[name="robots"]', 'name', 'robots', isIndexable ? 'index,follow,max-image-preview:large' : 'noindex,nofollow')
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'website')
    setMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'My Car عربيتي')
    setMeta('meta[property="og:locale"]', 'property', 'og:locale', 'ar_EG')
    setMeta('meta[property="og:title"]', 'property', 'og:title', seo.title)
    setMeta('meta[property="og:description"]', 'property', 'og:description', seo.description)
    setMeta('meta[property="og:image"]', 'property', 'og:image', 'https://i.ibb.co/LDtVLtkT/3-E4722-EB-3946-4526-80-D0-87-A0-E48133-C7.png')
    setMeta('meta[property="og:image:alt"]', 'property', 'og:image:alt', 'My Car عربيتي — المنصة الأولى لتسويق السيارات للشركات في مصر')
    const canonicalPath = pathname === '/' ? '/' : pathname
    let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (isIndexable) {
      if (!canonicalLink) {
        canonicalLink = document.createElement('link')
        canonicalLink.rel = 'canonical'
        document.head.appendChild(canonicalLink)
      }
      canonicalLink.href = `https://carhome-lime.vercel.app${canonicalPath}`
      setMeta('meta[property="og:url"]', 'property', 'og:url', `https://carhome-lime.vercel.app${canonicalPath}`)
    } else {
      canonicalLink?.remove()
      document.head.querySelector('meta[property="og:url"]')?.remove()
    }
    setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', seo.title)
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', seo.description)
    setMeta('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', 'My Car عربيتي — المنصة الأولى لتسويق السيارات للشركات في مصر')
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (themeMeta) themeMeta.content = settings.primary_color || defaults.primary_color
    document.documentElement.style.setProperty('--platform-primary', settings.primary_color || defaults.primary_color)
    document.documentElement.style.setProperty('--platform-secondary', settings.secondary_color || defaults.secondary_color)
    let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
    const brandIcon = settings.favicon_url || settings.logo_url
    if (brandIcon) {
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link) }
      link.href = brandIcon
    } else if (link && !link.href.endsWith('/carhome-icon.svg')) {
      link.href = '/carhome-icon.svg'
    }
  }, [settings])

  function openAuth(mode: 'signin' | 'signup') {
    setAuthMode(mode)
    setAuthOpen(true)
  }

  useEffect(() => {
    if (!pathIsHome(window.location.pathname)) { setHomeImagesReady(true); return }
    let active = true
    const preloadImage = (source: string) => new Promise<boolean>((resolve) => {
      let settled = false
      let loadTimer = 0
      let decodeTimer = 0
      const finish = (loaded: boolean) => {
        if (settled) return
        settled = true
        window.clearTimeout(loadTimer)
        window.clearTimeout(decodeTimer)
        resolve(loaded)
      }
      const image = new Image()
      loadTimer = window.setTimeout(() => finish(false), 4500)
      image.onload = () => {
        if (settled) return
        const decode = typeof image.decode === 'function' ? image.decode().catch(() => undefined) : Promise.resolve()
        decodeTimer = window.setTimeout(() => finish(true), 1500)
        void decode.then(() => finish(true))
      }
      image.onerror = () => finish(false)
      image.src = source
    })
    // Preload the banner independently; the account-card gate is driven by the exact four card images.
    void preloadImage(HOME_BANNER_IMAGE)
    const candidateSources = [...new Set([...HOME_ACCOUNT_CARD_IMAGES, HOME_CARD_FALLBACK])]
    void Promise.all(candidateSources.map(async source => [source, await preloadImage(source)] as const)).then(results => {
      if (!active) return
      const available = new Set(results.filter(([, loaded]) => loaded).map(([source]) => source))
      const used = new Set<string>()
      const urls = HOME_ACCOUNT_CARD_IMAGES.map(source => {
        if (available.has(source) && !used.has(source)) {
          used.add(source)
          return source
        }
        return HOME_CARD_FALLBACK
      })
      setHomeImageUrls(urls)
    })
    return () => { active = false }
  }, [])

  // Do not reveal the homepage until the same four image elements used by the visible cards have loaded.
  useEffect(() => {
    if (homeImageUrls.length > 0 && homePreloadCount >= homeImageUrls.length) {
      setHomeImagesReady(true)
    }
  }, [homeImageUrls.length, homePreloadCount])

  // If a visible-card preload stalls after the source check, retry all cards with the bundled local fallback.
  useEffect(() => {
    if (!homeImageUrls.length || homeImagesReady || homeImageUrls.every(url => url === HOME_CARD_FALLBACK)) return
    const timeout = window.setTimeout(() => {
      setHomePreloadCount(0)
      setHomeImageUrls(current => current.map(() => HOME_CARD_FALLBACK))
    }, 2500)
    return () => window.clearTimeout(timeout)
  }, [homeImageUrls, homeImagesReady])

  const path = window.location.pathname
  useEffect(() => {
    if (authUser?.app_metadata?.must_change_password === true) {
      if (path !== '/first-login-password') window.location.replace('/first-login-password')
      return
    }
    if (!authUser) return
    // Wait until the platform-admin lookup finishes before choosing a workspace.
    // Otherwise the initial false admin state can redirect the owner to the car-owner area.
    if (!authLoaded) return
    // Never guess an admin's business role when the trusted admin lookup fails.
    if (adminLookupError) return
    // Incomplete Google signups must be allowed to choose their account type before workspace routing.
    const needsGoogleOnboarding = authUser.app_metadata?.provider === 'google' && Number(authUser.user_metadata?.onboarding_version || 0) < 2
    if (needsGoogleOnboarding && path.startsWith('/register')) return
    // Normalize the legacy supplier workspace root to the full My Fleet dashboard.
    // The shortened generic workspace is not the supplier's primary landing page.
    if (authUser.user_metadata?.organization_type === 'fleet_supplier' && (path === '/workspace/supplier' || path === '/workspace/supplier/')) {
      window.location.replace('/workspace/supplier/vehicles')
      return
    }
    // Authenticated users should never see sign-in/sign-up prompts or the registration chooser.
    setAuthOpen(false)
    const destination = isPlatformAdmin ? '/workspace/admin' : authUser.user_metadata?.organization_type === 'company_employee' ? '/workspace/company' : authUser.user_metadata?.organization_type === 'employee' ? '/workspace/employee' : authUser.user_metadata?.organization_type === 'company' ? '/workspace/company' : authUser.user_metadata?.organization_type === 'fleet_supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'
    if (isPlatformAdmin && path.startsWith('/workspace/') && !path.startsWith('/workspace/admin')) window.location.replace('/workspace/admin')
    if (path === '/register' || path.startsWith('/register/')) window.location.replace(destination)
    if (path === '/workspace') window.location.replace(destination)
    // Fleet suppliers always land on their primary fleet workspace after sign-in (email or Google).
    if ((path === '/' || pathIsHome(path)) && !isPlatformAdmin && authUser.user_metadata?.organization_type === 'fleet_supplier') window.location.replace('/workspace/supplier/vehicles')
    // Owners land directly on their vehicle portfolio after every successful sign-in.
    if ((path === '/' || pathIsHome(path)) && !isPlatformAdmin && authUser.user_metadata?.organization_type !== 'company' && authUser.user_metadata?.organization_type !== 'company_employee' && authUser.user_metadata?.organization_type !== 'fleet_supplier' && authUser.user_metadata?.organization_type !== 'employee') window.location.replace('/workspace/owner/vehicles')
  }, [authLoaded, authUser, isPlatformAdmin, path])

  useEffect(() => {
    if (path === '/workspace' && authLoaded && !authUser) window.location.replace('/?login=1')
  }, [authLoaded, authUser, path])
  // Wait for saved platform identity to load before painting any route.
  // This prevents a default-theme flash before persisted brand colors are applied.
  if (!settingsLoaded) return <PlatformLoading />
  // During maintenance, resolve the signed-in user's trusted admin status before deciding access.
  if (settings.maintenance_mode && !authLoaded) return <PlatformLoading />
  // Maintenance is a platform-wide access gate: only users in platform_admins may enter.
  // Keep legal pages and authentication callbacks available; admins bypass the gate entirely.
  const maintenanceAllowedPaths = ['/privacy', '/terms', '/auth/callback', '/reset-password', '/first-login-password']
  if (settings.maintenance_mode && !isPlatformAdmin && !maintenanceAllowedPaths.includes(path)) {
    return <main dir="rtl" className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.16),_transparent_42%),linear-gradient(180deg,#071b31_0%,#0b2743_100%)] px-5 py-10 text-white">
      <section className="w-full max-w-xl rounded-3xl border border-white/10 bg-white/5 p-8 text-center shadow-2xl backdrop-blur-xl">
        {settings.logo_url && <img src={settings.logo_url} alt={settings.platform_name} className="mx-auto mb-5 h-20 max-w-40 object-contain"/>}
        <ShieldCheck className="mx-auto mb-4 text-amber-400" size={44}/>
        <h1 className="text-2xl font-black">المنصة متوقفة مؤقتًا</h1>
        <p className="mt-3 leading-8 text-white/75">المنصة متاحة حاليًا لصاحب المنصة فقط أثناء فترة الإيقاف. ستعود الخدمة لباقي المستخدمين عند إعادة التفعيل.</p>
        {!authUser ? <button type="button" onClick={() => openAuth('signin')} className="mt-7 rounded-xl bg-[#ffad0a] px-6 py-3 font-black text-[#142b43]">دخول صاحب المنصة</button> : <button type="button" onClick={() => { void supabase?.auth.signOut().then(() => { window.location.assign('/') }) }} className="mt-7 rounded-xl border border-white/20 px-6 py-3 font-bold text-white">تسجيل الخروج</button>}
      </section>
      {authOpen && <Suspense fallback={<PlatformLoading pageName="صفحة تسجيل الدخول" />}><AuthPanel onClose={() => setAuthOpen(false)} initialMode={authMode} initialNotice={new URLSearchParams(window.location.search).get('account-unavailable') === '1' ? 'تم إنهاء جلستك لأن الحساب لم يعد متاحًا على المنصة. يمكنك تسجيل الدخول بحساب آخر أو التواصل مع إدارة My Car.' : new URLSearchParams(window.location.search).get('session-ended') === '1' ? 'انتهت جلسة تسجيل الدخول. سجّل الدخول مرة أخرى للمتابعة.' : ''}/></Suspense>}
    </main>
  }
  // Resolve the persisted login state before showing homepage navigation, preventing auth-button flash.
  if (pathIsHome(window.location.pathname) && !authLoaded) return <PlatformLoading />
  // Keep the public homepage behind the branded loader until all four account-card images are ready.
  if (pathIsHome(window.location.pathname) && !homeImagesReady) return (
    <>
      <PlatformLoading />
      {homeImageUrls.length > 0 && <div aria-hidden="true" style={{ position: 'fixed', left: '-10000px', top: 0, width: 1, height: 1, overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}>
        {homeImageUrls.map((src, index) => <img
          key={src + '-' + index}
          src={src}
          alt=""
          width="1"
          height="1"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onLoad={() => setHomePreloadCount(count => Math.min(homeImageUrls.length, count + 1))}
          onError={(event) => {
            const image = event.currentTarget
            if (image.dataset.fallbackApplied === 'true') {
              console.error('My Car: bundled homepage card fallback image could not be loaded.')
              return
            }
            image.dataset.fallbackApplied = 'true'
            setHomeImageUrls(current => current.map((url, itemIndex) => itemIndex === index ? HOME_CARD_FALLBACK : url))
          }}
        />)}
      </div>}
    </>
  )
  if (authUser?.app_metadata?.must_change_password === true && path !== '/first-login-password') return <Suspense fallback={<PlatformLoading />}><FirstLoginPasswordPage /></Suspense>
  if (authUser && employeeAccountError) return <main dir="rtl" className="grid min-h-screen place-items-center bg-slate-50 px-5"><section className="w-full max-w-xl rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-xl"><ShieldCheck className="mx-auto mb-4 text-amber-500" size={42}/><h1 className="text-xl font-black text-slate-900">تعذر التحقق من حساب الموظف</h1><p className="mt-3 leading-8 text-slate-600">{employeeAccountError}</p><button type="button" onClick={()=>window.location.reload()} className="mt-6 rounded-xl bg-blue-700 px-6 py-3 font-black text-white">إعادة المحاولة</button><button type="button" onClick={()=>{void supabase?.auth.signOut().then(()=>window.location.replace('/?login=1'))}} className="mr-2 mt-6 rounded-xl border border-slate-200 px-6 py-3 font-bold text-slate-700">تسجيل الخروج</button></section></main>
  if (authUser && adminLookupError) return <main dir="rtl" className="grid min-h-screen place-items-center bg-slate-950 px-5 text-white"><section className="w-full max-w-xl rounded-3xl border border-amber-400/30 bg-slate-900 p-8 text-center shadow-2xl"><ShieldCheck className="mx-auto mb-4 text-amber-400" size={42}/><h1 className="text-xl font-black">تعذر التحقق من صلاحيات لوحة التحكم</h1><p className="mt-3 leading-8 text-slate-300">{adminLookupError}</p><button type="button" onClick={()=>window.location.reload()} className="mt-6 rounded-xl bg-amber-400 px-6 py-3 font-black text-slate-950">إعادة المحاولة</button></section></main>
  if (path === '/assistant') return authUser?.user_metadata?.organization_type === 'company_employee' ? <><CompanyPersistentBar employeeView/><CompanyPageSidebar active="assistant" employeeView/><div dir="rtl" className="min-h-screen bg-[#f3f6fb]"><div className="mc-company-page-with-sidebar min-w-0"><Suspense fallback={<PlatformLoading />}><MyCarAssistantPage homeHref={assistantHomeHref} /></Suspense></div></div></> : authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><MyCarAssistantPage homeHref={assistantHomeHref} /></Suspense></SupplierPageShell></> : authUser?.user_metadata?.organization_type === 'individual_owner' ? <><OwnerPersistentBar/><Suspense fallback={<PlatformLoading />}><MyCarAssistantPage homeHref={assistantHomeHref} /></Suspense></> : authUser?.user_metadata?.organization_type === 'employee' ? <><EmployeeWorkspaceHeader active="assistant"/><Suspense fallback={<PlatformLoading />}><MyCarAssistantPage homeHref={assistantHomeHref} /></Suspense></> : authUser?.user_metadata?.organization_type === 'company' ? <><CompanyPersistentBar/><div dir="rtl" className="min-h-screen bg-[#f3f6fb]"><CompanyPageSidebar active="assistant"/><div className="mc-company-page-with-sidebar min-w-0"><Suspense fallback={<PlatformLoading />}><MyCarAssistantPage homeHref={assistantHomeHref} /></Suspense></div></div></> : authUser ? <Suspense fallback={<PlatformLoading />}><MyCarAssistantPage homeHref={assistantHomeHref} /></Suspense> : <ServiceNotice settings={settings} title="سجّل الدخول لاستخدام المساعد" message="مساعد My Car متاح للمستخدمين المسجلين فقط، ويعمل وفق صلاحيات الحساب." />
  if (path === '/privacy') return <Suspense fallback={<PlatformLoading />}><LegalPages kind="privacy" /></Suspense>
  if (path === '/terms') return <Suspense fallback={<PlatformLoading />}><LegalPages kind="terms" /></Suspense>
  if (path === '/workspace' && !authLoaded) return <PlatformLoading />
  if (path === '/workspace') return <PlatformLoading />
  if (path === '/first-login-password') return <Suspense fallback={<PlatformLoading />}><FirstLoginPasswordPage /></Suspense>
  if (path === '/reset-password') return <Suspense fallback={<PlatformLoading />}><ResetPasswordPage /></Suspense>
  if (path === '/auth/callback') return <Suspense fallback={<PlatformLoading />}><AuthCallbackPage /></Suspense>
  if (path === '/complete-profile') return <Suspense fallback={<PlatformLoading />}><GoogleProfileCompletionPage /></Suspense>
  if (path === '/workspace/notifications') {
    if (!authUser) return <ServiceNotice settings={settings} title="سجّل الدخول لإعداد الإشعارات" message="يمكنك التحكم في قنوات الإشعارات بعد تسجيل الدخول." />
    if (isPlatformAdmin) return <><Suspense fallback={<PlatformLoading />}><NotificationPreferencesPage backHref="/workspace/admin" /></Suspense></>
    if (authUser.user_metadata?.organization_type === 'fleet_supplier') return <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><NotificationPreferencesPage /></Suspense></SupplierPageShell></>
    if (authUser.user_metadata?.organization_type === 'individual_owner') return <><OwnerPersistentBar/><Suspense fallback={<PlatformLoading />}><NotificationPreferencesPage /></Suspense></>
    if (authUser.user_metadata?.organization_type === 'company_employee') return <><CompanyPersistentBar employeeView/><CompanyPageSidebar active="notifications" employeeView/><div className="mc-company-page-with-sidebar min-w-0"><Suspense fallback={<PlatformLoading />}><NotificationPreferencesPage /></Suspense></div></>
    if (authUser.user_metadata?.organization_type === 'employee') return <><EmployeeWorkspaceHeader active="notifications"/><Suspense fallback={<PlatformLoading />}><NotificationPreferencesPage /></Suspense></>
    if (authUser.user_metadata?.organization_type === 'company') return <><CompanyPersistentBar/><div dir="rtl" className="min-h-screen bg-[#f3f6fb]"><CompanyPageSidebar active="notifications"/><div className="mc-company-page-with-sidebar min-w-0"><Suspense fallback={<PlatformLoading />}><NotificationPreferencesPage /></Suspense></div></div></>
    return <Suspense fallback={<PlatformLoading />}><NotificationPreferencesPage /></Suspense>
  }
  if (path === '/workspace/supplier/insights') return authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><FleetSupplierInsightsPage /></Suspense></SupplierPageShell></> : <ServiceNotice settings={settings} title="تقارير الأسطول" message="هذه الصفحة متاحة لموردي الأساطيل المعتمدين بعد تسجيل الدخول." />
  if (path === '/business-services') return <Suspense fallback={<PlatformLoading />}><PublicBusinessServicesPage /></Suspense>
  if (path === '/contact') return <Suspense fallback={<PlatformLoading />}><VisitorContactPage supportPhone={settings.support_phone} supportEmail={settings.support_email} /></Suspense>
  if (path === '/support') return authUser || new URLSearchParams(window.location.search).get('new_ticket') === '1' ? <>{authUser && (authUser.user_metadata?.organization_type === 'company' ? <CompanyPersistentBar/> : authUser.user_metadata?.organization_type === 'individual_owner' && <OwnerPersistentBar/>)}<Suspense fallback={<PlatformLoading />}><SupportCenterPage supportPhone={settings.support_phone} supportEmail={settings.support_email} /></Suspense></> : <ServiceNotice settings={settings} title="سجّل الدخول لمركز الدعم" message="مركز الدعم الفني متاح للمستخدمين المسجلين لمتابعة تذاكرهم والردود." />
  if (path === '/workspace/admin/support') return authUser ? <><Suspense fallback={<PlatformLoading />}><SupportCenterPage admin /></Suspense></> : <ServiceNotice settings={settings} title="سجّل الدخول لإدارة الدعم" message="هذه الصفحة مخصصة لفريق إدارة المنصة." />
  if (path === '/workspace/employee/messages') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><Suspense fallback={<PlatformLoading />}><EmployeeRentalMessagesPage /></Suspense></>
  if (path === '/workspace/provider/employee-messages') return authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><EmployeeRentalMessagesPage /></Suspense></SupplierPageShell></> : <Suspense fallback={<PlatformLoading />}><EmployeeRentalMessagesPage /></Suspense>
  if (path === '/workspace/employee/account') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><Suspense fallback={<PlatformLoading />}><EmployeeAccountPage /></Suspense></>
  if (path === '/workspace/employee/requests') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><Suspense fallback={<PlatformLoading />}><EmployeeRequestsOffersPage /></Suspense></>
  if (path === '/workspace/employee') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><Suspense fallback={<PlatformLoading />}><EmployeeWorkspacePage /></Suspense></>
  if (path === '/workspace/provider-employee-requests' || path === '/workspace/owner/employee-requests' || path === '/workspace/supplier/employee-requests') return authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><EmployeeProviderRequestsPage /></Suspense></SupplierPageShell></> : authUser?.user_metadata?.organization_type === 'individual_owner' ? <><OwnerPersistentBar/><Suspense fallback={<PlatformLoading />}><EmployeeProviderRequestsPage /></Suspense></> : <Suspense fallback={<PlatformLoading />}><EmployeeProviderRequestsPage /></Suspense>
  if (path === '/workspace/admin/employee-requests') return <><Suspense fallback={<PlatformLoading />}><AdminReviewPage initialSection="admin-employee-requests" /></Suspense></>
  if (path === '/workspace/company/team') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><CompanyPersistentBar/><Suspense fallback={<PlatformLoading />}><CompanyTeamPage /></Suspense></>
  if (path === '/workspace/company/subscriptions') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><CompanyPersistentBar/><Suspense fallback={<PlatformLoading />}><CompanySubscriptionsPage /></Suspense></>
  if (path === '/workspace/company/insights') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><CompanyPersistentBar/><Suspense fallback={<PlatformLoading />}><CompanyInsightsPage /></Suspense></>
  if (path === '/workspace/admin/managed-sourcing-center') return <><Suspense fallback={<PlatformLoading />}><ManagedSourcingAdminCenter /></Suspense></>
  if (path === '/workspace/provider/managed-sourcing') return authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><ManagedSourcingInvitationsPage /></Suspense></SupplierPageShell></> : authUser?.user_metadata?.organization_type === 'individual_owner' ? <><OwnerPersistentBar/><Suspense fallback={<PlatformLoading />}><ManagedSourcingInvitationsPage /></Suspense></> : <Suspense fallback={<PlatformLoading />}><ManagedSourcingInvitationsPage /></Suspense>
  if (path === '/workspace/admin/managed-sourcing') return <><Suspense fallback={<PlatformLoading />}><ManagedSourcingPage admin /></Suspense></>
  if (path === '/workspace/company/managed-sourcing') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><CompanyPersistentBar/><Suspense fallback={<PlatformLoading />}><ManagedSourcingPage /></Suspense></>
  if (path === '/workspace/admin/platform-settings') return <><Suspense fallback={<PlatformLoading />}><PlatformSettingsPage /></Suspense></>
  if (path === '/workspace/admin/managed-accounts') return <><Suspense fallback={<PlatformLoading />}><AdminManagedAccountsPage /></Suspense></>
  if (path === '/payment/checkout' && new URLSearchParams(window.location.search).get('purpose') === 'vehicle_registration' && new URLSearchParams(window.location.search).get('entity_id')) return <Suspense fallback={<PlatformLoading />}><VehiclePaymentFlowPage /></Suspense>
  if (path === '/workspace/admin/payment-information') return <><Suspense fallback={<PlatformLoading />}><PaymentInformationPage /></Suspense></>
  if (path === '/workspace/admin/subscription-plans') return <><Suspense fallback={<PlatformLoading />}><SubscriptionPlansPage /></Suspense></>
  if (path === '/workspace/admin/company-subscriptions') return <><Suspense fallback={<PlatformLoading />}><AdminCompanySubscriptionsPage /></Suspense></>
  if (path === '/workspace/admin/discount-codes') return <><Suspense fallback={<PlatformLoading />}><AdminDiscountCodesPage /></Suspense></>
  if (path === '/workspace/company/alerts') return authUser?.user_metadata?.organization_type === 'company_employee' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><CompanyPersistentBar/><Suspense fallback={<PlatformLoading />}><CompanySmartAlertsPage /></Suspense></>
  if (path === '/workspace/admin/advertising-plans') return <><Suspense fallback={<PlatformLoading />}><AdvertisingPlansAdminPage /></Suspense></>
  if (path === '/workspace/admin/communications') return <><Suspense fallback={<PlatformLoading />}><AdminCommunicationsPage /></Suspense></>
  if (path === '/workspace/admin/promotional-slides') return <><Suspense fallback={<PlatformLoading />}><AdminPromotionalSlidesPage /></Suspense></>
  if (path === '/workspace/admin/homepage-banners') return <><Suspense fallback={<PlatformLoading />}><AdminHomepageBannersPage /></Suspense></>
  if (path === '/workspace/catalog') {
    if (!authLoaded) return <PlatformLoading />
    if (!authUser || !['company','company_employee','fleet_supplier','individual_owner'].includes(String(authUser.user_metadata?.organization_type || ''))) return <ServiceNotice settings={settings} title="الكتالوج متاح للحسابات المعتمدة" message="سجّل الدخول بحساب مالك سيارة أو شركة أو مورد أسطول معتمد لاستعراض السيارات والإعلانات." />
    if (authUser.user_metadata?.organization_type === 'individual_owner') return <><OwnerPersistentBar/><Suspense fallback={<PlatformLoading />}><VehicleCatalogPage hideHeader viewerOrganizationType={String(authUser.user_metadata?.organization_type || '')} /></Suspense></>
    return authUser.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><VehicleCatalogPage viewerOrganizationType={String(authUser.user_metadata?.organization_type || '')} /></Suspense></SupplierPageShell></> : <><CompanyPersistentBar employeeView={authUser.user_metadata?.organization_type === 'company_employee'}/><CompanyPageSidebar active="catalog" employeeView={authUser.user_metadata?.organization_type === 'company_employee'}/><div className="mc-company-page-with-sidebar min-w-0"><Suspense fallback={<PlatformLoading />}><VehicleCatalogPage hideHeader /></Suspense></div></>
  }
  if (path === '/services/provider/register') return <>{authUser?.user_metadata?.organization_type === 'individual_owner' && <OwnerPersistentBar/>}<Suspense fallback={<PlatformLoading />}><ServiceProviderRegistrationPage /></Suspense></>
  if (path === '/services' || path === '/automotive-services') return <>{authUser?.user_metadata?.organization_type === 'individual_owner' && <OwnerPersistentBar/>}{authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><AutomotiveServicesPage /></Suspense></SupplierPageShell></> : ['company','company_employee'].includes(String(authUser?.user_metadata?.organization_type || '')) ? <><CompanyPersistentBar employeeView={authUser?.user_metadata?.organization_type === 'company_employee'}/><CompanyPageSidebar active="services" employeeView={authUser?.user_metadata?.organization_type === 'company_employee'}/><div className="mc-company-page-with-sidebar min-w-0"><Suspense fallback={<PlatformLoading />}><AutomotiveServicesPage hideHeader /></Suspense></div></> : <Suspense fallback={<PlatformLoading />}><AutomotiveServicesPage hideHeader={authUser?.user_metadata?.organization_type === 'individual_owner'} /></Suspense>}</>
  if (path === '/workspace/advertising-plans') {
    if (!authLoaded) return <PlatformLoading />
    if (authUser?.user_metadata?.organization_type === 'company_employee') { window.location.replace('/workspace/company'); return <PlatformLoading /> }
    if (authUser?.user_metadata?.organization_type === 'company') return <><CompanyPersistentBar/><Suspense fallback={<PlatformLoading />}><CompanySubscriptionsPage /></Suspense></>
    return <>{authUser?.user_metadata?.organization_type === 'individual_owner' && <OwnerPersistentBar/>}{authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><AdvertisingPlansPage /></Suspense></SupplierPageShell></> : <Suspense fallback={<PlatformLoading />}><AdvertisingPlansPage /></Suspense>}</>
  }
  if (path === '/workspace/admin/automation-review') {
    if (!authLoaded) return <PlatformLoading />
    if (!authUser) return <main dir="rtl" className="grid min-h-screen place-items-center bg-[#061b36] px-5 text-white"><section className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#102b47] p-8 text-center shadow-2xl"><ShieldCheck className="mx-auto mb-4 text-[#ffad0a]" size={44}/><h1 className="text-2xl font-black">تسجيل الدخول مطلوب</h1><p className="mt-3 leading-8 text-white/75">مركز المراجعة الذكية مخصص لإدارة My Car فقط. سجّل الدخول بحساب الإدارة للمتابعة.</p><button type="button" onClick={() => { setAuthMode('signin'); setAuthOpen(true) }} className="mt-6 rounded-xl bg-[#ffad0a] px-7 py-3 font-black text-[#142b43]">تسجيل الدخول</button><a href="/" className="mr-3 inline-flex rounded-xl border border-white/20 px-6 py-3 font-bold text-white">الرئيسية</a></section>{authOpen && <Suspense fallback={<PlatformLoading pageName="صفحة تسجيل الدخول" />}><AuthPanel onClose={() => setAuthOpen(false)} initialMode="signin" redirectTo="/workspace/admin/automation-review" initialNotice={new URLSearchParams(window.location.search).get('account-unavailable') === '1' ? 'تم إنهاء جلستك لأن الحساب لم يعد متاحًا على المنصة. يمكنك تسجيل الدخول بحساب آخر أو التواصل مع إدارة My Car.' : new URLSearchParams(window.location.search).get('session-ended') === '1' ? 'انتهت جلسة تسجيل الدخول. سجّل الدخول مرة أخرى للمتابعة.' : ''}/></Suspense>}</main>
    if (adminLookupError) return <main dir="rtl" className="grid min-h-screen place-items-center bg-slate-950 px-5 text-white"><section className="w-full max-w-xl rounded-3xl border border-amber-400/30 bg-slate-900 p-8 text-center"><ShieldCheck className="mx-auto mb-4 text-amber-400" size={42}/><h1 className="text-xl font-black">تعذر التحقق من صلاحيات الإدارة</h1><p className="mt-3 leading-8 text-slate-300">{adminLookupError}</p><button type="button" onClick={() => window.location.reload()} className="mt-6 rounded-xl bg-amber-400 px-6 py-3 font-black text-slate-950">إعادة المحاولة</button></section></main>
    if (!isPlatformAdmin) return <main dir="rtl" className="grid min-h-screen place-items-center bg-[#061b36] px-5 text-white"><section className="w-full max-w-lg rounded-3xl border border-rose-400/30 bg-[#102b47] p-8 text-center shadow-2xl"><ShieldCheck className="mx-auto mb-4 text-rose-300" size={44}/><h1 className="text-2xl font-black">غير مصرح بالدخول</h1><p className="mt-3 leading-8 text-white/75">هذا المركز متاح لحسابات إدارة المنصة المعتمدة فقط.</p><a href="/" className="mt-6 inline-flex rounded-xl bg-[#ffad0a] px-7 py-3 font-black text-[#142b43]">العودة للرئيسية</a></section></main>
    return <><Suspense fallback={<PlatformLoading />}><AdminReviewPage initialSection="admin-smart-review" /></Suspense></>
  }
  if (path === '/workspace/admin') return <><Suspense fallback={<PlatformLoading />}><AdminDashboardPage /></Suspense></>
  if (path === '/workspace/admin/analytics') return <><Suspense fallback={<PlatformLoading />}><AdminAnalyticsPage /></Suspense></>
  if (path === '/workspace/admin/vehicle-reviews') return <><Suspense fallback={<PlatformLoading />}><AdminReviewPage /></Suspense></>
  if (path.includes('/messages')) return <>{authUser?.user_metadata?.organization_type === 'fleet_supplier' ? <><SupplierPageShell><Suspense fallback={<PlatformLoading />}><MessagingPage /></Suspense></SupplierPageShell></> : ['company','company_employee'].includes(String(authUser?.user_metadata?.organization_type || '')) ? <><CompanyPersistentBar employeeView={authUser?.user_metadata?.organization_type === 'company_employee'}/><CompanyPageSidebar active="messages" employeeView={authUser?.user_metadata?.organization_type === 'company_employee'}/><div className="mc-company-page-with-sidebar min-w-0"><Suspense fallback={<PlatformLoading />}><MessagingPage /></Suspense></div></> : <Suspense fallback={<PlatformLoading />}>{authUser && authUser.user_metadata?.organization_type === 'individual_owner' && <OwnerPersistentBar/>}<MessagingPage /></Suspense>}</>
  if (path === '/workspace/company') return <><CompanyPersistentBar employeeView={authUser?.user_metadata?.organization_type === 'company_employee'}/><Suspense fallback={<PlatformLoading />}><CompanyDashboardPage employeeView={authUser?.user_metadata?.organization_type === 'company_employee'}/></Suspense></>
  if (path.startsWith('/workspace/company/')) return authUser?.user_metadata?.organization_type === 'company_employee' && path !== '/workspace/company/requests' && path !== '/workspace/company/requests/new' ? <>{window.location.replace('/workspace/company')}<PlatformLoading /></> : <><CompanyPersistentBar employeeView={authUser?.user_metadata?.organization_type === 'company_employee'}/><Suspense fallback={<PlatformLoading />}><WorkspacePage role="company" employeeView={authUser?.user_metadata?.organization_type === 'company_employee'} /></Suspense></>
  if (path.startsWith('/workspace/owner')) return <><OwnerPersistentBar/><Suspense fallback={<PlatformLoading />}><WorkspacePage role="owner" /></Suspense></>
  if (path.startsWith('/workspace/supplier')) return <><Suspense fallback={<PlatformLoading />}><WorkspacePage role="supplier" /></Suspense></>

  if (!settingsLoaded && (path === '/register' || path.startsWith('/register/'))) return <main dir="rtl" className="grid min-h-screen place-items-center">جارٍ تحميل إعدادات المنصة...</main>
  if ((path === '/register' || path.startsWith('/register/')) && !settings.registration_enabled) {
    return <ServiceNotice settings={settings} title="التسجيل متوقف مؤقتًا" message="لا نستقبل حسابات جديدة في الوقت الحالي. يمكنك التواصل مع إدارة المنصة للاستفسار." />
  }
  if (path === '/register/owner' && !settings.owner_registration_enabled) return <ServiceNotice settings={settings} title="تسجيل ملاك السيارات متوقف" message="التسجيل لهذا النوع من الحسابات غير متاح حاليًا." />
  if (path === '/register/company' && !settings.company_registration_enabled) return <ServiceNotice settings={settings} title="تسجيل الشركات متوقف" message="التسجيل لهذا النوع من الحسابات غير متاح حاليًا." />
  if (path === '/register/supplier' && !settings.supplier_registration_enabled) return <ServiceNotice settings={settings} title="تسجيل موردي الأساطيل متوقف" message="التسجيل لهذا النوع من الحسابات غير متاح حاليًا." />
  if (path === '/register/employee') return <Suspense fallback={<PlatformLoading />}><EmployeeRegistrationPage /></Suspense>
  if (path === '/register') return <Suspense fallback={<PlatformLoading pageName="صفحة إنشاء الحساب" />}><RoleChooserPage onChoose={(role) => {
    const enabled = role === 'employee' ? true : role === 'individual_owner' ? settings.owner_registration_enabled : role === 'fleet_supplier' ? settings.supplier_registration_enabled : settings.company_registration_enabled
    if (!enabled) { window.alert('التسجيل لهذا النوع من الحسابات غير متاح حاليًا.'); return }
    const needsGoogleOnboarding = authUser?.app_metadata?.provider === 'google' && Number(authUser.user_metadata?.onboarding_version || 0) < 2
    if (needsGoogleOnboarding) {
      sessionStorage.setItem('mycar_google_pending_role', role)
      window.location.href = '/complete-profile?role=' + encodeURIComponent(role)
      return
    }
    window.location.href = role === 'employee' ? '/register/employee' : '/register/' + (role === 'individual_owner' ? 'owner' : role === 'fleet_supplier' ? 'supplier' : 'company')
  }} onLogin={() => { window.location.href = '/?login=1' }} /></Suspense>
  if (path === '/register/owner') return <Suspense fallback={<PlatformLoading />}><RoleRegistrationPage role="individual_owner" onBack={() => { window.location.href = '/register' }} /></Suspense>
  if (path === '/register/company') return <Suspense fallback={<PlatformLoading />}><RoleRegistrationPage role="company" onBack={() => { window.location.href = '/register' }} /></Suspense>
  if (path === '/register/supplier') return <Suspense fallback={<PlatformLoading />}><RoleRegistrationPage role="fleet_supplier" onBack={() => { window.location.href = '/register' }} /></Suspense>

  return (
    <main dir="rtl" className="min-h-screen overflow-hidden bg-[#061b36] text-slate-900">{authLoaded && !authUser && <PlatformEntryBanner/>}
      {settings.announcement_text && <div className="px-4 py-2 text-center text-sm font-bold text-white" style={{backgroundColor:settings.primary_color}}>{settings.announcement_text}</div>}
      <section className="mc-home-hero-section relative isolate overflow-hidden bg-[#061b36] text-white">
        <div className="absolute inset-0 -z-20 bg-cover bg-center" style={{backgroundImage:"url(https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=2200&q=90)"}}/>
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#071b31]/80 via-[#0b2743]/40 to-[#071b31]"/>
        <header className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-6">
          {authUser && <button aria-label={mobileNavOpen ? "إغلاق القائمة" : "فتح القائمة"} aria-expanded={mobileNavOpen} aria-controls="mobile-main-navigation" onClick={()=>setMobileNavOpen(value=>!value)} className="order-3 grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/20 text-white hover:bg-white/10 sm:hidden">{mobileNavOpen ? <X size={23}/> : <Menu size={23}/>}</button>}
          <div className="mc-brand-group order-1 flex min-w-0 items-center gap-3 sm:order-1"><div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#ffad0a]/70 bg-white/10 p-1 sm:h-16 sm:w-16">{<img src={settings.logo_url || "https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png"} alt={`${settings.platform_name || "My Car"} logo`} className="h-full w-full object-contain" onError={event => { event.currentTarget.style.display = "none" }} />}</div><div className="mc-brand-lockup text-right"><div className="mc-brand-name">{(settings.platform_name || "My Car عربيتي") === "My Car عربيتي" ? <><span dir="ltr">My Car</span><span className="mc-brand-arabic">عربيتي</span></> : settings.platform_name || "My Car عربيتي"}</div><div className="mc-brand-tagline">المنصة الأولى لتسويق السيارات للشركات في مصر</div></div></div>
          {authUser && <nav aria-label="التنقل الرئيسي" className="order-2 hidden items-center gap-5 text-sm font-bold text-white/90 lg:flex"><a href="/" className="hover:text-[#ffad0a]">الرئيسية</a><a href="/workspace" className="hover:text-[#ffad0a]">مساحة العمل</a>{['company','company_employee','fleet_supplier'].includes(String(authUser.user_metadata?.organization_type || '')) && <a href="/workspace/catalog" className="hover:text-[#ffad0a]">استكشف السيارات</a>}<a href="/services" className="hover:text-[#ffad0a]">خدماتنا</a>{authUser.user_metadata?.organization_type === 'company' ? <a href="/workspace/company/managed-sourcing" className="hover:text-[#ffad0a]">خدمة البحث نيابةً عنك</a> : authUser.user_metadata?.organization_type === 'company_employee' ? <a href="/workspace/company/requests" className="hover:text-[#ffad0a]">طلبات التأجير</a> : <a href="/workspace/advertising-plans" className="hover:text-[#ffad0a]">باقات الإعلانات</a>}</nav>}
          <div className="order-2 flex items-center gap-2 sm:order-3">{authUser ? <><a aria-label={isPlatformAdmin ? 'لوحة الإدارة' : 'مساحة العمل'} href={isPlatformAdmin ? '/workspace/admin' : authUser.user_metadata?.organization_type === 'company_employee' ? '/workspace/company' : authUser.user_metadata?.organization_type === 'employee' ? '/workspace/employee' : authUser.user_metadata?.organization_type === 'company' ? '/workspace/company' : authUser.user_metadata?.organization_type === 'fleet_supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#ffad0a] px-3 text-xs font-black text-[#142b43] shadow-lg hover:bg-amber-300 sm:min-h-12 sm:px-5 sm:text-sm"><UserRound size={17}/><span className="hidden sm:inline">{isPlatformAdmin ? 'لوحة الإدارة' : 'مساحة العمل'}</span></a><AccountNotifications/></> : <><button aria-label="تسجيل الدخول" onClick={()=>openAuth('signin')} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/80 bg-[#102c49]/60 px-3 text-xs font-extrabold text-white hover:bg-white/10 sm:min-h-12 sm:px-5 sm:text-sm"><UserRound size={17}/><span className="hidden sm:inline">تسجيل الدخول</span></button>{settings.registration_enabled&&<a aria-label="إنشاء حساب" href="/register" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#ffad0a] px-3 text-xs font-black text-[#142b43] shadow-lg hover:bg-amber-300 sm:min-h-12 sm:px-5 sm:text-sm"><UserRoundPlus size={17}/><span className="hidden sm:inline">إنشاء حساب</span></a>}</>}</div>
        </header>
        {authUser && mobileNavOpen && <nav id="mobile-main-navigation" aria-label="التنقل الرئيسي للهاتف" className="mx-4 mb-2 grid gap-1 rounded-2xl border border-white/15 bg-[#0b223b]/95 p-2 shadow-xl backdrop-blur-xl sm:mx-8 lg:hidden"><a onClick={()=>setMobileNavOpen(false)} href="/" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">الرئيسية</a><a onClick={()=>setMobileNavOpen(false)} href="/workspace" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">مساحة العمل</a>{['company','fleet_supplier'].includes(String(authUser.user_metadata?.organization_type || '')) && <a onClick={()=>setMobileNavOpen(false)} href="/workspace/catalog" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">استكشف السيارات</a>}<a onClick={()=>setMobileNavOpen(false)} href="/services" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">خدمات السيارات</a>{authUser.user_metadata?.organization_type === 'company' ? <a onClick={()=>setMobileNavOpen(false)} href="/workspace/company/managed-sourcing" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">خدمة البحث نيابةً عنك</a> : authUser.user_metadata?.organization_type === 'company_employee' ? <a onClick={()=>setMobileNavOpen(false)} href="/workspace/company/requests" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">طلبات التأجير</a> : <a onClick={()=>setMobileNavOpen(false)} href="/workspace/advertising-plans" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">باقات الإعلانات</a>}<a onClick={()=>setMobileNavOpen(false)} href="/privacy" className="rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">سياسة الخصوصية</a></nav>}
        <div className="mc-home-content mx-auto max-w-[1400px] px-4 pb-10 pt-8 sm:px-8 sm:pt-10">
          <div className="mc-home-hero-layout">
            <div className="mc-home-hero-visual" aria-label="سيارة مناسبة لتشغيل الشركات">
              <img src={HOME_BANNER_IMAGE} alt="شراكة بين مالك السيارات وممثلي الشركات" loading="eager" decoding="async" fetchPriority="high" className="mc-home-user-banner"/>
              <span className="mc-home-hero-glow" aria-hidden="true"/><div className="mc-home-visual-caption"><span className="mc-home-caption-mark"><CarFront size={17}/></span><span><strong>حلول سيارات الأعمال</strong><small>منصة واحدة تربط أطراف السوق</small></span><span className="mc-home-caption-seal"><ShieldCheck size={18}/> تجربة منظمة</span></div>
            </div>
            <div className="mc-home-copy">
              <p className="text-sm font-bold text-white/90 sm:text-lg">منصة <span className="text-[#ffad0a]">My Car عربيتي</span></p>
              <h1 className="mt-3 text-4xl font-black leading-[1.35] tracking-tight sm:text-6xl lg:text-7xl">المنصة الأولى<br/><span className="text-[#ffad0a]">لتسويق السيارات للشركات في مصر</span></h1>
              <span className="mc-home-title-underline" aria-hidden="true"/>
              <p className="mt-5 max-w-2xl text-sm font-semibold leading-8 text-white/90 sm:text-lg">سواء كنت شركة تبحث عن سيارات تناسب احتياجاتها، أو مالكًا يرغب في تسويق سيارته، أو موردًا يعرض أسطوله؛ تجمع My Car عربيتي أطراف سوق السيارات الموجهة للشركات في منصة تسويقية واحدة.</p>
            </div>
          </div>
          <section className="mx-auto mt-8 w-full max-w-6xl sm:mt-10" aria-label="إنشاء حساب في My Car عربيتي" dir="rtl">
            <div className="grid grid-cols-3 items-stretch gap-2.5 sm:gap-5">
              {[
                { href: '/register/owner', title: 'مالك سيارة', subtitle: 'اعرض سيارتك بكل سهولة', image: homeImageUrls[0] || HOME_ACCOUNT_CARD_IMAGES[0], style: 'owner' },
                { href: '/register/company', title: 'شركة', subtitle: 'اكتشف حلول السيارات المناسبة لشركتك', image: homeImageUrls[1] || HOME_ACCOUNT_CARD_IMAGES[1], style: 'company' },
                { href: '/register/supplier', title: 'مورد أسطول', subtitle: 'نوفر لك أسطول سيارات متكامل', image: homeImageUrls[2] || HOME_ACCOUNT_CARD_IMAGES[2], style: 'supplier' }
              ].map(({ href, title, subtitle, image, style }) => (
                <a key={style} href={authUser ? (style === 'company' ? '/workspace/company' : style === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles') : href}
                  aria-label={authUser ? 'الانتقال إلى مساحة الحساب' : `إنشاء حساب ${title}`}
                  className={`mc-account-choice group relative isolate flex min-w-0 flex-col overflow-hidden rounded-[1.35rem] border bg-[#071d3d] text-white no-underline shadow-[0_18px_45px_rgba(0,0,0,.32)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_50px_rgba(245,164,0,.2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 sm:rounded-[2rem] ${style === 'company' ? 'mc-account-choice-company' : 'border-white/25'}`}>
                  <span className="relative block aspect-[.92/1] overflow-hidden sm:aspect-[.9/1]">
                    <img src={image} alt="" aria-hidden="true" loading="eager" decoding="async" fetchPriority="high" onError={event => { const image = event.currentTarget; if (image.dataset.fallbackApplied === 'true') { console.error('My Car: homepage account-card fallback image failed.'); return } image.dataset.fallbackApplied = 'true'; image.src = HOME_CARD_FALLBACK; image.classList.add('object-contain', 'p-6') }} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"/>
                    <span className="absolute inset-0 bg-gradient-to-t from-[#06172a]/35 via-transparent to-[#06172a]/10"/>
                    {style === 'company' && <span className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-full border border-amber-100/90 bg-gradient-to-l from-amber-300 to-[#ffad0a] px-2.5 py-1.5 text-[9px] font-black leading-none text-[#102b47] shadow-[0_5px_18px_rgba(0,0,0,.35)] sm:right-3 sm:top-3 sm:px-3 sm:py-2 sm:text-xs"><Star size={12} fill="currentColor"/> الأكثر طلبًا</span>}
                  </span>
                  <span className="mc-account-choice-copy relative flex min-h-[6.8rem] flex-1 flex-col justify-center px-2.5 pb-3 pt-3 text-right sm:min-h-[9rem] sm:px-5 sm:pb-5 sm:pt-4">
                    <span className="mc-account-choice-title block text-[11px] font-black leading-5 sm:text-2xl">{title}</span>
                    <span className="mt-1 block text-[9px] font-semibold leading-4 text-white/85 sm:mt-2 sm:text-sm sm:leading-6">{subtitle}</span>
                    <span className="mt-2 flex items-center justify-start sm:mt-3"><span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#ffad0a] text-[#ffad0a] transition group-hover:bg-[#ffad0a] group-hover:text-[#08264a] sm:h-12 sm:w-12"><ArrowLeft size={18}/></span></span>
                  </span>
                </a>
              ))}
            </div>
            <a href={authUser ? '/workspace/employee' : '/register/employee'} className="mc-employee-choice group relative isolate mt-4 grid min-h-[150px] grid-cols-[40%_1fr] overflow-hidden rounded-[1.5rem] border border-[#76a9e8]/70 bg-gradient-to-l from-[#041b3a] via-[#092b55] to-[#061d3d] text-white shadow-[0_18px_45px_rgba(0,0,0,.34)] transition duration-300 hover:-translate-y-0.5 hover:border-amber-300/80 hover:shadow-[0_20px_48px_rgba(245,164,0,.2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 sm:mt-6 sm:min-h-[260px] sm:rounded-[2rem]">
              <span className="relative min-h-full overflow-hidden">
                <img src={homeImageUrls[3] || HOME_ACCOUNT_CARD_IMAGES[3]} alt="" aria-hidden="true" loading="eager" decoding="async" fetchPriority="high" onError={event => { const image = event.currentTarget; if (image.dataset.fallbackApplied === 'true') { console.error('My Car: homepage employee-card fallback image failed.'); return } image.dataset.fallbackApplied = 'true'; image.src = HOME_CARD_FALLBACK; image.classList.add('object-contain', 'p-6') }} className="absolute inset-0 h-full w-full object-cover object-center"/>
                <span className="absolute inset-0 bg-gradient-to-l from-[#092b55]/5 via-transparent to-[#061d3d]/10"/>
              </span>
              <span className="relative flex min-w-0 flex-col justify-center gap-2 px-3 py-4 text-right sm:gap-3 sm:px-8 sm:py-7">
                <span className="flex items-center gap-2 sm:gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-300/50 bg-amber-400/15 text-amber-300 sm:h-14 sm:w-14 sm:rounded-2xl"><UserRound size={22}/></span><span className="text-sm font-black leading-6 sm:text-3xl sm:leading-tight">موظف؟ اطلب عربيتك الشهرية بسهولة</span></span>
                <span className="text-[10px] font-semibold leading-5 text-white/85 sm:pr-16 sm:text-base sm:leading-7">أنشئ حسابك كموظف، وقدّم طلب سيارة وتابع العروض المناسبة لك</span>
                <span className="mt-1 flex items-center gap-2 text-xs font-extrabold text-[#ffbd35] sm:pr-16 sm:text-base">إنشاء حساب موظف <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#ffad0a] sm:h-11 sm:w-11"><ArrowLeft size={17}/></span></span>
              </span>
            </a>
          </section>
          {authUser?.user_metadata?.organization_type === 'company' && <form onSubmit={(event)=>{event.preventDefault();const data=new FormData(event.currentTarget);const params=new URLSearchParams();['governorate','vehicle_type','duration'].forEach(key=>{const value=String(data.get(key)||'');if(value)params.set(key,value)});window.location.href='/workspace/catalog'+(params.toString()?'?'+params.toString():'')}} className="relative z-20 mx-auto mt-7 max-w-5xl rounded-3xl border border-white/70 bg-white p-3 text-slate-700 shadow-2xl sm:mt-8 sm:p-4">
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4"><MapPin className="shrink-0 text-[#173553]" size={21}/><span className="flex-1"><span className="block text-xs text-slate-500">المحافظة</span><select name="governorate" defaultValue="" className="w-full bg-transparent text-sm font-extrabold outline-none"><option value="">كل المحافظات</option>{['القاهرة','الجيزة','الإسكندرية','الشرقية','الغربية','الدقهلية','البحيرة','المنوفية','القليوبية','بورسعيد','السويس','أسيوط'].map(x=><option key={x} value={x}>{x}</option>)}</select></span></label>
              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4"><CarFront className="shrink-0 text-[#173553]" size={21}/><span className="flex-1"><span className="block text-xs text-slate-500">نوع السيارة</span><select name="vehicle_type" defaultValue="" className="w-full bg-transparent text-sm font-extrabold outline-none"><option value="">كل أنواع السيارات</option><option value="sedan">سيدان</option><option value="suv">SUV</option><option value="van">فان / ميكروباص</option><option value="bus">أتوبيس</option><option value="truck">نقل</option></select></span></label>
              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4"><CalendarDays className="shrink-0 text-[#173553]" size={21}/><span className="flex-1"><span className="block text-xs text-slate-500">مدة التشغيل المطلوبة</span><select name="duration" defaultValue="" className="w-full bg-transparent text-sm font-extrabold outline-none"><option value="">كل المدد</option><option value="monthly">شهري</option><option value="yearly">سنوي</option><option value="long-term">طويل الأجل</option></select></span></label>
            </div><button type="submit" className="mt-2 flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#ffad0a] px-5 text-base font-black text-[#172d45] hover:bg-amber-300 sm:mt-3"><Search size={22}/> ابحث عن سيارة</button>
          </form>}
          <div className="mc-home-benefits mx-auto mt-9 grid max-w-6xl grid-cols-2 gap-3 text-center sm:mt-12 sm:grid-cols-4 sm:gap-4">{[{icon:CarFront,title:'فئات متنوعة',desc:'خيارات تناسب احتياجك'},{icon:ClipboardList,title:'طلبات منظمة',desc:'تابع الطلبات والعروض'},{icon:HandCoins,title:'مراجعة البيانات',desc:'قبل اعتماد النشر'},{icon:ShieldCheck,title:'إدارة موحدة',desc:'كل التفاصيل في مكان واحد'}].map(({icon:Icon,title,desc})=><div key={title} className="flex flex-col items-center border-white/15 px-2 sm:border-l"><span className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-[#ffad0a] ring-1 ring-white/10 sm:h-14 sm:w-14"><Icon size={25}/></span><strong className="mt-2 text-sm font-extrabold sm:text-base">{title}</strong><span className="mt-1 text-xs text-white/70 sm:text-sm">{desc}</span></div>)}</div>
        </div>
      </section>
      <section id="services" className="relative rounded-t-[2.5rem] bg-[#f7f9fc] px-4 pb-16 pt-12 sm:px-8 sm:pt-16"><div className="mx-auto max-w-7xl">
        <div className="text-right"><p className="font-extrabold text-[#f5a400]">منظومة واحدة لاحتياجات السيارات</p><h2 className="mt-2 text-3xl font-black text-[#102b47] sm:text-4xl">كل ما تحتاجه شركتك أو أسطولك في مكان واحد</h2><span className="mt-3 block h-1.5 w-20 rounded-full bg-[#ffad0a]"></span><p className="mt-4 max-w-3xl text-sm leading-8 text-slate-600 sm:text-base">My Car عربيتي منصة متخصصة في ربط الشركات بملاك السيارات وموردي الأساطيل، وتنظيم رحلة البحث عن السيارات والتواصل وتبادل العروض، مع أدوات تساعد كل طرف على إدارة احتياجه بسهولة.</p></div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[{icon:Search,title:'كتالوج سيارات معتمد للشركات',desc:'استكشف السيارات المعتمدة وابحث حسب المحافظة ونوع السيارة ومدة التشغيل المطلوبة، من سيارة واحدة إلى احتياج أسطول.'},{icon:MessageCircle,title:'طلبات وعروض ومراسلات',desc:'أرسل طلبات الشركات واستقبل عروض ملاك السيارات وموردي الأساطيل، وتابع الردود والتحديثات من داخل المنصة.'},{icon:Building2,title:'تفويض My Car للبحث نيابةً عنك',desc:'فوّض فريق My Car للبحث عن السيارات المناسبة لاحتياج شركتك ومتابعة رحلة التجهيز معك.'},{icon:CarFront,title:'إدارة السيارات وتفاصيلها',desc:'أضف سياراتك وصورها وبياناتها، وتابع المراجعة والطلبات وتجديد البيانات مثل تاريخ انتهاء رخصة السيارة.'},{icon:UserRound,title:'بوابة الموظفين وطلبات السائقين',desc:'أنشئ حسابات مستقلة للموظفين، واستقبل طلبات السيارات الشهرية مع سائق وتابع العروض ومراجعة الطلب.'},{icon:Megaphone,title:'باقات إعلانية ودليل خدمات',desc:'زِد ظهور سياراتك أمام الشركات، واكتشف خدمات الصيانة والتأمين وقطع الغيار وخدمات الأساطيل.'}].map(({icon:Icon,title,desc})=><article key={title} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg sm:p-6"><span className="grid h-12 w-12 place-items-center rounded-xl bg-[#eaf2ff] text-[#174a82] ring-1 ring-blue-100 transition group-hover:bg-[#102b47] group-hover:text-[#ffad0a]"><Icon size={24}/></span><h3 className="mt-4 text-lg font-black text-[#102b47]">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{desc}</p></article>)}
        </div>

        <div className="mt-12 grid gap-6 rounded-3xl bg-[#102b47] p-6 text-white shadow-xl sm:p-9 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div className="text-right"><p className="font-extrabold text-[#ffad0a]">ابدأ بخطوات واضحة</p><h2 className="mt-2 text-2xl font-black sm:text-3xl">من التسجيل إلى التواصل… رحلتك منظمة</h2><p className="mt-3 text-sm leading-8 text-white/75">أنشئ حسابك المناسب، أضف احتياجك أو سياراتك، ثم تابع الطلبات والعروض والمراسلات من مكان واحد.</p></div>
          <div className="grid gap-3 sm:grid-cols-3">{[{n:'01',title:'أنشئ حسابك',desc:'اختر نوع الحساب المناسب لنشاطك.'},{n:'02',title:'أضف احتياجك',desc:'اطلب سيارات أو سجّل سياراتك وأساطيلك.'},{n:'03',title:'تابع وتواصل',desc:'استقبل العروض وتابع المحادثات والطلبات.'}].map(step=><div key={step.n} className="rounded-2xl border border-white/15 bg-white/[0.06] p-4 text-right"><span className="text-sm font-black text-[#ffad0a]">{step.n}</span><h3 className="mt-2 font-extrabold">{step.title}</h3><p className="mt-1 text-xs leading-6 text-white/70">{step.desc}</p></div>)}</div>
        </div>

        <div className="mt-12 text-right"><p className="font-extrabold text-[#f5a400]">مصمم لكل طرف في سوق السيارات</p><h2 className="mt-2 text-3xl font-black text-[#102b47] sm:text-4xl">اختر حسابك وابدأ الاستفادة</h2><p className="mt-3 text-sm leading-7 text-slate-500">تجربة مناسبة لدورك، وأدوات تساعدك على الوصول لهدفك.</p></div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[{icon:Building2,title:'للشركات',desc:'اكتشف السيارات المعروضة للشركات، وحدد احتياجاتك الشهرية أو السنوية، وأرسل طلباتك واستقبل العروض، أو فوّض My Car عربيتي في البحث نيابةً عنك.',href:'/register/company',cta:'أنشئ حساب شركتك'},{icon:CarFront,title:'لملاك السيارات',desc:'سجّل سياراتك، أضف الصور والتفاصيل، تابع حالة التسجيل والطلبات، وتعرّف على باقات الإعلان لزيادة ظهور سياراتك.',href:'/register/owner',cta:'سجّل كمالك سيارة'},{icon:BusFront,title:'لموردي الأساطيل',desc:'اعرض سيارات أسطولك أمام الشركات، ونظّم بيانات المركبات وتابع فرص التواصل والطلبات من حساب المورد.',href:'/register/supplier',cta:'سجّل كمورد أسطول'},{icon:UserRound,title:'للموظفين',desc:'أنشئ حسابًا مستقلًا واطلب سيارة شهرية بسائق، واستقبل عروضًا من ملاك السيارات وموردي الأساطيل وقارن بينها بسهولة.',href:'/register/employee',cta:'أنشئ حساب موظف'}].map(({icon:Icon,title,desc,href,cta})=><article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><Icon size={27} className="text-[#f5a400]"/><h3 className="mt-3 text-xl font-black text-[#102b47]">{title}</h3><p className="mt-2 text-sm leading-7 text-slate-600">{desc}</p><a href={href} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#102b47] px-4 font-extrabold text-white transition hover:bg-[#174a82]">{cta}<ArrowLeft size={16}/></a></article>)}
        </div>

        <div className="mt-10 grid gap-4 rounded-2xl border border-blue-100 bg-blue-50 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7"><div className="text-right"><h3 className="text-lg font-black text-[#102b47]">وكمان تقدر تستكشف خدمات السيارات</h3><p className="mt-1 text-sm leading-7 text-slate-600">تعرّف على خدمات الصيانة والتأمين وقطع الغيار وخدمات الأساطيل، واقترح مقدم خدمة لإضافته بعد مراجعة بياناته.</p></div><a href="/services" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#173553] px-4 font-extrabold text-[#173553] hover:bg-white">استكشف خدمات السيارات<ArrowLeft size={16}/></a></div>

        <aside role="note" aria-label="تنبيه مهم بشأن دور المنصة" className="relative mt-8 overflow-hidden rounded-3xl border border-amber-300/70 bg-gradient-to-br from-[#102b47] via-[#153b61] to-[#0b223b] p-5 text-right shadow-[0_18px_45px_-20px_rgba(16,43,71,0.55)] sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -left-12 -top-14 h-44 w-44 rounded-full border-[22px] border-amber-400/10"/>
          <div className="relative flex items-start gap-3 sm:gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-amber-300/40 bg-amber-400/15 text-[#ffbf36] shadow-inner sm:h-14 sm:w-14"><Bell size={25}/></span>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-amber-300/50 bg-amber-400/15 px-3 py-1 text-[11px] font-black tracking-wide text-[#ffd477]">تنبيه مهم</span>
                <span className="text-xs font-bold text-white/55">يرجى الاطلاع قبل استخدام المنصة</span>
              </div>
              <h3 className="text-lg font-black text-white sm:text-xl">توضيح طبيعة ودور منصة My Car عربيتي</h3>
              <p className="mt-3 text-sm leading-8 text-white/85 sm:text-[15px]">My Car عربيتي منصة تسويقية رقمية لعرض السيارات أمام الشركات، وتسهيل اكتشاف الخيارات المناسبة وإرسال الطلبات واستقبال العروض من ملاك السيارات وموردي الأساطيل. يقتصر دور المنصة على التسويق وتنظيم الطلبات والعروض؛ ولا تملك السيارات أو تؤجرها أو تشغّلها، ولا تتولى تحصيل قيمة الإيجار أو إدارة المدفوعات بين أطراف التعاقد. وتتم المعاينة والتفاوض والتعاقد والتنفيذ مباشرةً بين الأطراف، وتقع مسؤولية الاتفاق وشروطه على عاتقهم.</p>
            </div>
          </div>
          <div className="relative mt-5 flex items-center gap-2 border-t border-white/15 pt-4 text-xs font-bold text-amber-200/90"><ShieldCheck size={16}/> الشفافية ووضوح المسؤوليات بين جميع الأطراف</div>
        </aside>

        {!authUser && settings.registration_enabled && <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-3xl bg-gradient-to-l from-[#102b47] to-[#174a82] p-6 text-white shadow-xl sm:flex-row sm:items-center sm:p-9"><div><p className="font-extrabold text-[#ffad0a]">خطوتك الأولى تبدأ هنا</p><h3 className="mt-2 text-2xl font-black">جاهز تلاقي السيارة المناسبة أو تعرض سياراتك؟</h3><p className="mt-2 text-sm leading-7 text-white/75">أنشئ حسابك مجانًا وابدأ استكشاف تجربة My Car عربيتي.</p></div><a href="/register" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#ffad0a] px-6 font-black text-[#102b47] shadow-lg hover:bg-amber-300">إنشاء حساب جديد<UserRoundPlus size={18}/></a></div>}
        <section className="mc-home-faq mt-14" aria-labelledby="mc-home-faq-title">
          <div className="mx-auto max-w-4xl">
            <div className="mb-6 text-center">
              <p className="font-extrabold text-[#f5a400]">إجابات تساعدك تبدأ بثقة</p>
              <h2 id="mc-home-faq-title" className="mt-2 text-2xl font-black text-[#102b47] sm:text-3xl">أسئلة شائعة عن My Car عربيتي</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">تعرف على طريقة عمل المنصة ودور كل طرف قبل إنشاء حسابك.</p>
            </div>
            <div className="grid gap-3">
              <details className="mc-home-faq-item" open>
                <summary>ما هي خدمة My Car عربيتي؟</summary>
                <p>منصة إلكترونية وسيطة تربط الشركات التي تبحث عن سيارات للاستخدام طويل الأجل بملاك السيارات وموردي الأساطيل، وتساعد على تنظيم الطلبات والعروض والتواصل.</p>
              </details>
              <details className="mc-home-faq-item">
                <summary>هل يمكن لمالك السيارة أو مورد الأسطول عرض سياراته؟</summary>
                <p>نعم، يمكن إنشاء الحساب وإضافة بيانات السيارات وفق متطلبات المنصة، ثم تخضع البيانات وطلبات النشر للمراجعة قبل اعتمادها.</p>
              </details>
              <details className="mc-home-faq-item">
                <summary>كيف تصل الشركات إلى السيارات المناسبة لاحتياجاتها؟</summary>
                <p>يمكن للشركات استكشاف السيارات المعروضة، وتحديد احتياجاتها، وإرسال طلبات ومتابعة العروض المناسبة، كما يمكنها تفويض My Car للبحث نيابةً عنها.</p>
              </details>
              <details className="mc-home-faq-item">
                <summary>هل My Car عربيتي شركة تأجير سيارات؟</summary>
                <p>لا. My Car عربيتي منصة تسويقية إلكترونية لعرض السيارات وربط الشركات بملاك السيارات وموردي الأساطيل. لا تملك السيارات ولا تؤجرها ولا تتولى تشغيلها أو تحصيل قيمة التعاقد؛ وتتم المعاينة والتفاوض والتعاقد والتنفيذ مباشرةً بين الأطراف.</p>
              </details>
              <details className="mc-home-faq-item">
                <summary>هل طلب التسجيل أو إضافة السيارة يتم اعتماده فورًا؟</summary>
                <p>قد تتطلب الحسابات وبيانات السيارات والإعلانات مراجعة إدارة المنصة قبل الاعتماد أو النشر. تظهر حالة الطلب للمستخدم وفق الإجراءات المعمول بها داخل حسابه.</p>
              </details>
            </div>
          </div>
        </section>
      </div></section>
      <footer className="bg-[#071b31] px-5 py-7 text-sm text-white/70 sm:px-8"><div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex flex-col gap-1"><span>© {new Date().getFullYear()} {settings.platform_name}. {settings.footer_text}</span><span className="text-xs font-semibold text-white/60">الإسكندرية، مصر</span></div><div className="flex flex-wrap items-center gap-4"><a href="/contact" className="inline-flex items-center gap-2 rounded-full border border-[#ffad0a]/50 bg-white/5 px-4 py-2 font-extrabold text-white transition hover:border-[#ffad0a] hover:bg-[#ffad0a]/10 hover:text-[#ffbf36]"><Headset size={16}/>تواصل معنا الآن</a><a href="/privacy" className="hover:text-[#ffad0a]">سياسة الخصوصية</a><a href="/terms" className="hover:text-[#ffad0a]">شروط الاستخدام</a><a href="/business-services" className="hover:text-[#ffad0a]">الخدمات التجارية والباقات</a></div></div></footer>
      {authOpen&&<Suspense fallback={<PlatformLoading pageName="صفحة تسجيل الدخول" />}><AuthPanel onClose={()=>setAuthOpen(false)} initialMode={authMode} initialNotice={new URLSearchParams(window.location.search).get('account-unavailable') === '1' ? 'تم إنهاء جلستك لأن الحساب لم يعد متاحًا على المنصة. يمكنك تسجيل الدخول بحساب آخر أو التواصل مع إدارة My Car.' : new URLSearchParams(window.location.search).get('session-ended') === '1' ? 'انتهت جلسة تسجيل الدخول. سجّل الدخول مرة أخرى للمتابعة.' : ''}/></Suspense>}
    </main>
  )
}
