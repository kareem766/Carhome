import { useCallback, useEffect, useState } from 'react'
import { Activity, ArrowLeft, BellRing, Building2, CarFront, CheckCircle2, ClipboardCheck, CreditCard, Gauge, Megaphone, RefreshCw, Settings2, ShieldCheck, Users, Wallet, BriefcaseBusiness, Sparkles, Images } from 'lucide-react'
import PlatformBrand from './PlatformBrand'
import AccountNotifications from './AccountNotifications'
import AdminPageNavigation from './AdminPageNavigation'
import { supabase } from '../lib/supabase'

type Metric = { key: string; label: string; value: number | string; note: string; icon: typeof Users; tone: string }
type Counts = { users: number; organizations: number; companyAccounts: number; approvedOrganizations: number; pendingOrganizations: number; vehicles: number; approvedVehicles: number; pendingVehicles: number; pendingPayments: number; subscriptions: number; activeAds: number; requests: number; suppliers: number; employees: number; employeeRequests: number; pendingEmployeeRequests: number }
const initial: Counts = { users: 0, organizations: 0, companyAccounts: 0, approvedOrganizations: 0, pendingOrganizations: 0, vehicles: 0, approvedVehicles: 0, pendingVehicles: 0, pendingPayments: 0, subscriptions: 0, activeAds: 0, requests: 0, suppliers: 0, employees: 0, employeeRequests: 0, pendingEmployeeRequests: 0 }
const shortcuts = [
 { href: '/workspace/admin/managed-sourcing', title: 'خدمة البحث نيابة عن الشركات', desc: 'إدارة التفويضات والتسعير والمدفوعات والعروض', icon: BriefcaseBusiness, tone: 'from-cyan-600 to-blue-800' },
 { href: '/workspace/admin/vehicle-reviews', title: 'مركز المراجعات الموحد', desc: 'مراجعة الحسابات والسيارات والمدفوعات والإعلانات والطلبات', icon: ClipboardCheck, tone: 'from-sky-500 to-blue-700' },
 { href: '/workspace/admin/automation-review', title: 'مركز المراجعة الذكية', desc: 'فحص اكتمال البيانات والصور والإيصالات وتوصيات المخاطر', icon: Sparkles, tone: 'from-violet-500 to-indigo-700' },
 { href: '/workspace/admin/managed-accounts', title: 'إدارة حسابات المستخدمين', desc: 'إنشاء الحسابات وتعديلها وتعطيلها أو حذفها', icon: Users, tone: 'from-indigo-500 to-violet-700' },
 { href: '/workspace/admin/subscription-plans', title: 'اشتراكات الشركات', desc: 'التحكم في الباقات والأسعار', icon: CreditCard, tone: 'from-emerald-500 to-teal-700' },
 { href: '/workspace/admin/advertising-plans', title: 'باقات الإعلانات', desc: 'إدارة باقات الترويج وأسعارها', icon: Megaphone, tone: 'from-orange-500 to-amber-600' },
 { href: '/workspace/admin/payment-information', title: 'معلومات الدفع', desc: 'بيانات التحويلات المعتمدة للمنصة', icon: Wallet, tone: 'from-cyan-500 to-sky-700' },
 { href: '/workspace/admin/platform-settings', title: 'إعدادات وهوية المنصة', desc: 'الاسم والشعار والألوان وإعدادات التسجيل', icon: Settings2, tone: 'from-slate-600 to-slate-800' },
 { href: '/workspace/admin/communications', title: 'الإشعارات والبانرات', desc: 'إدارة الرسائل والإعلانات داخل المنصة', icon: BellRing, tone: 'from-pink-500 to-rose-700' },
 { href: '/workspace/admin/promotional-slides', title: 'شريط العروض الترويجية', desc: 'إضافة صور العروض وروابطها وتحديد الحسابات المستهدفة', icon: Images, tone: 'from-blue-600 to-cyan-600' },
 { href: '/workspace/admin/analytics', title: 'التقارير والتحليلات', desc: 'تصفية البيانات وتصدير تقارير CSV وPDF', icon: Activity, tone: 'from-violet-500 to-purple-700' },
]
export default function AdminDashboardPage() {
 const [authorized, setAuthorized] = useState(false)
 const [loading, setLoading] = useState(true)
 const [error, setError] = useState('')
 const [counts, setCounts] = useState<Counts>(initial)
 const [updatedAt, setUpdatedAt] = useState('')
 const load = useCallback(async () => {
  if (!supabase) { window.location.replace('/?login=1'); return }
  const client = supabase
  setLoading(true); setError('')
  const { data: { user }, error: authError } = await client.auth.getUser()
  if (authError || !user) { window.location.replace('/?login=1'); return }
  const { data: admin, error: adminError } = await client.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle()
  if (adminError || !admin) { setAuthorized(false); setError(adminError?.message || 'هذا الحساب غير مصرح له بدخول لوحة الإدارة.'); setLoading(false); return }
  setAuthorized(true)
  const count = async (table: string, filters: Array<[string, string]> = []) => {
   let q = client.from(table).select('*', { count: 'exact', head: true })
   for (const [column, value] of filters) q = q.eq(column, value)
   const result = await q
   if (result.error) throw new Error(table + ': ' + result.error.message)
   return result.count || 0
  }
  const countOrganizations = async (filters: Array<[string, string]> = []) => {
   let q = supabase!.from('organizations').select('*', { count: 'exact', head: true }).not('created_by', 'is', null)
   for (const [column, value] of filters) q = q.eq(column, value)
   const result = await q
   if (result.error) throw new Error('organizations: ' + result.error.message)
   return result.count || 0
  }
  const countRegisteredVehicles = async (filters: Array<[string, string]> = []) => {
   let q = supabase!.from('vehicles').select('*', { count: 'exact', head: true }).in('payment_status', ['paid', 'verified', 'waived'])
   for (const [column, value] of filters) q = q.eq(column, value)
   const result = await q
   if (result.error) throw new Error('vehicles: ' + result.error.message)
   return result.count || 0
  }
  const countActiveAds = async () => {
   const now = new Date().toISOString()
   const result = await supabase!.from('vehicle_promotions').select('*', { count: 'exact', head: true })
    .eq('status', 'approved').in('payment_status', ['verified', 'waived'])
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gt.${now}`)
   if (result.error) throw new Error('vehicle_promotions: ' + result.error.message)
   return result.count || 0
  }
  try {
   const values = await Promise.all([
    count('profiles'),
    countOrganizations(),
    countOrganizations([['organization_type', 'company']]),
    countOrganizations([['approval_status', 'approved']]),
    countOrganizations([['approval_status', 'pending_review']]),
    countRegisteredVehicles(),
    countRegisteredVehicles([['review_status', 'approved']]),
    countRegisteredVehicles([['review_status', 'pending_review']]),
    count('vehicle_payment_submissions', [['review_status', 'pending']]),
    count('company_subscriptions'),
    countActiveAds(),
    count('rental_requests'),
    countOrganizations([['organization_type', 'fleet_supplier']]),
    count('employee_accounts'),
    count('employee_rental_requests'),
    count('employee_rental_requests', [['status', 'pending_review']]),
   ])
   setCounts({ users: values[0], organizations: values[1], companyAccounts: values[2], approvedOrganizations: values[3], pendingOrganizations: values[4], vehicles: values[5], approvedVehicles: values[6], pendingVehicles: values[7], pendingPayments: values[8], subscriptions: values[9], activeAds: values[10], requests: values[11], suppliers: values[12], employees: values[13], employeeRequests: values[14], pendingEmployeeRequests: values[15] })
   setUpdatedAt(new Date().toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }))
  } catch (e) { setError(e instanceof Error ? e.message : 'تعذر تحميل مؤشرات لوحة الإدارة.') }
  finally { setLoading(false) }
 }, [])
 useEffect(() => { void load() }, [load])

 const [liveUsers, setLiveUsers] = useState({ total: 0, owner: 0, company: 0, supplier: 0, employee: 0, other: 0, connected: false })
 useEffect(() => {
  if (!authorized || !supabase) return
  const client = supabase

  let disposed = false
  let channel: ReturnType<typeof client.channel> | null = null

  const connectPresence = async () => {
   // React StrictMode and fast remounts can leave an earlier channel with
   // the same topic alive briefly. Remove it before registering callbacks.
   const previousChannels = client.getChannels().filter(existing => existing.topic === 'realtime:mycar-live-users')
   if (previousChannels.length) await Promise.all(previousChannels.map(existing => client.removeChannel(existing)))
   if (disposed) return

   channel = client.channel('mycar-live-users')
   const activeChannel = channel
   const refreshPresence = () => {
    const state = activeChannel.presenceState() as Record<string, Array<{ role?: string }>>
    const counts = { total: Object.keys(state).length, owner: 0, company: 0, supplier: 0, employee: 0, other: 0, connected: true }
    Object.values(state).forEach(metas => {
     const role = String(metas[0]?.role || 'unknown')
     if (role === 'individual_owner' || role === 'owner') counts.owner++
     else if (role === 'company' || role === 'company_employee') counts.company++
     else if (role === 'fleet_supplier' || role === 'supplier') counts.supplier++
     else if (role === 'employee') counts.employee++
     else counts.other++
    })
    setLiveUsers(counts)
   }

   // All event handlers must be registered while the channel is still closed.
   activeChannel.on('presence', { event: 'sync' }, refreshPresence)
   activeChannel.subscribe(status => {
    if (status === 'SUBSCRIBED') { setLiveUsers(current => ({ ...current, connected: true })); refreshPresence() }
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setLiveUsers(current => ({ ...current, connected: false }))
   })
  }

  void connectPresence()
  return () => {
   disposed = true
   if (channel) void client.removeChannel(channel)
  }
 }, [authorized])

 const metrics: Metric[] = [
  { key: 'orgs', label: 'حسابات المؤسسات', value: counts.organizations, note: `${counts.approvedOrganizations} معتمد · ${counts.pendingOrganizations} بانتظار المراجعة`, icon: Building2, tone: 'blue' },
  { key: 'vehicles', label: 'السيارات المسجلة', value: counts.vehicles, note: `${counts.approvedVehicles} معتمد · ${counts.pendingVehicles} قيد المراجعة`, icon: CarFront, tone: 'cyan' },
  { key: 'users', label: 'ملفات المستخدمين', value: counts.users, note: 'إجمالي الملفات المسجلة على المنصة', icon: Users, tone: 'violet' },
  { key: 'payments', label: 'تحويلات تنتظر المراجعة', value: counts.pendingPayments, note: 'إثباتات دفع لم تُعتمد بعد؛ لا تُحتسب سياراتها ضمن التسجيل المكتمل', icon: Wallet, tone: 'amber' },
  { key: 'requests', label: 'طلبات التأجير', value: counts.requests, note: 'كل طلبات التأجير المسجلة', icon: ClipboardCheck, tone: 'emerald' },
  { key: 'ads', label: 'الإعلانات النشطة', value: counts.activeAds, note: 'إعلانات ترويج السيارات النشطة', icon: Megaphone, tone: 'rose' },
 ]
 const toneClasses: Record<string, string> = { blue: 'bg-blue-50 text-blue-700 ring-blue-100', cyan: 'bg-cyan-50 text-cyan-700 ring-cyan-100', violet: 'bg-violet-50 text-violet-700 ring-violet-100', amber: 'bg-amber-50 text-amber-700 ring-amber-100', emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100', rose: 'bg-rose-50 text-rose-700 ring-rose-100' }
 return <main dir="rtl" className="min-h-screen bg-[#f3f7fc] text-slate-900">
  <div className="mx-auto max-w-[1680px] px-3 py-4 sm:px-6 lg:px-8">
   <header className="mc-unified-platform-header mc-admin-workspace-header flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm sm:px-5">
    <PlatformBrand />
    <div className="flex items-center gap-2"><span className="hidden rounded-full bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 sm:inline-flex sm:items-center sm:gap-2"><span className="h-2 w-2 rounded-full bg-emerald-500"/>مركز الإدارة</span><button onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-bold hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/> تحديث</button><AccountNotifications /></div>
   </header>
   <AdminPageNavigation />
   <section className="relative mt-6 overflow-hidden rounded-[28px] bg-gradient-to-l from-[#0b2340] via-[#123a61] to-[#1768a6] px-5 py-7 text-white shadow-lg sm:px-8 sm:py-9">
    <div className="pointer-events-none absolute -left-12 -top-24 h-64 w-64 rounded-full border-[28px] border-white/5"/><div className="pointer-events-none absolute -left-4 -bottom-28 h-72 w-72 rounded-full border-[34px] border-cyan-300/10"/>
    <div className="relative flex flex-wrap items-end justify-between gap-5">
     <div><div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-cyan-100"><Gauge size={15}/> MY CAR · CONTROL CENTER</div><h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">لوحة الإدارة الرئيسية</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">نظرة تشغيلية موحّدة لإدارة الحسابات والسيارات والمدفوعات والاشتراكات وإعدادات المنصة من مكان واحد.</p></div>
     <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur"><p className="text-xs text-blue-100">حالة المنصة</p><p className="mt-1 flex items-center gap-2 font-extrabold"><ShieldCheck size={18} className="text-emerald-300"/> لوحة الإدارة متصلة</p><p className="mt-1 text-[11px] text-blue-100/80">{updatedAt ? `آخر تحديث: ${updatedAt}` : 'يتم تحميل البيانات الفعلية'}</p></div>
    </div>
   </section>
   {!authorized && !loading ? <section className="mt-5 rounded-2xl border border-red-200 bg-white p-6 font-bold text-red-700">{error || 'غير مصرح بالدخول.'}</section> : <>
    {error && <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</div>}
    <section className="mt-5 rounded-2xl border border-blue-200 bg-gradient-to-l from-[#08284c] via-[#0d477d] to-[#087eae] p-5 text-white shadow-lg sm:p-6">
     <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold text-cyan-100">مؤشر لحظي · REAL-TIME</p><h2 className="mt-1 text-xl font-black">المستخدمون المتصلون الآن</h2><p className="mt-1 text-xs text-blue-100">عدد الحسابات النشطة حاليًا، مع إزالة تكرار فتح الحساب من أكثر من جلسة.</p></div><div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3"><span className={`h-2.5 w-2.5 rounded-full ${liveUsers.connected ? 'bg-emerald-300 animate-pulse' : 'bg-amber-300'}`}/><span className="text-xs font-bold">{liveUsers.connected ? 'اتصال مباشر' : 'جارٍ الاتصال'}</span><strong className="text-3xl tabular-nums">{liveUsers.total.toLocaleString('ar-EG')}</strong></div></div>
     <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{[{label:'ملاك السيارات',value:liveUsers.owner},{label:'الشركات',value:liveUsers.company},{label:'موردو الأساطيل',value:liveUsers.supplier},{label:'الموظفون',value:liveUsers.employee},{label:'أخرى',value:liveUsers.other}].map(item=><div key={item.label} className="rounded-xl border border-white/15 bg-white/10 p-3"><p className="text-[11px] text-blue-100">{item.label}</p><p className="mt-1 text-xl font-black tabular-nums">{item.value.toLocaleString('ar-EG')}</p></div>)}</div>
    </section>
    <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(({key,label,value,note,icon:Icon,tone}) => <article key={key} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-bold text-slate-500">{label}</p><p className="mt-3 text-3xl font-black tabular-nums text-[#102b47]">{loading ? '—' : value.toLocaleString('ar-EG')}</p></div><span className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ${toneClasses[tone]}`}><Icon size={22}/></span></div><p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-6 text-slate-500">{note}</p></article>)}</section>
    <section className="mt-7 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
     <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black text-[#102b47]">إدارة المنصة</h2><p className="mt-1 text-sm text-slate-500">انتقل مباشرة إلى القسم المطلوب.</p></div><span className="rounded-xl bg-blue-50 p-3 text-blue-700"><Settings2 size={21}/></span></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{shortcuts.map(({href,title,desc,icon:Icon,tone}) => <a key={href} href={href} className="group flex min-h-[104px] items-start gap-3 rounded-2xl border border-slate-200 p-4 transition hover:border-blue-300 hover:bg-blue-50/40 hover:shadow-sm"><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${tone} text-white shadow-sm`}><Icon size={20}/></span><span className="min-w-0 flex-1"><b className="block text-sm font-extrabold text-slate-800">{title}</b><span className="mt-1 block text-xs leading-5 text-slate-500">{desc}</span></span><ArrowLeft size={16} className="mt-1 shrink-0 text-slate-400 transition group-hover:-translate-x-1 group-hover:text-blue-700"/></a>)}</div></div>
     <aside className="space-y-5"><div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"><h2 className="flex items-center gap-2 font-black text-[#102b47]"><Activity size={19} className="text-blue-700"/>ملخص المراجعات</h2><div className="mt-4 space-y-3">{[{label:'مؤسسات تنتظر الاعتماد',value:counts.pendingOrganizations,href:'/workspace/admin/vehicle-reviews#admin-organizations'},{label:'سيارات تنتظر المراجعة',value:counts.pendingVehicles,href:'/workspace/admin/vehicle-reviews#admin-vehicles'},{label:'تحويلات تنتظر التدقيق',value:counts.pendingPayments,href:'/workspace/admin/vehicle-reviews#admin-vehicles'},{label:'طلبات الموظفين تنتظر المراجعة',value:counts.pendingEmployeeRequests,href:'/workspace/admin/vehicle-reviews#admin-employee-requests'}].map(row=><a href={row.href} key={row.label} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-3 text-sm hover:bg-blue-50"><span className="text-slate-600">{row.label}</span><span className={`min-w-9 rounded-lg px-2 py-1 text-center font-black ${row.value ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{loading ? '—' : row.value}</span></a>)}</div><a href="/workspace/admin/vehicle-reviews" className="mt-4 inline-flex items-center gap-2 text-sm font-extrabold text-blue-700">فتح مركز المراجعات الموحد<ArrowLeft size={16}/></a></div>
     <div className="mc-admin-quick-info rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-5"><h2 className="font-black text-[#102b47]">معلومات سريعة</h2><div className="mt-3 space-y-3 text-sm"><p className="flex items-center justify-between gap-3"><span className="text-slate-600">عدد السيارات</span><b>{loading ? '—' : counts.vehicles.toLocaleString('ar-EG')}</b></p><p className="flex items-center justify-between gap-3"><span className="text-slate-600">عدد الموظفين</span><b>{loading ? '—' : counts.employees.toLocaleString('ar-EG')}</b></p><p className="flex items-center justify-between gap-3"><span className="text-slate-600">طلبات الموظفين</span><b>{loading ? '—' : counts.employeeRequests.toLocaleString('ar-EG')}</b></p><p className="flex items-center justify-between gap-3"><span className="text-slate-600">عدد حسابات الشركات</span><b>{loading ? '—' : counts.companyAccounts.toLocaleString('ar-EG')}</b></p><p className="flex items-center justify-between gap-3"><span className="text-slate-600">موردو الأساطيل</span><b>{loading ? '—' : counts.suppliers.toLocaleString('ar-EG')}</b></p><p className="flex items-center justify-between gap-3"><span className="text-slate-600">اشتراكات الشركات</span><b>{loading ? '—' : counts.subscriptions.toLocaleString('ar-EG')}</b></p><p className="flex items-center justify-between gap-3"><span className="text-slate-600">إعلانات نشطة</span><b>{loading ? '—' : counts.activeAds.toLocaleString('ar-EG')}</b></p></div><p className="mt-4 border-t border-blue-100 pt-3 text-[11px] leading-5 text-slate-500">الأرقام تُقرأ من قاعدة بيانات My Car مباشرة. لا تُعرض هنا أي مبالغ تخص تعاملات التأجير بين المالك والشركة.</p></div></aside>
    </section>
   </>}
   <footer className="mt-7 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500"><span className="inline-flex items-center gap-2"><CheckCircle2 size={15} className="text-emerald-600"/> مركز إدارة My Car</span><span>واجهة الإدارة · بيانات تشغيلية فعلية</span></footer>
  </div>
 </main>
}
