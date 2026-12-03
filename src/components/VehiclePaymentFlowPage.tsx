import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, CheckCircle2, ClipboardCheck, CreditCard, Landmark, LockKeyhole, LoaderCircle, ShieldCheck, Smartphone, UploadCloud, CarFront } from 'lucide-react'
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
  const [showPaymentDetails,setShowPaymentDetails] = useState(false)
  const [details,setDetails] = useState({instapay_number:'',vodafone_cash_number:''})
  const cardEnabled = false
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
    if (!method || !showPaymentDetails || loading) return
    const frame = window.requestAnimationFrame(() => transferSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    return () => window.cancelAnimationFrame(frame)
  }, [method, showPaymentDetails, loading])

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase || !vehicleId) { setError('بيانات السيارة غير مكتملة.'); setLoading(false); return }
      const [{data:{user},error:authError},{data:vehicleData,error:vehicleError},{data:paymentData},{data:feeData}] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('vehicles').select('id,organization_id,make,model,model_year,vehicle_type,governorate,address,license_expiry_date,seats,transmission,with_driver,has_gps,monthly_price_egp,yearly_price_egp').eq('id',vehicleId).maybeSingle(),
        supabase.rpc('get_public_payment_details'),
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
      if (!nextDetails.instapay_number && nextDetails.vodafone_cash_number) setMethod('vodafone_cash')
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
  return <main dir="rtl" className="min-h-screen bg-[#eef3ff] px-0 py-0">
    <section className="mx-auto min-h-screen w-full max-w-2xl overflow-hidden rounded-none border border-white/70 bg-white shadow-[0_25px_90px_-35px_rgba(4,29,67,.35)] ring-1 ring-slate-900/5 sm:rounded-[2rem]">
      <header className="relative isolate h-[108px] overflow-hidden bg-[linear-gradient(112deg,#002653_0%,#063b78_52%,#001e49_100%)] px-5 pb-7 pt-5 text-white sm:h-[138px]">
        <div className="pointer-events-none absolute -left-16 -top-24 h-48 w-48 rounded-full border-[10px] border-orange-500"/><div className="pointer-events-none absolute -left-8 bottom-1 h-24 w-64 rounded-full bg-gradient-to-r from-blue-500/20 to-transparent blur-xl"/><CarFront size={124} strokeWidth={1.2} className="pointer-events-none absolute bottom-0 left-3 text-blue-300 opacity-20"/>
        <div dir="ltr" className="relative z-10 flex items-center justify-end gap-3 pt-0.5"><div className="min-w-0 text-right"><p dir="ltr" className="flex items-center justify-end gap-2 whitespace-nowrap text-xl font-black tracking-tight sm:text-3xl"><span dir="rtl" className="text-cyan-400">عربيتي</span><span dir="ltr" className="text-white">My Car</span></p><p dir="rtl" className="mt-1 text-sm font-semibold text-white/95 sm:text-base">{role === 'supplier' ? 'مدفوعات مورد الأسطول' : 'مدفوعات مالك السيارة'}</p></div><span className="grid h-[54px] w-[54px] shrink-0 place-items-center overflow-hidden rounded-[1.3rem] border-2 border-white/65 bg-white/95 p-1 shadow-[0_0_24px_rgba(105,185,255,.16)]"><img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="My Car عربيتي" className="h-full w-full object-contain"/></span></div>
        <div className="pointer-events-none absolute -bottom-7 -right-8 h-12 w-[110%] rounded-[50%] bg-[#eef3ff]"/><div className="pointer-events-none absolute bottom-0 left-0 h-1.5 w-44 -rotate-[17deg] rounded-full bg-orange-500"/>
            </header>
      <div className="space-y-3 bg-[linear-gradient(180deg,#eef3ff_0%,#f7f9ff_50%,#ffffff_100%)] px-3 pb-4 pt-2 sm:space-y-4 sm:px-7">
        {loading?<div className="flex items-center justify-center gap-2 py-16 text-sm font-bold text-slate-500"><LoaderCircle className="animate-spin"/> جارٍ تحميل بيانات السيارة ووسائل الدفع...</div>:<>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-1 py-1" aria-label="خطوات الدفع">
            <div className={'flex flex-col items-center gap-1 '+(showPaymentDetails?'opacity-60':'')}><span className={'grid h-9 w-9 place-items-center rounded-full text-base font-black '+(showPaymentDetails?'bg-slate-200 text-slate-600':'bg-[#0877e8] text-white shadow-[0_5px_16px_rgba(0,105,230,.3)]')}>{showPaymentDetails?'✓':'1'}</span><b className="text-xs font-bold text-[#082e62]">اختيار وسيلة الدفع</b></div>
            <span className="mb-6 h-1.5 w-full max-w-28 rounded-full bg-[#c9d7f1]"><span className={'block h-full rounded-full transition-all '+(showPaymentDetails?'w-full bg-[#0877e8]':'w-1/2 bg-[#0877e8]')}/></span>
            <div className={'flex flex-col items-center gap-1.5 '+(showPaymentDetails?'':'opacity-60')}><span className={'grid h-12 w-12 place-items-center rounded-full text-xl font-black '+(showPaymentDetails?'bg-[#0877e8] text-white shadow-[0_5px_16px_rgba(0,105,230,.3)]':'bg-slate-200 text-slate-600')}>2</span><b className="text-xs font-bold text-[#082e62]">تأكيد الدفع</b></div>
          </div>
                    {vehicle&&<details className="group rounded-xl border border-blue-100 bg-white/90 px-4 py-3 shadow-sm"><summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs"><span className="font-extrabold text-slate-800">{vehicle.make} {vehicle.model} · {vehicle.model_year}</span><span className="font-bold text-blue-700 group-open:hidden">تفاصيل السيارة</span><span className="hidden font-bold text-blue-700 group-open:inline">إخفاء التفاصيل</span></summary><div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">{[['نوع السيارة',vehicle.vehicle_type],['المحافظة',vehicle.governorate],['عدد المقاعد',vehicle.seats],['ناقل الحركة',vehicle.transmission==='manual'?'مانيوال':vehicle.transmission==='automatic'?'أوتوماتيك':vehicle.transmission],['انتهاء الرخصة',vehicle.license_expiry_date?new Date(vehicle.license_expiry_date+'T00:00:00').toLocaleDateString('ar-EG'):null],['التجهيزات',(vehicle.with_driver?'بسائق':'بدون سائق')+' · '+(vehicle.has_gps?'GPS متاح':'بدون GPS')]].filter(([,v])=>v!=null).map(([k,v])=><div className="rounded-lg bg-slate-50 p-2"><span className="block text-slate-500">{k}</span><b className="mt-1 block text-slate-800">{String(v||'—')}</b></div>)}</div></details>}
          <details className="rounded-xl border border-slate-200 bg-white px-4 py-3"><summary className="cursor-pointer text-xs font-extrabold text-slate-600">تفاصيل الرسوم ومدة التسجيل وكود الخصم</summary><div className="mb-3 mt-3 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2"><span className="text-xs font-bold text-slate-600">إجمالي رسوم التسجيل</span><b className="text-base font-black text-[#092f66]">{finalAmount.toLocaleString('ar-EG')} جنيه</b></div><div className="mt-3 space-y-3"><label className="block text-xs font-bold text-slate-700">مدة التسجيل<select value={months} onChange={e=>{setMonths(Number(e.target.value));setDiscount(null)}} className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3"><option value={1}>شهر واحد — {monthlyFee.toLocaleString('ar-EG')} جنيه</option><option value={3}>3 شهور — {(monthlyFee*3).toLocaleString('ar-EG')} جنيه</option><option value={6}>6 شهور — {(monthlyFee*6).toLocaleString('ar-EG')} جنيه</option><option value={12}>12 شهرًا — {(monthlyFee*12).toLocaleString('ar-EG')} جنيه</option></select></label><label className="block text-xs font-bold text-slate-700">كود الخصم (اختياري)<div className="mt-2 flex gap-2"><input value={coupon} onChange={e=>{setCoupon(e.target.value.toUpperCase());setDiscount(null);setCouponMessage(null)}} placeholder="أدخل كود الخصم" className="h-11 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm uppercase"/><button type="button" disabled={saving} onClick={()=>void applyCoupon()} className="rounded-lg bg-blue-50 px-4 text-xs font-extrabold text-blue-800">تطبيق</button></div>{couponMessage&&<span className={'mt-2 block '+(couponMessage.type==='success'?'text-emerald-700':'text-rose-700')}>{couponMessage.text}</span>}</label></div></details>
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-[1.6rem] bg-[linear-gradient(110deg,#0052a5_0%,#062f68_58%,#002653_100%)] px-3 py-3 text-white shadow-[0_8px_18px_-12px_rgba(0,58,130,.55)]"><div className="pointer-events-none absolute -bottom-8 -right-5 h-20 w-20 rounded-full border-[13px] border-orange-500"/><div className="relative flex items-center gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-cyan-300/60 bg-blue-500/20 text-cyan-100 shadow-[0_0_24px_rgba(0,170,255,.35)]"><ShieldCheck size={30}/></span><span className="h-11 w-px shrink-0 bg-white/70"/><div><h1 className="max-w-[250px] text-base font-black leading-6 sm:text-xl">{showPaymentDetails?'تأكيد بيانات الدفع':'اختر وسيلة الدفع المناسبة لك'}</h1><p className="mt-0.5 text-[10px] leading-4 text-blue-100">{showPaymentDetails?'أكمل بيانات التحويل لإرسال طلبك للمراجعة':'دفع آمن وسريع لجميع وسائل الدفع المتاحة'}</p></div></div></div>
            {!showPaymentDetails&&<div className="space-y-3">
              <button type="button" disabled={!details.instapay_number} aria-pressed={method==='instapay'} onClick={()=>{setMethod('instapay');setShowPaymentDetails(false);setError('')}} className={'flex min-h-[82px] w-full items-center gap-2 rounded-2xl border-[2px] bg-white px-2.5 py-2.5 text-right shadow-[0_8px_20px_-15px_rgba(0,76,170,.45)] transition '+(method==='instapay'?'border-[#0877ed] shadow-[0_0_0_2px_rgba(8,119,237,.08)]':'border-[#dce5f4] hover:border-blue-300')+' disabled:opacity-50'}>
                <span className="flex min-w-0 flex-1 items-center gap-2"><span dir="ltr" className="flex h-9 min-w-0 flex-1 items-center justify-center gap-0 rounded-lg bg-white text-lg font-black italic tracking-tight text-[#542b91] [unicode-bidi:isolate]"><span dir="ltr">INSTA</span><span dir="ltr" className="mx-0.5 text-2xl font-black not-italic text-orange-500">»</span><span dir="ltr">PAY</span></span><span className="h-12 w-px shrink-0 bg-blue-200"/></span><span className="min-w-0 flex-1"><b className="block text-base font-black text-[#082e62]">إنستا باي</b><small className="mt-1 block text-[11px] leading-5 text-[#123c77]">تحويل مباشر عبر تطبيق InstaPay</small></span><span className={'grid h-8 w-8 shrink-0 place-items-center rounded-full border-[3px] '+(method==='instapay'?'border-[#0877ed]':'border-slate-300')}><span className={'h-4 w-4 rounded-full '+(method==='instapay'?'bg-[#0877ed]':'bg-transparent')}/></span>
              </button>
              <button type="button" disabled={!details.vodafone_cash_number} aria-pressed={method==='vodafone_cash'} onClick={()=>{setMethod('vodafone_cash');setShowPaymentDetails(false);setError('')}} className={'flex min-h-[82px] w-full items-center gap-1.5 rounded-2xl border-[2px] bg-white px-2 py-2.5 text-right shadow-[0_8px_20px_-15px_rgba(0,76,170,.35)] transition '+(method==='vodafone_cash'?'border-[#0877ed]':'border-[#dce5f4] hover:border-blue-300')+' disabled:opacity-50'}>
                <span className="grid w-[36%] shrink-0 grid-cols-2 items-center justify-items-center gap-x-1 gap-y-0.5"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/We_logo.svg" alt="WE" loading="lazy" className="h-6 w-9 object-contain"/><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Etisalat_EN_Logo.svg" alt="Etisalat" loading="lazy" className="h-6 w-full object-contain"/><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Orange_logo.svg" alt="Orange" loading="lazy" className="h-8 w-10 object-contain"/><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Vodafone_logo_2017.svg" alt="Vodafone" loading="lazy" className="h-7 w-full object-contain"/></span><span className="h-16 w-px shrink-0 bg-blue-200"/><span className="min-w-0 flex-1"><b className="block text-xs font-black leading-5 text-[#082e62] sm:text-base">المحافظ الإلكترونية</b><small className="mt-1 block text-[9px] leading-4 text-[#123c77]">فودافون · أورنج · e& · WE</small></span><span className={'grid h-10 w-10 shrink-0 place-items-center rounded-full border-[3px] '+(method==='vodafone_cash'?'border-[#0877ed]':'border-slate-300')}><span className={'h-5 w-5 rounded-full '+(method==='vodafone_cash'?'bg-[#0877ed]':'bg-transparent')}/></span>
              </button>
            </div>}
            {!showPaymentDetails&&<div className="flex items-center gap-3 rounded-2xl bg-[linear-gradient(110deg,#0054a7,#062e66_72%,#001f4d)] px-4 py-2.5 text-white shadow-[0_12px_24px_-14px_rgba(0,48,110,.65)]"><ShieldCheck size={34} className="shrink-0 text-white"/><div><b className="block text-sm font-black">معاملات آمنة 100%</b><p className="mt-0.5 text-[10px] leading-4 text-blue-100">بياناتك محمية بأعلى معايير الأمان</p></div></div>}
            {!showPaymentDetails&&<button type="button" disabled={!method} onClick={()=>{setShowPaymentDetails(true);setError('')}} className="flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full border border-orange-300 bg-[linear-gradient(105deg,#ff9d00_0%,#ff7900_55%,#ff6500_100%)] px-5 py-2.5 text-base font-black text-white shadow-[0_10px_25px_-12px_rgba(255,119,0,.65)] transition hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60">متابعة للدفع <span className="text-3xl leading-none">←</span></button>}
            {showPaymentDetails&&method&&<div className="flex items-center justify-between rounded-xl border border-blue-200 bg-white px-4 py-3"><div><b className="text-sm font-black text-[#082e62]">{method==='instapay'?'إنستا باي':'المحافظ الإلكترونية'}</b><p className="mt-1 text-[10px] text-slate-500">الخطوة ٢ · بيانات الدفع والتأكيد</p></div><button type="button" onClick={()=>{setShowPaymentDetails(false);setError('')}} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-blue-700">تغيير الوسيلة</button></div>}
          </div>
          {method&&showPaymentDetails&&<div ref={transferSectionRef} id="payment-details" className="scroll-mt-5 rounded-[1.7rem] border border-slate-200 bg-[linear-gradient(145deg,#f8fbff_0%,#ffffff_58%,#fffaf1_100%)] p-4 shadow-[0_20px_55px_-38px_rgba(7,24,43,.55)] sm:p-6"><div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200 pb-4"><div><p className="text-[10px] font-black tracking-[.18em] text-[#1769B2]">SECURE CHECKOUT</p><h2 className="mt-1 text-lg font-black text-slate-900">{method==='card'?'إتمام الدفع الإلكتروني':'بيانات التحويل وتأكيد الدفع'}</h2><p className="mt-1 text-xs font-semibold text-slate-500">{method==='card'?'استكمل الدفع من خلال بوابة الدفع الآمنة':'بعد إتمام التحويل، سجّل بيانات العملية وأرسلها للمراجعة'}</p></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-blue-100 bg-white text-[#1769B2] shadow-sm">{method==='card'?<CreditCard size={22}/>:<ClipboardCheck size={22}/>}</span></div>{(method==='card'?<div className="space-y-3"><div className="rounded-2xl border border-indigo-100 bg-[linear-gradient(110deg,#eef2ff,#ffffff)] p-5"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-100 text-indigo-800"><LockKeyhole size={21}/></span><div><b className="block text-sm font-black text-slate-900">دفع إلكتروني محمي</b><small className="text-xs font-semibold text-slate-500">ستنتقل إلى بوابة مزود الدفع لإتمام العملية</small></div></div><p className="mt-3 text-sm leading-7 text-slate-700">لن تحتفظ My Car ببيانات بطاقتك البنكية. لا يتم تأكيد الدفع إلا بعد استلام إشعار نجاح موثوق من بوابة الدفع.</p></div><button type="button" disabled={!cardEnabled||saving} onClick={()=>void continueCard()} className={buttonClass+' w-full rounded-2xl bg-[linear-gradient(105deg,#071b31_0%,#124a7d_65%,#1767a6_100%)] text-white shadow-[0_16px_30px_-14px_rgba(15,59,100,.65)] hover:-translate-y-0.5 hover:shadow-xl'}>{saving?'جارٍ تجهيز الدفع الآمن...':'الانتقال إلى الدفع الآمن بالبطاقة'}</button></div>:<form onSubmit={event=>void submitManual(event)} className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-sky-200 bg-[linear-gradient(115deg,#eff8ff_0%,#ffffff_70%,#fff7ed_100%)] shadow-sm"><div className="flex items-center gap-3 border-b border-sky-100 px-4 py-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-100 text-sky-800">{method==='instapay'?<Landmark size={20}/>:<Smartphone size={20}/>}</span><div><b className="block text-sm font-black text-slate-900">بيانات التحويل المعتمدة</b><small className="text-xs font-semibold text-slate-500">حوّل المبلغ أولًا ثم أكمل بيانات العملية</small></div></div><div className="p-4"><p className="text-[11px] font-bold text-slate-500">رقم التحويل</p><div className="mt-2 rounded-xl border border-sky-100 bg-white px-4 py-3 text-lg font-black tracking-wide text-slate-900 shadow-inner" dir="ltr">{method==='instapay'?details.instapay_number:details.vodafone_cash_number}</div><p className="mt-2 text-xs leading-6 text-slate-600">يرجى مراجعة رقم المستلم وإتمام التحويل قبل تسجيل بيانات العملية.</p></div></div>
            {method==='instapay'&&<div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-950"><b className="block">تنبيه مهم لتحويل InstaPay</b><p className="mt-1">تأكد من اسم المستفيد ورقم التحويل قبل إتمام العملية، ولا تشارك كلمة المرور أو رمز التحقق مع أي شخص. احتفظ بسكرين شوت لنجاح التحويل لإرفاقه مع الطلب.</p></div>}
            {method==='vodafone_cash'&&<div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm leading-7 text-orange-950"><b className="block">تنبيه المحافظ الإلكترونية</b><p className="mt-1">ادفع من خلال اي محفظة Vodafone أو Orange أو e& أو WE، وتأكد من رقم المستلم قبل التحويل. احتفظ بإثبات نجاح العملية لاستكمال بيانات التأكيد.</p></div>}
            <label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><ClipboardCheck size={16} className="text-sky-700"/> رقم العملية <span className="text-rose-600">*</span></span><input required value={reference} onChange={e=>setReference(e.target.value)} minLength={3} maxLength={100} placeholder="اكتب رقم مرجع التحويل" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
            {method==='vodafone_cash'&&<><label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><Smartphone size={16} className="text-sky-700"/> رقم موبايل التحويل <span className="text-rose-600">*</span></span><input required type="tel" inputMode="numeric" dir="ltr" value={senderMobile} onChange={e=>setSenderMobile(e.target.value.replace(/[^0-9+]/g,''))} minLength={11} maxLength={15} placeholder="01XXXXXXXXX" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 text-left outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label><label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><ClipboardCheck size={16} className="text-sky-700"/> اسم صاحب التحويل <span className="text-rose-600">*</span></span><input required value={senderName} onChange={e=>setSenderName(e.target.value)} maxLength={120} placeholder="اكتب الاسم المسجل به المحفظة" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label></>}
            <label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><CalendarDays size={16} className="text-sky-700"/> تاريخ تنفيذ التحويل <span className="text-rose-600">*</span></span><input required type="date" dir="ltr" max={new Date().toISOString().slice(0,10)} value={transferDate} onChange={e=>setTransferDate(e.target.value)} className="mt-2 block h-12 w-full max-w-full min-w-0 appearance-none box-border rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
            <label className="block text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><UploadCloud size={16} className="text-sky-700"/> سكرين شوت التحويل <span className="text-xs font-semibold text-slate-400">(اختياري)</span></span><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setProof(e.target.files?.[0]||null)} className="mt-2 h-12 w-full box-border min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white px-2 py-1 text-sm leading-10 file:ml-2 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-2 file:text-xs file:font-extrabold file:leading-5 file:text-sky-800"/><small className="mt-1 block text-xs font-medium text-slate-500">ارفع سكرين شوت لعملية الدفع توضح نجاح التحويل · JPG أو PNG أو WEBP أو PDF · بحد أقصى 5 ميجابايت</small></label>
            <label className="block text-sm font-extrabold text-slate-800">ملاحظات إضافية <span className="text-xs font-semibold text-slate-400">(اختياري)</span><input type="text" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="أضف أي توضيح متعلق بعملية التحويل" className="mt-2 h-12 w-full box-border rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
            <p className="text-xs leading-6 text-slate-500">بعد إرسال بيانات التحويل، سيصلك تحديث بحالة طلبك.</p>
            <button type="submit" disabled={saving} className="relative z-10 block min-h-[58px] w-full cursor-pointer rounded-full border border-orange-300 bg-[linear-gradient(105deg,#ff9d00_0%,#ff7900_55%,#ff6500_100%)] px-5 py-4 text-center text-base font-black leading-7 text-white shadow-[0_14px_30px_-12px_rgba(255,119,0,.55)] transition hover:-translate-y-0.5 hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-orange-200 disabled:cursor-wait disabled:opacity-70">{saving?'جارٍ إرسال بيانات الدفع...':'تأكيد التحويل وإرسال السيارة للمراجعة'}</button>
          </form>)}</div>}
          {error&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</p>}
        </>}
      </div>
      <footer className="relative h-12 overflow-hidden bg-[linear-gradient(115deg,#002653_0%,#064b91_58%,#001f49_100%)]"><div className="absolute -top-9 -left-8 h-10 w-[112%] rotate-[-3deg] rounded-[50%] border-t-[6px] border-orange-500"/><div className="absolute -bottom-8 -right-10 h-16 w-[115%] rotate-[4deg] rounded-[50%] border-t-[4px] border-orange-500/90"/></footer>
    </section>
    {success&&<div className="fixed inset-0 z-[200] grid place-items-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-md"><section role="alertdialog" aria-modal="true" aria-labelledby="vehicle-payment-success-title" className="my-auto w-full max-w-lg overflow-hidden rounded-[2rem] border border-emerald-100 bg-white shadow-[0_30px_100px_-25px_rgba(2,20,45,.65)]"><div className="bg-[linear-gradient(120deg,#063b35,#087b69,#0d8e7b)] px-6 py-7 text-center text-white"><div className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-white/20 bg-white/15 text-white shadow-lg"><CheckCircle2 size={43}/></div><p className="mt-4 text-[10px] font-black tracking-[.2em] text-emerald-100">MY CAR · REGISTRATION COMPLETE</p><h2 id="vehicle-payment-success-title" className="mt-2 text-2xl font-black leading-9">تم استلام طلب تسجيل سيارتك</h2><p className="mt-2 text-sm font-semibold leading-7 text-emerald-50">وصلتنا بيانات التحويل بنجاح، وطلبك الآن في انتظار مراجعة الإدارة.</p></div><div className="space-y-4 p-6 sm:p-7"><div className="grid grid-cols-4 gap-2" aria-label="اكتمال مراحل تسجيل السيارة"><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">البيانات</span></div><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">المراجعة</span></div><div className="rounded-xl bg-emerald-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">✓</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-emerald-900">الدفع</span></div><div className="rounded-xl border border-amber-200 bg-amber-50 px-1 py-3 text-center"><span className="mx-auto grid h-7 w-7 place-items-center rounded-full bg-amber-500 text-xs font-black text-white">4</span><span className="mt-2 block text-[10px] font-extrabold leading-4 text-amber-900">مراجعة الإدارة</span></div></div><div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-right"><div className="flex items-center gap-2 text-sm font-black text-amber-950"><ClipboardCheck size={18}/> الحالة الحالية: قيد مراجعة الإدارة</div><p className="mt-2 text-xs leading-6 text-amber-900">سيتم فحص بيانات السيارة والتحقق من بيانات الدفع قبل اعتماد السيارة وإتاحتها للشركات. يمكنك متابعة التحديثات من صفحة «سياراتي».</p></div><button type="button" onClick={()=>window.location.replace(target)} className="min-h-13 w-full rounded-xl bg-[#0b2948] px-5 py-3 text-sm font-black text-white shadow-lg transition hover:bg-[#124a7d]">الانتقال إلى سياراتي ومتابعة الطلب</button><p className="text-center text-[11px] font-semibold text-slate-500">سيتم تحويلك تلقائيًا خلال لحظات إذا لم تضغط على الزر.</p></div></section></div>}
  </main>
}
