import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, CheckCircle2, ClipboardCheck, CreditCard, Landmark, LockKeyhole, LoaderCircle, ShieldCheck, Smartphone, UploadCloud, WalletCards } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { createMyCarCheckout } from './PaymentMethodChoice'

type ManualMethod = 'instapay' | 'vodafone_cash'
type Method = ManualMethod | 'card'
type Vehicle = { id:string; organization_id:string; make:string; model:string; model_year:number; vehicle_type?:string; governorate?:string; address?:string; license_expiry_date?:string|null; seats?:number|null; transmission?:string|null; with_driver?:boolean; has_gps?:boolean|null; monthly_price_egp?:number|null; yearly_price_egp?:number|null }
type Details = { instapay_number?:string|null; vodafone_cash_number?:string|null }

export default function VehiclePaymentFlowPage() {
  const params = useMemo(() => new URLSearchParams(window.location.search), [])
  const vehicleId = params.get('entity_id') || ''
  const [vehicle,setVehicle] = useState<Vehicle|null>(null)
  const [role,setRole] = useState<'owner'|'supplier'>('owner')
  const [method,setMethod] = useState<Method|null>(null)
  const [details,setDetails] = useState({instapay_number:'',vodafone_cash_number:''})
  const [cardEnabled,setCardEnabled] = useState(false)
  const [registrationFees,setRegistrationFees] = useState({ownerMonthly:150,supplierMonthly:150})
  const [months,setMonths] = useState(1)
  const [reference,setReference] = useState('')
  const [senderMobile,setSenderMobile] = useState('')
  const [senderName,setSenderName] = useState('')
  const [transferDate,setTransferDate] = useState(new Date().toISOString().slice(0,10))
  const [notes,setNotes] = useState('')
  const [coupon,setCoupon] = useState('')
  const [couponMessage,setCouponMessage] = useState<{type:'success'|'error';text:string}|null>(null)
  const [discount,setDiscount] = useState<{code:string;original:number;discount:number;final:number}|null>(null)
  const [proof,setProof] = useState<File|null>(null)
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [success,setSuccess] = useState(false)
  const transferSectionRef = useRef<HTMLDivElement>(null)
  const monthlyFee = role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly
  const amount = monthlyFee * months
  const finalAmount = discount?.code === coupon.trim().toUpperCase() ? discount.final : amount
  const target = role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'

  useEffect(() => {
    if (!method || loading) return
    const frame = window.requestAnimationFrame(() => transferSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    return () => window.cancelAnimationFrame(frame)
  }, [method, loading])

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase || !vehicleId) { setError('بيانات السيارة غير مكتملة.'); setLoading(false); return }
      const [{data:{user},error:authError},{data:vehicleData,error:vehicleError},{data:paymentData},{data:gatewayData,error:gatewayError},{data:feeData}] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('vehicles').select('id,organization_id,make,model,model_year,vehicle_type,governorate,address,license_expiry_date,seats,transmission,with_driver,has_gps,monthly_price_egp,yearly_price_egp').eq('id',vehicleId).maybeSingle(),
        supabase.rpc('get_public_payment_details'),
        supabase.functions.invoke('payment-gateway-status'),
        supabase.from('public_platform_settings').select('owner_vehicle_monthly_fee_egp,supplier_vehicle_registration_fee_egp').eq('id',true).maybeSingle()
      ])
      if (!active) return
      if (authError || !user) { window.location.replace('/?login=1&redirect='+encodeURIComponent(window.location.pathname+window.location.search)); return }
      const accountType = String(user.user_metadata?.organization_type || '')
      const nextRole = accountType === 'fleet_supplier' ? 'supplier' : 'owner'
      setRole(nextRole)
      if (vehicleError || !vehicleData) { setError('تعذر العثور على السيارة المسجلة. ارجع إلى سياراتي وتحقق من حالة التسجيل.'); setLoading(false); return }
      setVehicle(vehicleData as Vehicle)
      if (feeData) setRegistrationFees({ownerMonthly:Number(feeData.owner_vehicle_monthly_fee_egp??150),supplierMonthly:Number(feeData.supplier_vehicle_registration_fee_egp??150)})
      const paymentDetails = (Array.isArray(paymentData) ? paymentData[0] : paymentData) as Details|null
      const nextDetails = {instapay_number:String(paymentDetails?.instapay_number||'').trim(),vodafone_cash_number:String(paymentDetails?.vodafone_cash_number||'').trim()}
      setDetails(nextDetails)
      const providers = Array.isArray(gatewayData?.enabled_providers) ? gatewayData.enabled_providers as Array<{provider_code?:string}> : []
      setCardEnabled(!gatewayError && providers.some(item => item.provider_code === 'paymob'))
      if (!nextDetails.instapay_number && nextDetails.vodafone_cash_number) setMethod('vodafone_cash')
      else if (!nextDetails.instapay_number && !nextDetails.vodafone_cash_number && !gatewayError && providers.some(item=>item.provider_code==='paymob')) setMethod('card')
      setLoading(false)
    }
    void load().catch(()=>{if(active){setError('تعذر تحميل بيانات الدفع. حاول تحديث الصفحة.');setLoading(false)}})
    return ()=>{active=false}
  },[vehicleId])

  async function applyCoupon() {
    if (!supabase || !vehicle) return
    const code=coupon.trim().toUpperCase()
    if (!code) {setDiscount(null);setCouponMessage({type:'error',text:'اكتب كود الخصم أولًا.'});return}
    setSaving(true);setError('');setCouponMessage(null)
    const {data,error:couponError}=await supabase.rpc('preview_discount_code',{p_code:code,p_service:'vehicle_registration',p_reference_id:vehicle.id,p_period:'monthly',p_period_months:months})
    setSaving(false)
    if(couponError||!data){setDiscount(null);setCoupon('');setCouponMessage({type:'error',text:'كود الخصم غير صالح أو منتهي أو غير مخصص لهذه الخدمة.'});return}
    setDiscount({code:String(data.code||code),original:Number(data.original_amount_egp||0),discount:Number(data.discount_amount_egp||0),final:Number(data.final_amount_egp||0)})
    setCouponMessage({type:'success',text:'تم تطبيق كود الخصم بنجاح. المبلغ بعد الخصم: '+Number(data.final_amount_egp||0).toLocaleString('ar-EG')+' جنيه.'})
  }

  async function submitManual(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(!supabase||!vehicle||saving)return
    if(!reference.trim()||!transferDate){setError('أدخل رقم مرجع التحويل وتاريخ التحويل.');return}
    if(method==='vodafone_cash'&&(!/^01[0125][0-9]{8}$/.test(senderMobile.trim())||!senderName.trim())){setError('أدخل رقم موبايل التحويل المصري المكوّن من 11 رقمًا واسم صاحب التحويل.');return}
    if(finalAmount<=0 && discount?.code===coupon.trim().toUpperCase()){
      setSaving(true);setError('')
      const {data:{user}}=await supabase.auth.getUser()
      if(!user){setSaving(false);setError('انتهت جلسة الدخول. سجّل الدخول وحاول مرة أخرى.');return}
      const {error:zeroError}=await supabase.from('vehicle_payment_submissions').insert({
        vehicle_id:vehicle.id,organization_id:vehicle.organization_id,submitted_by:user.id,
        amount_egp:amount,period_months:months,coupon_code:discount.code,
        transfer_method:'online',transfer_reference:'لا يوجد مبلغ مستحق بعد الخصم',proof_path:null,review_status:'pending'
      })
      setSaving(false)
      if(zeroError){setError(zeroError.message);return}
      setSuccess(true);window.setTimeout(()=>window.location.replace(target),6000);return
    }
    const paymentNumber=method==='instapay'?details.instapay_number:details.vodafone_cash_number
    if(!paymentNumber){setError('وسيلة التحويل المختارة غير متاحة حاليًا.');return}
    if(proof&&(!['image/jpeg','image/png','image/webp','application/pdf'].includes(proof.type)||proof.size>5*1024*1024)){setError('الملف المرفق يجب أن يكون JPG أو PNG أو WEBP أو PDF وبحد أقصى 5 ميجابايت.');return}
    setSaving(true);setError('')
    let proofPath:string|null=null
    if(proof){
      const extension=proof.type==='application/pdf'?'pdf':proof.type.split('/')[1].replace('jpeg','jpg')
      proofPath=vehicle.organization_id+'/'+vehicle.id+'/'+crypto.randomUUID()+'.'+extension
      const {error:uploadError}=await supabase.storage.from('payment-proofs').upload(proofPath,proof,{contentType:proof.type,upsert:false})
      if(uploadError){setSaving(false);setError('تعذر رفع سكرين شوت التحويل: '+uploadError.message);return}
    }
    const {data:{user}}=await supabase.auth.getUser()
    if(!user){if(proofPath)await supabase.storage.from('payment-proofs').remove([proofPath]);setSaving(false);setError('انتهت جلسة الدخول. سجّل الدخول وحاول مرة أخرى.');return}
    const {error:insertError}=await supabase.from('vehicle_payment_submissions').insert({
      vehicle_id:vehicle.id,organization_id:vehicle.organization_id,submitted_by:user.id,
      amount_egp:amount,period_months:months,
      coupon_code:discount?.code===coupon.trim().toUpperCase()?discount.code:null,
      transfer_method:method,
      transfer_reference:[method==='vodafone_cash'?'رقم موبايل التحويل: '+senderMobile.trim():null,method==='vodafone_cash'?'اسم صاحب التحويل: '+senderName.trim():null,'رقم العملية: '+reference.trim(),'تاريخ التحويل: '+transferDate,'الملاحظات: '+notes.trim()].filter(Boolean).join(' | '),
      proof_path:proofPath,review_status:'pending'
    })
    if(insertError){if(proofPath)await supabase.storage.from('payment-proofs').remove([proofPath]);setSaving(false);setError(insertError.message.includes('Could not find the table')?'خدمة تسجيل التحويلات غير مفعلة بعد. تواصل مع الدعم.':insertError.message);return}
    setSaving(false);setSuccess(true)
    window.setTimeout(()=>window.location.replace(target),6000)
  }

  async function continueCard() {
    if(!vehicle||!cardEnabled||saving)return
    setSaving(true);setError('')
    try { await createMyCarCheckout({purpose:'vehicle_registration',entityId:vehicle.id,periodMonths:months,couponCode:discount?.code===coupon.trim().toUpperCase()?discount.code:null}) }
    catch(caught){setSaving(false);setError(caught instanceof Error?caught.message:'تعذر بدء الدفع الآمن.')}
  }

  const buttonClass='min-h-12 rounded-xl px-4 py-3 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50'
  const selected='border-2 border-[#1769B2] bg-[#EFF7FF] ring-4 ring-[#1769B2]/15 shadow-[0_12px_30px_-18px_rgba(23,105,178,.38)]'
  return <main dir="rtl" className="flex min-h-screen items-start justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_top_right,rgba(242,165,26,.18),transparent_28%),radial-gradient(ellipse_at_bottom_left,rgba(23,105,178,.14),transparent_38%),linear-gradient(145deg,#edf5fd 0%,#f8fafc 55%,#fff8eb 100%)] px-4 py-8 sm:items-center">
    <section className="w-full max-w-4xl overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-[0_35px_100px_-38px_rgba(2,18,38,.55)] ring-1 ring-slate-900/5">
      <header className="relative isolate overflow-hidden bg-[radial-gradient(circle_at_8%_15%,rgba(242,165,26,.28),transparent_25%),radial-gradient(circle_at_88%_0%,rgba(56,189,248,.22),transparent_28%),linear-gradient(125deg,#082B4F_0%,#12558C_58%,#1769B2_100%)] p-6 text-white sm:p-10"><div className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full border-[30px] border-white/[0.06]"/><div className="pointer-events-none absolute -bottom-24 right-1/3 h-52 w-52 rounded-full border border-white/10"/><div className="relative"><div className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="" className="h-12 w-12 rounded-xl border border-white/15 bg-white/10 p-1 object-contain shadow-lg"/><div><div className="text-xl font-black tracking-tight"><span className="text-white">My Car</span><span className="mr-2 text-orange-400">عربيتي</span></div><p className="mt-1 text-xs font-semibold text-white/90">منصة السيارات للشركات والأساطيل في مصر</p></div></div><span className="hidden items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-2 text-xs font-bold text-emerald-100 sm:inline-flex"><LockKeyhole size={14}/> بيئة دفع آمنة</span></div><p className="mt-7 inline-flex items-center rounded-full border border-orange-300/30 bg-white/[0.08] px-4 py-2 text-xs font-extrabold text-orange-100"><ShieldCheck size={14} className="ml-2"/> MY CAR · مركز الدفع الموحد</p><h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">خطوة واحدة تفصلك عن <span className="text-orange-300">إكمال التسجيل.</span></h1><p className="mt-3 max-w-2xl text-sm leading-7 text-blue-100">اتبع الخطوات الموضحة، واختر طريقة الدفع المناسبة. التحويل اليدوي يُرسل للإدارة للمراجعة قبل اعتماد السيارة.</p><div className="mt-6 flex flex-wrap items-center gap-2 text-xs font-bold text-white/85"><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2"><ShieldCheck size={14} className="text-emerald-300"/> حماية بياناتك</span><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2"><CreditCard size={14} className="text-sky-200"/> خيارات دفع واضحة</span><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2"><ClipboardCheck size={14} className="text-orange-200"/> متابعة حالة الطلب</span></div></div></header>
      <div className="space-y-6 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafd_100%)] p-5 sm:p-9">
        <div className="grid grid-cols-4 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 shadow-inner" aria-label="مراحل تسجيل السيارة">
          <div className="rounded-xl bg-white px-2 py-3 text-center shadow-sm"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-slate-800 sm:text-xs">بيانات السيارة</span></div>
          <div className="rounded-xl bg-white px-2 py-3 text-center shadow-sm"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-slate-800 sm:text-xs">مراجعة البيانات</span></div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-2 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-[#1769B2] text-xs font-black text-white">3</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-blue-900 sm:text-xs">تأكيد الدفع</span></div>
          <div className="rounded-xl px-2 py-3 text-center opacity-60"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-slate-200 text-xs font-black text-slate-600">4</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-slate-500 sm:text-xs">مراجعة الإدارة</span></div>
        </div>
        {loading?<div className="flex items-center justify-center gap-2 py-12 text-sm font-bold text-slate-500"><LoaderCircle className="animate-spin"/> جارٍ تحميل بيانات السيارة ووسائل الدفع...</div>:<>
          {vehicle&&<div className="overflow-hidden rounded-2xl border border-blue-100 bg-[linear-gradient(110deg,#f0f6ff_0%,#ffffff_65%,#fff7ed_100%)] shadow-sm"><div className="flex items-start justify-between gap-3 border-b border-blue-100/80 px-5 py-4"><div><p className="text-[10px] font-black tracking-[.16em] text-[#1769B2]">VEHICLE REVIEW</p><p className="mt-1 text-xs font-bold text-slate-500">المرحلة 2 · مراجعة بيانات السيارة</p><h2 className="mt-1 text-lg font-black text-slate-950">{vehicle.make} {vehicle.model} · {vehicle.model_year}</h2></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-blue-100 bg-white text-[#1769B2]"><ClipboardCheck size={22}/></span></div><div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5"><div className="rounded-xl border border-slate-100 bg-white p-3"><p className="text-[10px] font-bold text-slate-500">نوع السيارة</p><p className="mt-1 text-sm font-extrabold text-slate-900">{vehicle.vehicle_type||'—'}</p></div><div className="rounded-xl border border-slate-100 bg-white p-3"><p className="text-[10px] font-bold text-slate-500">المحافظة</p><p className="mt-1 text-sm font-extrabold text-slate-900">{vehicle.governorate||'—'}</p></div><div className="rounded-xl border border-slate-100 bg-white p-3"><p className="text-[10px] font-bold text-slate-500">عدد المقاعد</p><p className="mt-1 text-sm font-extrabold text-slate-900">{vehicle.seats??'—'}</p></div><div className="rounded-xl border border-slate-100 bg-white p-3"><p className="text-[10px] font-bold text-slate-500">ناقل الحركة</p><p className="mt-1 text-sm font-extrabold text-slate-900">{vehicle.transmission==='manual'?'مانيوال':vehicle.transmission==='automatic'?'أوتوماتيك':vehicle.transmission||'—'}</p></div><div className="rounded-xl border border-slate-100 bg-white p-3"><p className="text-[10px] font-bold text-slate-500">انتهاء الرخصة</p><p className="mt-1 text-sm font-extrabold text-slate-900">{vehicle.license_expiry_date?new Date(vehicle.license_expiry_date+'T00:00:00').toLocaleDateString('ar-EG'):'—'}</p></div><div className="rounded-xl border border-slate-100 bg-white p-3"><p className="text-[10px] font-bold text-slate-500">التجهيزات</p><p className="mt-1 text-sm font-extrabold text-slate-900">{vehicle.with_driver?'بسائق':'بدون سائق'} · {vehicle.has_gps?'GPS متاح':'بدون GPS'}</p></div>{vehicle.address&&<div className="col-span-2 rounded-xl border border-slate-100 bg-white p-3 sm:col-span-3"><p className="text-[10px] font-bold text-slate-500">العنوان التفصيلي</p><p className="mt-1 text-sm font-extrabold text-slate-900">{vehicle.address}</p></div>}</div><div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:mx-5"><span className="text-xs font-bold text-amber-950">رسوم التسجيل: {`${monthlyFee.toLocaleString('ar-EG')} جنيه شهريًا لكل سيارة`}</span><span className="text-[10px] font-extrabold text-amber-800">راجع البيانات قبل الدفع</span></div></div>}
          <div className="relative overflow-hidden rounded-[1.6rem] border border-slate-800 bg-[radial-gradient(circle_at_0%_0%,rgba(56,189,248,.2),transparent_35%),linear-gradient(115deg,#07182b_0%,#102f50_65%,#174b70_100%)] p-5 text-white shadow-[0_22px_55px_-30px_rgba(7,24,43,.8)] sm:p-6"><div className="absolute -left-10 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.05]"/><div className="relative flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold text-sky-100/80">ملخص رسوم التسجيل</p><p className="mt-2 text-3xl font-black tracking-tight" dir="rtl">{finalAmount.toLocaleString('ar-EG')} <span className="text-base font-bold text-sky-100">جنيه</span></p><p className="mt-1 text-xs font-semibold text-sky-100/75">{'رسوم التسجيل لمدة '+months+' '+(months===1?'شهر':months===2?'شهرين':'أشهر')}</p></div><span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/10 text-orange-300"><WalletCards size={25}/></span></div><div className="relative mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-3 text-xs font-semibold text-sky-100/85"><span>القيمة قبل الخصم: {amount.toLocaleString('ar-EG')} جنيه</span>{discount?.code===coupon.trim().toUpperCase()&&<span className="text-emerald-300">قيمة الخصم: {discount.discount.toLocaleString('ar-EG')} جنيه</span>}<span className="inline-flex items-center gap-1"><ShieldCheck size={14}/> لا توجد رسوم مخفية</span></div></div>
          <div className="mb-1 flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-black uppercase tracking-[.16em] text-[#1769B2]">PAYMENT OPTIONS</p><h2 className="mt-1 text-xl font-black text-slate-900">اختر طريقة الدفع المناسبة</h2><p className="mt-1 text-xs font-medium text-slate-500">اختر وسيلة الدفع، وستظهر لك الخطوات والبيانات المطلوبة لإتمام العملية</p></div><span className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-[11px] font-extrabold text-emerald-700"><LockKeyhole size={13}/> اختيار آمن</span></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <button type="button" disabled={!details.instapay_number} aria-pressed={method==='instapay'} onClick={()=>setMethod('instapay')} className={buttonClass+' relative flex min-h-[176px] flex-col items-center justify-center gap-3 rounded-[1.4rem] border-2 p-4 text-center shadow-[0_10px_28px_-22px_rgba(15,23,42,.5)] transition duration-300 hover:-translate-y-1 '+(method==='instapay'?selected:'border-slate-200 bg-[linear-gradient(145deg,#ffffff,#f8fbff)] hover:border-[#F2A51A] hover:shadow-[0_18px_38px_-22px_rgba(23,105,178,.5)]')+' disabled:cursor-not-allowed disabled:opacity-50'}>
              {method==='instapay'&&<span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2 py-1 text-[10px] font-black text-white"><CheckCircle2 size={12}/> مختار</span>}
              <span className="flex h-12 w-20 items-center justify-center rounded-xl bg-white p-1"><img src="https://play-lh.googleusercontent.com/_ks0_XUbrZOkeiXkjaiZEK1S-j1skuQgF1E8S3ff702CoVyaiGnbfXPK74WjgxMk0Q4v2hlhu8WTHxp52Wq0=w240-h480" alt="شعار InstaPay الرسمي" loading="eager" className="h-full w-full object-contain" /></span><b className="text-sm font-black text-slate-900">إنستا باي</b><span className="max-w-full text-[11px] font-semibold leading-5 text-slate-500">{details.instapay_number?'تحويل مباشر عبر تطبيق InstaPay':'غير متاح حاليًا'}</span>
            </button>
            <button type="button" disabled={!details.vodafone_cash_number} aria-pressed={method==='vodafone_cash'} onClick={()=>setMethod('vodafone_cash')} className={buttonClass+' relative flex min-h-[176px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3 text-center transition '+(method==='vodafone_cash'?selected:'border-slate-200 bg-white hover:border-[#F2A51A] hover:shadow-md')+' disabled:cursor-not-allowed disabled:opacity-50'}>
              {method==='vodafone_cash'&&<span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2 py-1 text-[10px] font-black text-white"><CheckCircle2 size={12}/> مختار</span>}
              <span className="grid h-12 w-full grid-cols-4 items-center justify-items-center gap-1 rounded-xl bg-white px-2"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Vodafone_logo_2017.svg" alt="Vodafone" loading="lazy" className="h-7 w-full object-contain" /><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Orange_logo.svg" alt="Orange" loading="lazy" className="h-7 w-full object-contain" /><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Etisalat_EN_Logo.svg" alt="e&" loading="lazy" className="h-7 w-full object-contain" /><img src="https://commons.wikimedia.org/wiki/Special:FilePath/We_logo.svg" alt="WE" loading="lazy" className="h-8 w-8 object-contain" /></span><b className="text-sm font-black text-slate-900">المحافظ الإلكترونية</b><span className="max-w-full text-[11px] font-semibold leading-5 text-slate-500">{details.vodafone_cash_number?'فودافون · أورنج · e& · WE':'غير متاحة حاليًا'}</span>
            </button>
            <button type="button" disabled={!cardEnabled} aria-pressed={method==='card'} onClick={()=>setMethod('card')} className={buttonClass+' relative flex min-h-[176px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3 text-center transition '+(method==='card'?selected:'border-slate-200 bg-white hover:border-[#F2A51A] hover:shadow-md')+' disabled:cursor-not-allowed disabled:opacity-50'}>
              {method==='card'&&<span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2 py-1 text-[10px] font-black text-white"><CheckCircle2 size={12}/> مختار</span>}
              <span className="grid h-12 w-20 place-items-center rounded-xl bg-[#F4F8FF] text-[#1769B2]"><CreditCard size={28}/></span><b className="text-sm font-black text-slate-900">البطاقات البنكية</b><span className="max-w-full text-[11px] font-semibold leading-5 text-slate-500">{cardEnabled?'دفع إلكتروني عبر بوابة آمنة':'غير متاحة حاليًا'}</span>
            </button>
          </div>
          {method&&<div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs font-semibold leading-6 text-slate-700">تم اختيار وسيلة الدفع. أكمل البيانات الظاهرة أدناه فقط.</div>}
          {<label className="block text-sm font-bold text-slate-800">مدة التسجيل<select value={months} onChange={e=>{setMonths(Number(e.target.value));setDiscount(null)}} className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-white px-3"><option value={1}>شهر واحد — {monthlyFee.toLocaleString('ar-EG')} جنيه</option><option value={3}>3 شهور — {(monthlyFee*3).toLocaleString('ar-EG')} جنيه</option><option value={6}>6 شهور — {(monthlyFee*6).toLocaleString('ar-EG')} جنيه</option><option value={12}>12 شهرًا — {(monthlyFee*12).toLocaleString('ar-EG')} جنيه</option></select></label>}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><label className="block text-sm font-bold text-slate-800">كود الخصم (اختياري)</label><div className="mt-2 flex gap-2"><input value={coupon} onChange={e=>{setCoupon(e.target.value.toUpperCase());setDiscount(null);setCouponMessage(null)}} placeholder="أدخل كود الخصم" aria-describedby={couponMessage?'vehicle-coupon-message':undefined} aria-invalid={couponMessage?.type==='error'} className={'h-12 box-border min-w-0 flex-1 rounded-xl border px-3 text-sm uppercase outline-none transition focus:ring-4 '+(couponMessage?.type==='error'?'border-rose-300 focus:border-rose-400 focus:ring-rose-100':couponMessage?.type==='success'?'border-emerald-300 focus:border-emerald-400 focus:ring-emerald-100':'border-slate-200 focus:border-blue-500 focus:ring-blue-100')}/><button type="button" disabled={saving} onClick={()=>void applyCoupon()} className="h-12 shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-5 text-sm font-extrabold text-blue-800 transition hover:bg-blue-100 disabled:opacity-50">تطبيق الكود</button></div>{couponMessage&&<p id="vehicle-coupon-message" role="status" className={'mt-2 text-sm font-bold '+(couponMessage.type==='success'?'text-emerald-700':'text-rose-700')}>{couponMessage.text}</p>}</div>
          {method&&<div ref={transferSectionRef} id="payment-details" className="scroll-mt-5 rounded-[1.7rem] border border-slate-200 bg-[linear-gradient(145deg,#f8fbff_0%,#ffffff_58%,#fffaf1_100%)] p-4 shadow-[0_20px_55px_-38px_rgba(7,24,43,.55)] sm:p-6"><div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200 pb-4"><div><p className="text-[10px] font-black tracking-[.18em] text-[#1769B2]">SECURE CHECKOUT</p><h2 className="mt-1 text-lg font-black text-slate-900">{method==='card'?'إتمام الدفع الإلكتروني':'بيانات التحويل وتأكيد الدفع'}</h2><p className="mt-1 text-xs font-semibold text-slate-500">{method==='card'?'استكمل الدفع من خلال بوابة الدفع الآمنة':'بعد إتمام التحويل، سجّل بيانات العملية وأرسلها للمراجعة'}</p></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-blue-100 bg-white text-[#1769B2] shadow-sm">{method==='card'?<CreditCard size={22}/>:<ClipboardCheck size={22}/>}</span></div>{(method==='card'?<div className="space-y-3"><div className="rounded-2xl border border-indigo-100 bg-[linear-gradient(110deg,#eef2ff,#ffffff)] p-5"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-100 text-indigo-800"><LockKeyhole size={21}/></span><div><b className="block text-sm font-black text-slate-900">دفع إلكتروني محمي</b><small className="text-xs font-semibold text-slate-500">ستنتقل إلى بوابة مزود الدفع لإتمام العملية</small></div></div><p className="mt-3 text-sm leading-7 text-slate-700">لن تحتفظ My Car ببيانات بطاقتك البنكية. لا يتم تأكيد الدفع إلا بعد استلام إشعار نجاح موثوق من بوابة الدفع.</p></div><button type="button" disabled={!cardEnabled||saving} onClick={()=>void continueCard()} className={buttonClass+' w-full rounded-2xl bg-[linear-gradient(105deg,#071b31_0%,#124a7d_65%,#1767a6_100%)] text-white shadow-[0_16px_30px_-14px_rgba(15,59,100,.65)] hover:-translate-y-0.5 hover:shadow-xl'}>{saving?'جارٍ تجهيز الدفع الآمن...':'الانتقال إلى الدفع الآمن بالبطاقة'}</button></div>:<form onSubmit={event=>void submitManual(event)} className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-sky-200 bg-[linear-gradient(115deg,#eff8ff_0%,#ffffff_70%,#fff7ed_100%)] shadow-sm"><div className="flex items-center gap-3 border-b border-sky-100 px-4 py-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-100 text-sky-800">{method==='instapay'?<Landmark size={20}/>:<Smartphone size={20}/>}</span><div><b className="block text-sm font-black text-slate-900">بيانات التحويل المعتمدة</b><small className="text-xs font-semibold text-slate-500">حوّل المبلغ أولًا ثم أكمل بيانات العملية</small></div></div><div className="p-4"><p className="text-[11px] font-bold text-slate-500">رقم التحويل</p><div className="mt-2 rounded-xl border border-sky-100 bg-white px-4 py-3 text-lg font-black tracking-wide text-slate-900 shadow-inner" dir="ltr">{method==='instapay'?details.instapay_number:details.vodafone_cash_number}</div><p className="mt-2 text-xs leading-6 text-slate-600">يرجى مراجعة رقم المستلم وإتمام التحويل قبل تسجيل بيانات العملية.</p></div></div>
            <label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><ClipboardCheck size={16} className="text-sky-700"/> رقم العملية <span className="text-rose-600">*</span></span><input required value={reference} onChange={e=>setReference(e.target.value)} minLength={3} maxLength={100} placeholder="اكتب رقم مرجع التحويل" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
            {method==='vodafone_cash'&&<><label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><Smartphone size={16} className="text-sky-700"/> رقم موبايل التحويل <span className="text-rose-600">*</span></span><input required type="tel" inputMode="numeric" dir="ltr" value={senderMobile} onChange={e=>setSenderMobile(e.target.value.replace(/[^0-9+]/g,''))} minLength={11} maxLength={15} placeholder="01XXXXXXXXX" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 text-left outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label><label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><ClipboardCheck size={16} className="text-sky-700"/> اسم صاحب التحويل <span className="text-rose-600">*</span></span><input required value={senderName} onChange={e=>setSenderName(e.target.value)} maxLength={120} placeholder="اكتب الاسم المسجل به المحفظة" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label></>}
            <label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><CalendarDays size={16} className="text-sky-700"/> تاريخ تنفيذ التحويل <span className="text-rose-600">*</span></span><input required type="date" max={new Date().toISOString().slice(0,10)} value={transferDate} onChange={e=>setTransferDate(e.target.value)} className="mt-2 h-12 w-full box-border min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
            <label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><UploadCloud size={16} className="text-sky-700"/> سكرين شوت التحويل <span className="text-xs font-semibold text-slate-400">(اختياري)</span></span><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setProof(e.target.files?.[0]||null)} className="mt-2 h-12 w-full box-border min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-1 text-sm leading-10 file:ml-2 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-2 file:text-xs file:font-extrabold file:leading-5 file:text-sky-800"/><small className="mt-1 block text-xs font-medium text-slate-500">ارفع سكرين شوت لعملية الدفع توضح نجاح التحويل · JPG أو PNG أو WEBP أو PDF · بحد أقصى 5 ميجابايت</small></label>
            <label className="block text-sm font-extrabold text-slate-800">ملاحظات إضافية <span className="text-xs font-semibold text-slate-400">(اختياري)</span><input type="text" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="أضف أي توضيح متعلق بعملية التحويل" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
            <p className="text-xs leading-6 text-slate-500">بعد إرسال بيانات التحويل، سيصلك تحديث بحالة طلبك.</p>
            <button type="submit" disabled={saving} className="relative z-10 block min-h-[58px] w-full cursor-pointer rounded-2xl border-2 border-[#0b2948] bg-[#0b2948] px-5 py-4 text-center text-base font-black leading-7 text-white opacity-100 shadow-[0_14px_30px_-12px_rgba(11,41,72,.65)] transition hover:-translate-y-0.5 hover:bg-[#124a7d] hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-wait disabled:bg-slate-500 disabled:opacity-100">{saving?'جارٍ إرسال بيانات الدفع...':'تأكيد التحويل وإرسال السيارة للمراجعة'}</button>
          </form>)}</div>}
          {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</p>}
        </>}
      </div>
    </section>
    {success&&<div className="fixed inset-0 z-[200] grid place-items-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-md"><section role="alertdialog" aria-modal="true" aria-labelledby="vehicle-payment-success-title" className="my-auto w-full max-w-lg overflow-hidden rounded-[2rem] border border-emerald-100 bg-white shadow-[0_30px_100px_-25px_rgba(2,20,45,.65)]"><div className="bg-[linear-gradient(120deg,#063b35,#087b69,#0d8e7b)] px-6 py-7 text-center text-white"><div className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-white/20 bg-white/15 text-white shadow-lg"><CheckCircle2 size={43}/></div><p className="mt-4 text-[10px] font-black tracking-[.2em] text-emerald-100">MY CAR · REGISTRATION COMPLETE</p><h2 id="vehicle-payment-success-title" className="mt-2 text-2xl font-black leading-9">تم استلام طلب تسجيل سيارتك</h2><p className="mt-2 text-sm font-semibold leading-7 text-emerald-50">وصلتنا بيانات التحويل بنجاح، وطلبك الآن في انتظار مراجعة الإدارة.</p></div><div className="space-y-4 p-6 sm:p-7"><div className="grid grid-cols-4 gap-2" aria-label="اكتمال مراحل تسجيل السيارة"><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">البيانات</span></div><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">المراجعة</span></div><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">الدفع</span></div><div className="rounded-xl border border-amber-200 bg-amber-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-amber-500 text-xs font-black text-white">4</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-amber-900">مراجعة الإدارة</span></div></div><div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-right"><div className="flex items-center gap-2 text-sm font-black text-amber-950"><ClipboardCheck size={18}/> الحالة الحالية: قيد مراجعة الإدارة</div><p className="mt-2 text-xs leading-6 text-amber-900">سيتم فحص بيانات السيارة والتحقق من بيانات الدفع قبل اعتماد السيارة وإتاحتها للشركات. يمكنك متابعة التحديثات من صفحة «سياراتي».</p></div><button type="button" onClick={()=>window.location.replace(target)} className="min-h-13 w-full rounded-xl bg-[#0b2948] px-5 py-3 text-sm font-black text-white shadow-lg transition hover:bg-[#124a7d]">الانتقال إلى سياراتي ومتابعة الطلب</button><p className="text-center text-[11px] font-semibold text-slate-500">سيتم تحويلك تلقائيًا خلال لحظات إذا لم تضغط على الزر.</p></div></section></div>}
  </main>
}
