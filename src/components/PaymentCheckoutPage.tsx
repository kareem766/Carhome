import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CheckCircle2, CreditCard, LoaderCircle, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import PlatformBrand from './PlatformBrand'

type ManualMethod = 'instapay' | 'vodafone_cash'
type PaymentMethod = ManualMethod | 'card'
const purposeLabels: Record<string,string> = {
  vehicle_registration: 'تسجيل السيارة وتجديدها',
  company_subscription: 'اشتراك الشركة',
  advertising: 'الإعلان عن السيارة',
  featured_advertising: 'الإعلان المميز',
  managed_sourcing_request: 'رسوم طلب البحث والتنسيق',
  managed_sourcing_subscription: 'باقة البحث والتوفير',
}
const allowedReturnPrefixes = [
  '/workspace/owner/vehicles',
  '/workspace/supplier/vehicles',
  '/workspace/company/subscriptions',
  '/workspace/advertising-plans',
  '/workspace/company/managed-sourcing',
]
function safeReturnTo(raw: string | null) {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return ''
  try {
    const parsed = new URL(raw, window.location.origin)
    if (parsed.origin !== window.location.origin) return ''
    return allowedReturnPrefixes.some(prefix => parsed.pathname === prefix || parsed.pathname.startsWith(prefix + '/')) ? parsed.pathname + parsed.search + parsed.hash : ''
  } catch { return '' }
}

type PaymentBrand = 'instapay' | 'vodafone' | 'orange' | 'etisalat' | 'we'

const paymentBrandAssets: Record<PaymentBrand, { src: string; alt: string; className: string }> = {
  instapay: { src: 'https://upload.wikimedia.org/wikipedia/commons/2/20/InstaPay_Logo.png', alt: 'الشعار الرسمي لتطبيق InstaPay', className: 'h-12 w-28' },
  vodafone: { src: 'https://cdn.simpleicons.org/vodafone/E60000', alt: 'شعار Vodafone', className: 'h-9 w-9' },
  orange: { src: 'https://cdn.simpleicons.org/orange/FF7900', alt: 'شعار Orange', className: 'h-9 w-9' },
  etisalat: { src: 'https://www.eand.com.eg/StaticFiles/portal2/etisalat/images/logo/etisalat_logo.svg', alt: 'شعار e&', className: 'h-9 w-12' },
  we: { src: 'https://upload.wikimedia.org/wikipedia/commons/2/20/We_logo.svg', alt: 'شعار WE المصرية للاتصالات', className: 'h-10 w-10' },
}

function PaymentBrandLogo({ brand, className = '' }: { brand: PaymentBrand; className?: string }) {
  const asset = paymentBrandAssets[brand]
  return <img src={asset.src} alt={asset.alt} className={className || asset.className} loading="eager" decoding="async" />
}

