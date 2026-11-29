import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Clock3, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import PlatformBrand from './PlatformBrand'

type Payment = {
  id:string
  purpose:string
  entity_id:string
  status:string
  amount_due:number
  currency:string
  provider_reference:string|null
  created_at:string
  paid_at:string|null
  updated_at:string
}

const labels:Record<string,{title:string;body:string;icon:typeof CheckCircle2;tone:string}> = {
  paid:{title:'تم تأكيد الدفع الإلكتروني',body:'وصل تأكيد بوابة الدفع بنجاح. تظل الخدمة خاضعة لمراجعة واعتماد إدارة My Car قبل التفعيل.',icon:CheckCircle2,tone:'emerald'},
  pending:{title:'جاري تأكيد عملية الدفع',body:'قد يستغرق وصول تأكيد بوابة الدفع بعض الوقت. لا تعِد الدفع قبل تحديث الحالة لتجنب تكرار العملية.',icon:Clock3,tone:'amber'},
  created:{title:'عملية الدفع قيد التجهيز',body:'تم إنشاء طلب الدفع، وجارٍ تجهيز رابط الدفع أو انتظار رد بوابة الدفع.',icon:Clock3,tone:'blue'},
  failed:{title:'لم تكتمل عملية الدفع',body:'لم يتم تأكيد الدفع. يمكنك المحاولة مرة أخرى من صفحة الخدمة أو استخدام التحويل اليدوي.',icon:XCircle,tone:'rose'},
  expired:{title:'انتهت صلاحية رابط الدفع',body:'انتهت صلاحية رابط الدفع. ارجع إلى صفحة الخدمة لإنشاء محاولة دفع جديدة.',icon:XCircle,tone:'rose'},
  cancelled:{title:'تم إلغاء عملية الدفع',body:'لم يتم تحصيل أي مبلغ من خلال هذه العملية. يمكنك الرجوع إلى الخدمة واختيار طريقة دفع أخرى.',icon:XCircle,tone:'slate'},
}

