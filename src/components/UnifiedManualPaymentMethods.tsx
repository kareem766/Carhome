import { CheckCircle2, Landmark, Smartphone, UploadCloud } from 'lucide-react'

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

const selected = 'border-2 border-[#1769B2] bg-[#EFF7FF] ring-4 ring-[#1769B2]/15 shadow-[0_12px_30px_-18px_rgba(23,105,178,.38)]'

export default function UnifiedManualPaymentMethods({
  value, onChange, instapayNumber, walletNumber, senderMobile, onSenderMobileChange,
  senderName, onSenderNameChange, proofFile, onProofFileChange, disabled = false, requireSenderDetails = true
}: Props) {
  const walletAvailable = Boolean(walletNumber?.trim())
  const instaAvailable = Boolean(instapayNumber?.trim())
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-[linear-gradient(145deg,#f8fbff_0%,#ffffff_60%,#fffaf1_100%)] p-4 sm:p-5">
    <div><p className="text-[10px] font-black tracking-[.16em] text-[#1769B2]">MY CAR · PAYMENT METHODS</p><h3 className="mt-1 text-base font-black text-slate-900">اختر وسيلة التحويل</h3><p className="mt-1 text-xs leading-6 text-slate-500">اختر الوسيلة المتاحة، ثم حوّل المبلغ إلى بيانات الاستقبال المعروضة.</p></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" disabled={disabled || !instaAvailable} aria-pressed={value === 'instapay'} onClick={() => onChange('instapay')} className={'relative flex min-h-[132px] flex-col items-center justify-center gap-3 rounded-2xl border-2 p-4 text-center transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 ' + (value === 'instapay' ? selected : 'border-slate-200 bg-white hover:border-[#F2A51A]')}>
        {value === 'instapay' && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2 py-1 text-[10px] font-black text-white"><CheckCircle2 size={12}/> مختار</span>}
        <span className="flex h-12 w-24 items-center justify-center rounded-xl bg-white p-1"><img src="https://play-lh.googleusercontent.com/_ks0_XUbrZOkeiXkjaiZEK1S-j1skuQgF1E8S3ff702CoVyaiGnbfXPK74WjgxMk0Q4v2hlhu8WTHxp52Wq0=w240-h480" alt="InstaPay" className="h-full w-full object-contain"/></span>
        <b className="text-sm font-black text-slate-900">إنستا باي</b><span className="text-[11px] font-semibold text-slate-500">{instaAvailable ? 'تحويل عبر InstaPay' : 'غير متاح حاليًا'}</span>
      </button>
      <button type="button" disabled={disabled || !walletAvailable} aria-pressed={value === 'wallet'} onClick={() => onChange('wallet')} className={'relative flex min-h-[132px] flex-col items-center justify-center gap-3 rounded-2xl border-2 p-4 text-center transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 ' + (value === 'wallet' ? selected : 'border-slate-200 bg-white hover:border-[#F2A51A]')}>
        {value === 'wallet' && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#1769B2] px-2 py-1 text-[10px] font-black text-white"><CheckCircle2 size={12}/> مختار</span>}
        <span className="grid h-12 w-full grid-cols-4 items-center justify-items-center gap-1 rounded-xl bg-white px-2">
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Vodafone_logo_2017.svg" alt="Vodafone" loading="lazy" className="h-7 w-full object-contain"/>
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Orange_logo.svg" alt="Orange" loading="lazy" className="h-7 w-full object-contain"/>
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/Etisalat_EN_Logo.svg" alt="e&" loading="lazy" className="h-7 w-full object-contain"/>
          <img src="https://commons.wikimedia.org/wiki/Special:FilePath/We_logo.svg" alt="WE" loading="lazy" className="h-8 w-8 object-contain"/>
        </span>
        <b className="text-sm font-black text-slate-900">المحافظ الإلكترونية</b><span className="text-[11px] font-semibold text-slate-500">{walletAvailable ? 'فودافون · أورنج · e& · WE' : 'غير متاحة حاليًا'}</span>
      </button>
    </div>
    {value === 'instapay' && <div className="rounded-xl border border-sky-200 bg-white p-4"><div className="flex items-center gap-2 text-sm font-black text-slate-900"><Landmark size={17} className="text-sky-700"/> بيانات InstaPay المعتمدة</div><p dir="ltr" className="mt-2 rounded-lg bg-sky-50 px-3 py-3 text-left text-lg font-black tracking-wide text-slate-900">{instapayNumber || 'غير متاح حاليًا'}</p></div>}
    <label className="block rounded-xl border border-dashed border-sky-300 bg-sky-50/60 p-3 text-sm font-extrabold text-slate-800"><span className="flex items-center gap-2"><UploadCloud size={16} className="text-sky-700"/> سكرين شوت للدفع <span className="text-xs font-semibold text-slate-400">(اختياري)</span></span><input type="file" disabled={disabled} accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => onProofFileChange(e.target.files?.[0] || null)} className="mt-2 block w-full text-xs file:ml-2 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-bold file:text-sky-800"/><span className="mt-1 block text-[11px] font-medium text-slate-500">JPG أو PNG أو WEBP أو PDF · بحد أقصى 5 ميجابايت{proofFile ? ` · ${proofFile.name}` : ''}</span></label>
    {value === 'wallet' && <div className="space-y-3 rounded-xl border border-sky-200 bg-white p-4"><div><div className="flex items-center gap-2 text-sm font-black text-slate-900"><Smartphone size={17} className="text-sky-700"/> بيانات المحفظة المعتمدة</div><p dir="ltr" className="mt-2 rounded-lg bg-sky-50 px-3 py-3 text-left text-lg font-black tracking-wide text-slate-900">{walletNumber || 'غير متاح حاليًا'}</p></div>
      <label className="block text-sm font-extrabold text-slate-800">رقم موبايل التحويل {requireSenderDetails && <span className="text-rose-600">*</span>}<input required={requireSenderDetails} type="tel" inputMode="numeric" dir="ltr" value={senderMobile} onChange={e => onSenderMobileChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 11))} minLength={requireSenderDetails ? 11 : undefined} maxLength={11} placeholder="01XXXXXXXXX" className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-left outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
      <label className="block text-sm font-extrabold text-slate-800">اسم صاحب التحويل {requireSenderDetails && <span className="text-rose-600">*</span>}<input required={requireSenderDetails} value={senderName} onChange={e => onSenderNameChange(e.target.value)} maxLength={120} placeholder="الاسم المسجل به المحفظة" className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"/></label>
    </div>}
  </section>
}
