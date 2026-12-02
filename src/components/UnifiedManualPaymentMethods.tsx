import { CheckCircle2, Landmark, ShieldCheck, Smartphone, UploadCloud, Wallet } from 'lucide-react'

export type UnifiedManualPaymentMethod = 'instapay' | 'wallet'

type Props = {
  value: UnifiedManualPaymentMethod
  onChange: (value: UnifiedManualPaymentMethod) => void
  instapayNumber?: string | null
  walletNumber?: string | null
  senderMobile: string
  onSenderMobileChange: (value: string) => void
  senderName: string
  onSenderNameChange: (value: string) => void
  proofFile: File | null
  onProofFileChange: (file: File | null) => void
  disabled?: boolean
  requireSenderDetails?: boolean
}

const selected = 'border-2 border-[#1684ed] bg-[#edf6ff] ring-2 ring-[#1684ed]/15 shadow-[0_8px_24px_-16px_rgba(23,105,178,.55)]'
const field = 'mt-2 block h-12 w-full max-w-full min-w-0 box-border rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100'

export default function UnifiedManualPaymentMethods({
  value, onChange, instapayNumber, walletNumber, senderMobile, onSenderMobileChange,
  senderName, onSenderNameChange, proofFile, onProofFileChange, disabled = false, requireSenderDetails = true
}: Props) {
  const walletAvailable = Boolean(walletNumber?.trim())
  const instaAvailable = Boolean(instapayNumber?.trim())
  return <section className="relative isolate space-y-3 overflow-hidden rounded-2xl border border-[#cbdcf3] bg-[linear-gradient(145deg,#f2f7ff_0%,#ffffff_58%,#fff8ed_100%)] p-3 shadow-[0_12px_32px_-24px_rgba(5,35,75,.4)] sm:p-4">
    <div className="mc-manual-payment-header relative overflow-hidden rounded-xl bg-[linear-gradient(112deg,#002653_0%,#063b78_52%,#001e49_100%)] px-4 py-3 text-white">
      <span className="pointer-events-none absolute -left-8 -top-12 h-28 w-28 rounded-full border-[7px] border-orange-500/80"/>
      <div className="relative flex items-center justify-between gap-3">
        <div><p className="text-[10px] font-black tracking-[.14em] text-cyan-300">MY CAR · عربيتي</p><h3 className="mt-1 text-base font-black !text-white">تأكيد الدفع والتحويل</h3><p className="mt-1 text-[11px] font-semibold text-blue-100">اختر وسيلة الدفع المناسبة لإتمام الطلب</p></div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/25 bg-white/10 text-white"><Wallet size={21}/></span>
      </div>
      <div className="absolute bottom-0 left-0 h-1 w-24 -rotate-3 rounded-full bg-orange-500"/>
    </div>
    <div className="flex items-center justify-between gap-2 px-1">
      <div><p className="text-xs font-black text-[#082e62]">1. اختيار وسيلة الدفع</p><p className="mt-1 text-[11px] text-slate-500">حدد وسيلة التحويل المتاحة</p></div>
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-blue-100"><span className="block h-full w-full rounded-full bg-[#0877e8]"/></span>
      <div className="text-left"><p className="text-xs font-black text-[#082e62]">2. بيانات التحويل</p><p className="mt-1 text-[11px] text-slate-500">أكمل بيانات العملية بالأسفل</p></div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:gap-3">
      <button type="button" disabled={disabled || !instaAvailable} aria-pressed={value === 'instapay'} onClick={() => onChange('instapay')} className={'relative flex min-h-[112px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl p-3 text-center transition disabled:cursor-not-allowed disabled:opacity-45 ' + (value === 'instapay' ? selected : 'border border-slate-200 bg-white hover:border-orange-400')}>
        {value === 'instapay' && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2 py-1 text-[9px] font-black text-white"><CheckCircle2 size={11}/> مختار</span>}
        <span className="flex h-10 w-20 items-center justify-center rounded-lg bg-white p-1"><img src="https://play-lh.googleusercontent.com/_ks0_XUbrZOkeiXkjaiZEK1S-j1skuQgF1E8S3ff702CoVyaiGnbfXPK74WjgxMk0Q4v2hlhu8WTHxp52Wq0=w240-h480" alt="InstaPay" className="h-full w-full object-contain"/></span>
        <b className="text-xs font-black text-slate-900">إنستا باي</b><span className="text-[10px] font-semibold text-slate-500">{instaAvailable ? 'تحويل عبر InstaPay' : 'غير متاح حاليًا'}</span>
      </button>
      <button type="button" disabled={disabled || !walletAvailable} aria-pressed={value === 'wallet'} onClick={() => onChange('wallet')} className={'relative flex min-h-[112px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl p-3 text-center transition disabled:cursor-not-allowed disabled:opacity-45 ' + (value === 'wallet' ? selected : 'border border-slate-200 bg-white hover:border-orange-400')}>
        {value === 'wallet' && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2 py-1 text-[9px] font-black text-white"><CheckCircle2 size={11}/> مختار</span>}
        <span className="grid h-10 w-full grid-cols-4 items-center justify-items-center gap-1 rounded-lg bg-white px-1">
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Vodafone_logo_2017.svg" alt="Vodafone" loading="lazy" className="h-6 w-full object-contain"/>
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Orange_logo.svg" alt="Orange" loading="lazy" className="h-6 w-full object-contain"/>
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Etisalat_EN_Logo.svg" alt="e&" loading="lazy" className="h-6 w-full object-contain"/>
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/We_logo.svg" alt="WE" loading="lazy" className="h-7 w-7 object-contain"/>
        </span>
        <b className="text-xs font-black text-slate-900">المحافظ الإلكترونية</b><span className="text-[10px] font-semibold text-slate-500">{walletAvailable ? 'Vodafone · Orange · e& · WE' : 'غير متاحة حاليًا'}</span>
      </button>
    </div>
    {value === 'instapay' && <div className="rounded-xl border border-blue-100 bg-white p-3"><div className="flex items-center gap-2 text-xs font-black text-slate-900"><Landmark size={16} className="text-blue-700"/> بيانات InstaPay المعتمدة</div><p dir="ltr" className="mt-2 rounded-lg bg-blue-50 px-3 py-3 text-left text-base font-black tracking-wide text-slate-900">{instapayNumber || 'غير متاح حاليًا'}</p></div>}
    {value === 'wallet' && <div className="space-y-3 rounded-xl border border-blue-100 bg-white p-3">
      <div><div className="flex items-center gap-2 text-xs font-black text-slate-900"><Smartphone size={16} className="text-blue-700"/> بيانات المحفظة المعتمدة</div><p dir="ltr" className="mt-2 rounded-lg bg-blue-50 px-3 py-3 text-left text-base font-black tracking-wide text-slate-900">{walletNumber || 'غير متاح حاليًا'}</p></div>
      <label className="block text-xs font-extrabold text-slate-800">رقم موبايل التحويل {requireSenderDetails && <span className="text-rose-600">*</span>}<input required={requireSenderDetails} type="tel" inputMode="numeric" dir="ltr" value={senderMobile} onChange={e => onSenderMobileChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 11))} minLength={requireSenderDetails ? 11 : undefined} maxLength={11} placeholder="01XXXXXXXXX" className={field + ' text-left'}/></label>
      <label className="block text-xs font-extrabold text-slate-800">اسم صاحب التحويل {requireSenderDetails && <span className="text-rose-600">*</span>}<input required={requireSenderDetails} value={senderName} onChange={e => onSenderNameChange(e.target.value)} maxLength={120} placeholder="الاسم المسجل به المحفظة" className={field}/></label>
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-[11px] leading-5 text-blue-950"><b className="block">تنبيه المحافظ الإلكترونية</b>ادفع من خلال اي محفظة Vodafone أو Orange أو e& أو WE، وتأكد من رقم المستلم قبل التحويل. احتفظ بإثبات نجاح العملية لاستكمال بيانات التأكيد.</div>
    </div>}
    <label className="block rounded-xl border border-dashed border-blue-200 bg-white p-3 text-xs font-extrabold text-slate-800"><span className="flex items-center gap-2"><UploadCloud size={16} className="text-blue-700"/> سكرين شوت للدفع <span className="text-[10px] font-semibold text-slate-400">(اختياري)</span></span><input type="file" disabled={disabled} accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => onProofFileChange(e.target.files?.[0] || null)} className="mt-2 block w-full min-w-0 text-[11px] file:ml-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:font-bold file:text-blue-800"/><span className="mt-1 block text-[10px] font-medium text-slate-500">JPG أو PNG أو WEBP أو PDF · بحد أقصى 5 ميجابايت{proofFile ? ' · ' + proofFile.name : ''}</span></label>
    <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/80 p-3 text-[11px] leading-5 text-blue-950"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-blue-700"/> التحويل اليدوي يخضع لمراجعة الإدارة، ولا يتم تفعيل الخدمة المدفوعة قبل اعتماد الدفع.</div>
  </section>
}