export default function PaymentResultPage(){
  const paymentId=new URLSearchParams(window.location.search).get('payment_id')||''
  const [payment,setPayment]=useState<Payment|null>(null)
  const [accountRole,setAccountRole]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [refreshing,setRefreshing]=useState(false)
  const load=useCallback(async()=>{
    if(!supabase||!paymentId){setError('رابط متابعة الدفع غير مكتمل.');setLoading(false);return}
    const {data:{user},error:authError}=await supabase.auth.getUser()
    if(authError||!user){window.location.replace('/?login=1&redirect='+encodeURIComponent(window.location.pathname+window.location.search));return}
    setAccountRole(String(user.user_metadata?.organization_type||''))
    const {data,error:queryError}=await supabase.from('payments').select('id,purpose,entity_id,status,amount_due,currency,provider_reference,created_at,paid_at,updated_at').eq('id',paymentId).maybeSingle()
    if(queryError){setError('تعذر قراءة حالة الدفع. حدّث الصفحة بعد قليل أو تواصل مع الدعم.');setLoading(false);return}
    if(!data){setError('لم يتم العثور على عملية الدفع لهذا الحساب.');setLoading(false);return}
    setPayment(data as Payment);setError('');setLoading(false)
  },[paymentId])
  useEffect(()=>{void load()},[load])
  useEffect(()=>{
    if(!payment||!['created','pending'].includes(payment.status))return
    const timer=window.setInterval(()=>{void load()},5000)
    return()=>window.clearInterval(timer)
  },[payment?.status,load])
  useEffect(()=>{
    if(payment?.purpose!=='vehicle_registration'||payment.status!=='paid')return
    const destination=accountRole==='fleet_supplier'?'/workspace/supplier/vehicles':'/workspace/owner/vehicles'
    const timer=window.setTimeout(()=>window.location.replace(destination),6000)
    return()=>window.clearTimeout(timer)
  },[payment?.purpose,payment?.status,accountRole])
  async function refresh(){setRefreshing(true);await load();setRefreshing(false)}
  const state=payment?(payment.purpose==='vehicle_registration'&&payment.status==='paid'?{...labels.paid,title:'تم تأكيد دفع رسوم تسجيل سيارتك',body:'تم تأكيد الدفع الإلكتروني بنجاح. اكتملت خطوة الدفع، وانتقل طلب تسجيل سيارتك إلى مراجعة إدارة My Car قبل اعتمادها وإتاحتها للشركات.'}:labels[payment.status]||labels.pending):null
  const StateIcon=state?.icon||Clock3
  const amount=payment?new Intl.NumberFormat('ar-EG',{style:'currency',currency:payment.currency||'EGP',maximumFractionDigits:2}).format(Number(payment.amount_due)||0):''
  const backHref=payment?.purpose==='company_subscription'?'/workspace/company/subscriptions':payment?.purpose==='managed_sourcing_request'||payment?.purpose==='managed_sourcing_subscription'?'/workspace/company/managed-sourcing':payment?.purpose==='advertising'||payment?.purpose==='featured_advertising'?'/workspace/advertising-plans':payment?.purpose==='vehicle_registration'?(accountRole==='fleet_supplier'?'/workspace/supplier/vehicles':'/workspace/owner/vehicles'):'/'
  const tone=state?.tone||'blue'
  return <main dir="rtl" className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,.12),transparent_35%),linear-gradient(180deg,#f8fafc,#eef4fb)] px-4 py-8 text-slate-900">
    <section className="w-full max-w-2xl overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-[0_35px_100px_-38px_rgba(7,29,56,.42)] ring-1 ring-slate-900/5">
      <div className="bg-gradient-to-l from-[#071d38] via-[#123b68] to-[#087eae] p-6 text-white sm:p-8"><PlatformBrand compact/><p className="mt-5 text-xs font-bold text-blue-100">متابعة الدفع الإلكتروني</p><h1 className="mt-2 text-2xl font-black sm:text-3xl">حالة عملية الدفع</h1><p className="mt-2 text-sm leading-7 text-blue-100">تابع تأكيد العملية وحالة مراجعة الخدمة من مكان واحد.</p></div>
      <div className="space-y-5 bg-[linear-gradient(180deg,#ffffff_0%,#f7faff_100%)] p-5 sm:p-8">
        {loading?<div className="py-12 text-center text-slate-500"><RefreshCw className="mx-auto mb-3 animate-spin"/>جارٍ تحميل حالة الدفع...</div>:error?<div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm leading-7 text-rose-800">{error}</div>:payment&&state?<>{payment.purpose==='vehicle_registration'&&<div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="mb-3 flex items-center justify-between gap-3"><div><p className="text-xs font-black tracking-wide text-blue-700">رحلة تسجيل السيارة</p><p className="mt-1 text-xs font-semibold text-slate-500">تم تحديث المرحلة حسب حالة عملية الدفع</p></div><span className={'rounded-full px-3 py-1.5 text-[11px] font-extrabold '+(payment.status==='paid'?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-800')}>{payment.status==='paid'?'تم تأكيد الدفع':'في انتظار تأكيد الدفع'}</span></div><div className="grid grid-cols-4 gap-2"><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">البيانات</span></div><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">المراجعة</span></div><div className={'rounded-xl px-1 py-3 text-center '+(payment.status==='paid'?'bg-emerald-50':'border border-blue-200 bg-blue-50')}><span className={'mx-auto grid h-7 w-7 place-items-center rounded-full text-xs font-black text-white '+(payment.status==='paid'?'bg-emerald-600':'bg-blue-700')}>{payment.status==='paid'?'✓':'3'}</span><span className={'mt-2 block text-[10px] font-extrabold leading-4 '+(payment.status==='paid'?'text-emerald-900':'text-blue-900')}>الدفع</span></div><div className={'rounded-xl px-1 py-3 text-center '+(payment.status==='paid'?'border border-amber-200 bg-amber-50':'bg-slate-50')}><span className={'mx-auto grid h-7 w-7 place-items-center rounded-full text-xs font-black '+(payment.status==='paid'?'bg-amber-500 text-white':'bg-slate-200 text-slate-600')}>4</span><span className={'mt-2 block text-[10px] font-extrabold leading-4 '+(payment.status==='paid'?'text-amber-900':'text-slate-500')}>مراجعة الإدارة</span></div></div></div>}<div className={`rounded-2xl border p-5 ${tone==='emerald'?'border-emerald-200 bg-emerald-50 text-emerald-950':tone==='amber'?'border-amber-200 bg-amber-50 text-amber-950':tone==='rose'?'border-rose-200 bg-rose-50 text-rose-950':tone==='slate'?'border-slate-200 bg-slate-50 text-slate-900':'border-blue-200 bg-blue-50 text-blue-950'}`}><div className="flex items-start gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/80"><StateIcon size={25}/></span><div><h2 className="text-lg font-black">{state.title}</h2><p className="mt-2 text-sm leading-7">{state.body}</p></div></div></div><div className="grid gap-3 sm:grid-cols-2"><div className="relative overflow-hidden rounded-2xl border border-blue-200 bg-[radial-gradient(circle_at_0%_0%,rgba(249,115,22,.13),transparent_38%),linear-gradient(120deg,#071d38_0%,#123b68_70%,#1767a6_100%)] p-5 text-white shadow-[0_18px_38px_-22px_rgba(7,29,56,.65)]"><span className="absolute -left-7 -top-8 h-28 w-28 rounded-full border-[15px] border-white/[0.07]"/><p className="relative text-xs font-bold text-blue-100">إجمالي المبلغ</p><p className="relative mt-2 text-2xl font-black tracking-tight">{amount}</p><p className="relative mt-2 text-[11px] font-semibold text-blue-100/80">قيمة عملية الدفع المسجلة</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_30px_-25px_rgba(15,23,42,.4)]"><p className="text-xs font-bold text-slate-500">رقم العملية داخل My Car</p><p dir="ltr" className="mt-2 break-all text-lg font-black tracking-wider text-slate-900">{payment.id.slice(0,8).toUpperCase()}</p><p className="mt-2 text-[11px] font-semibold text-slate-500">احتفظ بالرقم للرجوع إلى تفاصيل العملية</p></div></div><div className="rounded-2xl border border-blue-100 bg-[linear-gradient(115deg,#eff6ff_0%,#ffffff_72%,#fff7ed_100%)] p-5 text-sm leading-7 text-blue-950 shadow-sm"><div className="flex items-center gap-2 font-extrabold"><ShieldCheck size={18}/> حماية ومراجعة</div><p className="mt-2">لا يتم تفعيل أي اشتراك أو إعلان أو خدمة تسجيل تلقائيًا لمجرد العودة من صفحة الدفع. تأكيد بوابة الدفع يتم التحقق منه على الخادم، ثم تراجع الإدارة استحقاق الخدمة قبل التفعيل.</p></div><p className="text-xs text-slate-500">آخر تحديث: {new Date(payment.updated_at).toLocaleString('ar-EG')}</p></>:null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row"><a href={backHref} className="inline-flex min-h-13 flex-1 items-center justify-center rounded-xl bg-[linear-gradient(105deg,#071b31_0%,#124a7d_65%,#1767a6_100%)] px-5 py-3 font-extrabold text-white shadow-[0_14px_28px_-14px_rgba(15,59,100,.65)] transition hover:-translate-y-0.5 hover:shadow-xl">العودة إلى الخدمة</a><button type="button" onClick={()=>void refresh()} disabled={refreshing||loading} className="inline-flex min-h-13 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 disabled:opacity-50"><RefreshCw size={17} className={refreshing?'animate-spin':''}/> تحديث الحالة</button></div>
      </div>
    </section>
  </main>
}