export default function PaymentCheckoutPage() {
  const params = useMemo(() => new URLSearchParams(window.location.search), [])
  const purpose = params.get('purpose') || ''
  const returnTo = safeReturnTo(params.get('return_to'))
  const cardDisabledByFlow = params.get('card_disabled') === '1'
  const [method, setMethod] = useState<PaymentMethod>('instapay')
  const [step, setStep] = useState<1 | 2>(1)
  const [manualMethods, setManualMethods] = useState<Record<ManualMethod,string>>({instapay:'',vodafone_cash:''})
  const [cardEnabled, setCardEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [userReady, setUserReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) { setError('إعدادات الاتصال غير مكتملة.'); setLoading(false); return }
      const [{ data: authData }, { data: detailsData, error: detailsError }, { data: gatewayData, error: gatewayError }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc('get_public_payment_details'),
        supabase.functions.invoke('payment-gateway-status'),
      ])
      if (!active) return
      if (!authData.user) { setUserReady(false); setLoading(false); return }
      setUserReady(true)
      if (detailsError) setError('تعذر تحميل بيانات وسائل التحويل المعتمدة.')
      const paymentDetails = detailsData as unknown as { instapay_number?: string | null; vodafone_cash_number?: string | null } | Array<{ instapay_number?: string | null; vodafone_cash_number?: string | null }> | null
      const details = Array.isArray(paymentDetails) ? paymentDetails[0] : paymentDetails
      const nextMethods = {
        instapay: String(details?.instapay_number || '').trim(),
        vodafone_cash: String(details?.vodafone_cash_number || '').trim(),
      }
      setManualMethods(nextMethods)
      const providers = Array.isArray(gatewayData?.enabled_providers) ? gatewayData.enabled_providers as Array<{provider_code?:string}> : []
      setCardEnabled(!gatewayError && providers.some(provider => provider.provider_code === 'paymob') && !cardDisabledByFlow)
      if (!nextMethods.instapay && nextMethods.vodafone_cash) setMethod('vodafone_cash')
      else if (!nextMethods.instapay && !nextMethods.vodafone_cash && !cardDisabledByFlow && providers.some(provider => provider.provider_code === 'paymob')) setMethod('card')
      setLoading(false)
    }
    void load().catch(() => { if (active) { setError('تعذر تحميل خيارات الدفع. حاول مرة أخرى.'); setLoading(false) } })
    return () => { active = false }
  }, [cardDisabledByFlow])

  const available = (method === 'instapay' || method === 'vodafone_cash') ? Boolean(manualMethods[method]) : cardEnabled
  const continueToService = () => {
    if (!returnTo) { setError('تعذر تحديد صفحة الخدمة التي بدأت منها العملية. ارجع إلى الخدمة وابدأ اختيار وسيلة الدفع من جديد.'); return }
    if (!available) { setError('وسيلة الدفع المختارة غير متاحة حاليًا. اختر وسيلة أخرى.'); return }
    const target = new URL(returnTo, window.location.origin)
    target.searchParams.set('payment_method', method === 'card' ? 'online' : 'manual')
    if (method !== 'card') target.searchParams.set('manual_method', method)
    window.location.assign(target.pathname + target.search + target.hash)
  }

  const optionClass = (selected:boolean, disabled=false) => 'group relative flex min-h-[190px] flex-col items-start rounded-[1.5rem] border-2 p-5 text-right transition-all duration-200 ' + (selected ? 'border-[#1769B2] bg-[linear-gradient(145deg,#EAF4FF_0%,#FFFFFF_76%)] ring-4 ring-[#1769B2]/15 shadow-[0_18px_42px_-18px_rgba(23,105,178,.38)]' : 'border-slate-200 bg-white shadow-[0_10px_28px_-22px_rgba(15,23,42,.35)] hover:-translate-y-1 hover:border-[#F2A51A] hover:shadow-lg') + (disabled ? ' cursor-not-allowed opacity-55' : ' cursor-pointer')
  return <main dir="rtl" className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_rgba(242,165,26,.18),_transparent_28%),radial-gradient(ellipse_at_bottom_left,_rgba(23,105,178,.14),_transparent_38%),linear-gradient(145deg,#edf5fd_0%,#f8fafc_55%,#fff8eb_100%)] px-4 py-7 sm:px-6 sm:py-12">
    <div className="mx-auto max-w-4xl">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <PlatformBrand/>
        <a href={returnTo || '/'} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"><ArrowRight size={16}/> الرجوع للخدمة</a>
      </header>
      <section className="overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-[0_35px_100px_-38px_rgba(2,18,38,.55)] ring-1 ring-slate-900/5">
        <div className="relative overflow-hidden bg-[radial-gradient(circle_at_12%_15%,rgba(242,165,26,.28),transparent_25%),linear-gradient(115deg,#082B4F_0%,#12558C_58%,#1769B2_100%)] px-6 py-9 text-white sm:px-10 sm:py-12">
          <div className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full border-[34px] border-white/[0.06]"/>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-4 py-2 text-xs font-extrabold tracking-wide text-emerald-100 shadow-lg shadow-black/10"><ShieldCheck size={16}/> بوابة الدفع الآمنة · My Car عربيتي</span>
          <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">اختر وسيلة الدفع بأمان</h1>
          <p className="mt-3 inline-flex rounded-xl border border-white/10 bg-white/[0.07] px-3 py-2 text-sm font-bold leading-7 text-blue-50">خدمة: {purposeLabels[purpose] || 'خدمة من خدمات My Car عربيتي'}</p>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-blue-100/90">اختر وسيلة الدفع المناسبة. ستعود إلى صفحة الخدمة لاستكمال بيانات العملية وإرسالها للمراجعة، مع الحفاظ على ارتباط الدفع بالخدمة التي بدأت منها.</p>
          <div className="mt-6 flex flex-wrap gap-2 text-[11px] font-bold text-white/90"><span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2"><ShieldCheck size={14} className="text-emerald-300"/> اتصال آمن</span><span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2"><CreditCard size={14} className="text-cyan-200"/> وسائل دفع واضحة</span><span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2"><CheckCircle2 size={14} className="text-orange-200"/> متابعة حالة العملية</span></div>
        </div>
        <div className="space-y-6 bg-[linear-gradient(180deg,#ffffff_0%,#f4f8fd_100%)] p-5 sm:p-9">
          {!userReady && !loading && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-900">سجّل الدخول أولًا لاختيار وسيلة الدفع. <a href={'/?login=1&redirect='+encodeURIComponent(window.location.pathname+window.location.search)} className="underline">تسجيل الدخول</a></div>}
          {loading ? <div className="flex items-center justify-center gap-2 py-10 text-sm font-bold text-slate-500"><LoaderCircle className="animate-spin"/> جارٍ تحميل وسائل الدفع...</div> : userReady && <>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-2 shadow-inner">
              <div className={`flex items-center gap-2 rounded-xl px-3 py-3 ${step===1?'bg-white shadow-sm':''}`}><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black ${step===1?'bg-[#1769B2] text-white':'bg-emerald-100 text-emerald-700'}`}>{step===1?'1':'✓'}</span><span className="text-xs font-extrabold text-slate-800">اختيار وسيلة الدفع</span></div>
              <div className={`flex items-center gap-2 rounded-xl px-3 py-3 ${step===2?'bg-white shadow-sm':''}`}><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black ${step===2?'bg-[#1769B2] text-white':'bg-slate-200 text-slate-600'}`}>2</span><span className={`text-xs font-extrabold ${step===2?'text-slate-800':'text-slate-500'}`}>بيانات وسيلة الدفع</span></div>
            </div>
            {step===1&&<div className="space-y-4">
              <div className="text-right"><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#1769B2]">STEP 01 · PAYMENT METHOD</p><h2 className="mt-1 text-xl font-black text-slate-900">اختر وسيلة الدفع المناسبة لك</h2><p className="mt-1 text-sm text-slate-500">اضغط على الوسيلة لعرض بيانات التحويل والخطوة التالية</p></div>
              <div className="grid gap-4 sm:grid-cols-3">
                <button type="button" disabled={!manualMethods.instapay} aria-pressed={method==='instapay'} onClick={()=>{setMethod('instapay');setStep(2);setError('')}} className={optionClass(method==='instapay',!manualMethods.instapay)}>
                  {method==='instapay'&&<span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2.5 py-1 text-[10px] font-black text-white shadow-md"><CheckCircle2 size={13}/> مختار</span>}<span className="flex h-20 w-full items-center justify-center rounded-2xl border border-[#F2A51A]/35 bg-white px-3 shadow-sm"><PaymentBrandLogo brand="instapay" className="h-16 w-28 object-contain"/></span><b className="mt-3 text-base font-black text-slate-900">إنستا باي</b><span className="mt-1 text-xs leading-6 text-slate-600">تحويل فوري عبر تطبيق InstaPay</span><span className="mt-auto pt-3 text-[11px] font-extrabold text-sky-800">{manualMethods.instapay?'متاح':'غير متاح حاليًا'}</span>
                </button>
                <button type="button" disabled={!manualMethods.vodafone_cash} aria-pressed={method==='vodafone_cash'} onClick={()=>{setMethod('vodafone_cash');setStep(2);setError('')}} className={optionClass(method==='vodafone_cash',!manualMethods.vodafone_cash)}>
                  {method==='vodafone_cash'&&<span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2.5 py-1 text-[10px] font-black text-white shadow-md"><CheckCircle2 size={13}/> مختار</span>}<span className="flex h-20 w-full items-center justify-center rounded-2xl border border-[#F2A51A]/35 bg-white px-3 shadow-sm"><span className="grid w-full grid-cols-4 items-center justify-items-center gap-2">{(['vodafone','orange','etisalat','we'] as const).map(brand=><span key={brand} className="flex h-12 w-full items-center justify-center rounded-xl bg-slate-50"><PaymentBrandLogo brand={brand}/></span>)}</span></span><b className="mt-3 text-base font-black text-slate-900">المحافظ الإلكترونية</b><span className="mt-1 text-xs leading-6 text-slate-600">Vodafone · Orange · e& · WE</span><span className="mt-auto pt-3 text-[11px] font-extrabold text-sky-800">{manualMethods.vodafone_cash?'متاح':'غير متاح حاليًا'}</span>
                </button>
                <button type="button" disabled={!cardEnabled} aria-pressed={method==='card'} onClick={()=>{setMethod('card');setStep(2);setError('')}} className={optionClass(method==='card',!cardEnabled)}>
                  {method==='card'&&<span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2.5 py-1 text-[10px] font-black text-white shadow-md"><CheckCircle2 size={13}/> مختار</span>}<span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[#EAF4FF] to-[#D6E9FB] text-[#1769B2] shadow-inner"><CreditCard size={28}/></span><b className="mt-3 text-base font-black text-slate-900">بطاقة بنكية</b><span className="mt-1 text-xs leading-6 text-slate-600">الدفع بالبطاقات البنكية</span><span className="mt-auto pt-3 text-[11px] font-extrabold text-amber-700">{cardEnabled?'متاح عبر بوابة معتمدة':'الخدمة غير متاحة حاليًا'}</span>
                </button>
              </div>
            </div>}
            {step===2&&<div className="space-y-5 rounded-[1.6rem] border border-blue-100 bg-[linear-gradient(145deg,#f4f9ff_0%,#ffffff_60%,#fff9ed_100%)] p-4 shadow-[0_18px_45px_-32px_rgba(23,105,178,.5)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#1769B2]">STEP 02 · PAYMENT DETAILS</p><h2 className="mt-1 text-xl font-black text-slate-900">{method==='instapay'?'بيانات InstaPay المعتمدة':method==='vodafone_cash'?'بيانات المحافظ الإلكترونية':'الدفع بالبطاقة البنكية'}</h2><p className="mt-1 text-xs leading-6 text-slate-500">راجع بيانات الوسيلة قبل استكمال العملية</p></div><span className="rounded-full bg-blue-100 px-3 py-2 text-xs font-black text-blue-800">الخطوة ٢ من ٢</span></div>
              {method==='instapay'&&<div className="space-y-4"><div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><PaymentBrandLogo brand="instapay" className="h-12 w-24 object-contain"/><div><b className="block text-sm font-black text-slate-900">رقم InstaPay المعتمد</b><span className="text-xs text-slate-500">حوّل المبلغ إلى هذا الرقم</span></div></div><div dir="ltr" className="mt-4 rounded-xl bg-[#edf5fd] px-4 py-4 text-left text-2xl font-black tracking-wider text-slate-900">{manualMethods.instapay}</div></div><div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-950"><b className="block">تنبيه مهم قبل التحويل</b><p className="mt-1">تأكد من اسم المستفيد والرقم قبل إتمام التحويل، واحتفظ بسكرين شوت لنجاح العملية. ستُطلب بيانات التحويل وإثبات الدفع في صفحة استكمال الخدمة.</p></div></div>}
              {method==='vodafone_cash'&&<div className="space-y-4"><div className="grid grid-cols-4 gap-2 rounded-2xl border border-slate-200 bg-white p-3">{(['vodafone','orange','etisalat','we'] as const).map(brand=><div key={brand} className="flex min-h-16 items-center justify-center rounded-xl bg-slate-50 p-2"><PaymentBrandLogo brand={brand}/></div>)}</div><div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm"><b className="block text-sm font-black text-slate-900">رقم المحفظة الإلكترونية المعتمد</b><p className="mt-1 text-xs text-slate-500">ينطبق الرقم المعروض على التحويل للمحافظ المدعومة لدى المنصة</p><div dir="ltr" className="mt-3 rounded-xl bg-[#edf5fd] px-4 py-4 text-left text-2xl font-black tracking-wider text-slate-900">{manualMethods.vodafone_cash}</div></div><div className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm leading-7 text-orange-950"><b className="block">تنبيه المحافظ الإلكترونية</b><p className="mt-1">اختر المحفظة المناسبة من Vodafone Cash أو Orange Cash أو e& Cash أو WE Pay، ثم حوّل المبلغ واحتفظ بسكرين شوت ناجح للعملية. ستُستكمل بيانات التحويل في صفحة الخدمة.</p></div></div>}
              {method==='card'&&<div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-bold leading-7 text-amber-950">{cardEnabled?'سيتم تحويلك إلى بوابة الدفع البنكية المعتمدة بعد المتابعة.':'الخدمة غير متاحة حاليًا. اختر وسيلة تحويل أخرى.'}</div>}
              <div className="flex flex-col-reverse gap-3 sm:flex-row"><button type="button" onClick={()=>setStep(1)} className="min-h-12 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-extrabold text-slate-700 hover:bg-slate-50">تغيير وسيلة الدفع</button><button type="button" onClick={continueToService} disabled={!returnTo||!available} className="min-h-12 flex-1 rounded-xl bg-[linear-gradient(105deg,#0b355d_0%,#1769b2_68%,#f0a51b_145%)] px-6 py-3 text-sm font-black text-white shadow-[0_16px_30px_-14px_rgba(15,59,100,.65)] ring-1 ring-white/20 transition hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50">متابعة واستكمال بيانات الدفع</button></div>
            </div>}
            <div className="rounded-2xl border border-slate-200 bg-[linear-gradient(110deg,#fff8eb,#fff,#edf5fd)] p-4 text-xs leading-6 text-slate-600 shadow-sm"><div className="flex items-center gap-2 text-slate-900"><ShieldCheck size={17} className="text-emerald-600"/><b>حماية ووضوح في كل خطوة</b></div><p className="mt-2">التحويلات عبر InstaPay والمحافظ الإلكترونية تحويلات يدوية وليست دفعًا آليًا؛ أدخل رقم العملية وتاريخ التحويل بعد العودة، ثم تخضع بيانات الدفع لمراجعة الإدارة. لا يتم تفعيل الخدمة بمجرد اختيار الوسيلة.</p></div>
            {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</p>}
            <button type="button" onClick={continueToService} disabled={!returnTo||!available} className="min-h-14 w-full rounded-2xl bg-[linear-gradient(105deg,#0b355d_0%,#1769b2_68%,#f0a51b_145%)] px-6 py-4 text-sm font-black text-white shadow-[0_16px_30px_-14px_rgba(15,59,100,.65)] ring-1 ring-white/20 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50">متابعة واستكمال بيانات الدفع</button>
          </>}
        </div>
      </section>
      <p className="mt-5 text-center text-xs leading-6 text-slate-500">تتم معالجة بيانات البطاقة لدى مزود الدفع فقط. لا تحتفظ My Car بأرقام البطاقات أو رمز الأمان.</p>
    </div>
  </main>
}
