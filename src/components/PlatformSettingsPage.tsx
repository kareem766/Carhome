import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { ArrowRight, ImagePlus, LoaderCircle, Save, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import PlatformBrand from './PlatformBrand'
import AdminPageNavigation from './AdminPageNavigation'

type PlatformSettings = {
  id: boolean
  platform_name: string
  tagline: string
  description: string
  logo_url: string | null
  favicon_url: string | null
  support_email: string | null
  support_phone: string | null
  website_url: string | null
  address: string | null
  footer_text: string
  announcement_text: string | null
  primary_color: string
  secondary_color: string
  registration_enabled: boolean
  owner_registration_enabled: boolean
  company_registration_enabled: boolean
  supplier_registration_enabled: boolean
  maintenance_mode: boolean
  partner_logos: { name: string; logo_url: string; website_url?: string }[]
  partner_ticker_seconds: number
  owner_vehicle_monthly_fee_egp: number
  supplier_vehicle_registration_fee_egp: number
  company_subscription_required: boolean
}
const defaults: PlatformSettings = {
  id: true, platform_name: 'My Car عربيتي', tagline: 'المنصة الأولى لتسويق السيارات للشركات في مصر',
  description: 'منصة تسويقية رقمية لعرض وتسويق السيارات للشركات في مصر، تربط الشركات بملاك السيارات وموردي الأساطيل من خلال الكتالوج والطلبات والعروض.',
  logo_url: null, favicon_url: null, support_email: '', support_phone: '', website_url: '', address: '',
  footer_text: 'جميع الحقوق محفوظة.', announcement_text: '', primary_color: '#063b78',
  secondary_color: '#0f172a', registration_enabled: true, owner_registration_enabled: true,
  company_registration_enabled: true, supplier_registration_enabled: true, maintenance_mode: false,
  partner_logos: [], partner_ticker_seconds: 28,
  owner_vehicle_monthly_fee_egp: 150, supplier_vehicle_registration_fee_egp: 150,
  company_subscription_required: false
}
const fieldClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
const labelClass = 'block text-sm font-bold text-slate-700'

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings>(defaults)
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<'logo_url' | 'favicon_url' | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [partnerLogosText, setPartnerLogosText] = useState('')
  const [employeeFeeEnabled, setEmployeeFeeEnabled] = useState(false)
  const [employeeFeeEgp, setEmployeeFeeEgp] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) { if (active) { setError('إعدادات الاتصال بقاعدة البيانات غير مكتملة.'); setLoading(false) } return }
      const { data: auth, error: authError } = await supabase.auth.getUser()
      if (authError || !auth.user) { window.location.replace('/?login=1'); return }
      const { data: admin, error: adminError } = await supabase.from('platform_admins').select('user_id').eq('user_id', auth.user.id).maybeSingle()
      if (!active) return
      if (adminError || !admin) { setError(adminError?.message || 'هذه الصفحة متاحة لصاحب المنصة فقط.'); setLoading(false); return }
      setAuthorized(true)
      const { data, error: settingsError } = await supabase.from('platform_settings').select('id,platform_name,tagline,description,logo_url,favicon_url,support_email,support_phone,website_url,address,footer_text,announcement_text,primary_color,secondary_color,registration_enabled,owner_registration_enabled,company_registration_enabled,supplier_registration_enabled,maintenance_mode,partner_logos,partner_ticker_seconds,owner_vehicle_monthly_fee_egp,supplier_vehicle_registration_fee_egp,company_subscription_required').eq('id', true).maybeSingle()
      if (!active) return
      if (settingsError) setError('تعذر تحميل إعدادات المنصة. تأكد من تطبيق Migration إعدادات المنصة. ' + settingsError.message)
      else if (data) { const loaded = { ...defaults, ...data, platform_name: ['Carhome', 'My Car'].includes(data.platform_name) ? defaults.platform_name : (data.platform_name || defaults.platform_name), tagline: ['تأجير السيارات للشركات', 'منصة السيارات للشركات والأساطيل في مصر', 'منصة تأجير السيارات للشركات في مصر'].includes(data.tagline) ? defaults.tagline : (data.tagline || defaults.tagline), description: data.description === 'منصة تجمع الشركات وملاك السيارات وموردي الأساطيل لتسهيل التأجير طويل الأجل.' ? defaults.description : (data.description || defaults.description) } as PlatformSettings; setSettings(loaded); setPartnerLogosText((loaded.partner_logos || []).map(p => [p.name, p.logo_url, p.website_url || ''].join(' | ')).join('\n')) }
      const { data: employeeFees, error: employeeFeesError } = await supabase.from('employee_service_settings').select('request_fee_enabled,request_fee_egp').eq('id', true).maybeSingle()
      if (!active) return
      if (employeeFeesError) setError(current => current ? current + ' · تعذر تحميل رسوم خدمات الموظفين: ' + employeeFeesError.message : 'تعذر تحميل رسوم خدمات الموظفين: ' + employeeFeesError.message)
      else if (employeeFees) { setEmployeeFeeEnabled(Boolean(employeeFees.request_fee_enabled)); setEmployeeFeeEgp(Number(employeeFees.request_fee_egp || 0)) }
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [])

  async function uploadAsset(event: ChangeEvent<HTMLInputElement>, field: 'logo_url' | 'favicon_url') {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !supabase) return
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/x-icon']
    if (!allowed.includes(file.type)) { setError('صيغة الصورة غير مدعومة. استخدم PNG أو JPG أو WebP أو SVG أو ICO.'); return }
    if (file.size > 2 * 1024 * 1024) { setError('حجم الصورة يجب ألا يتجاوز 2 ميجابايت.'); return }
    setUploading(field); setError(''); setNotice('')
    const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
    const path = field === 'logo_url' ? `branding/logo-${Date.now()}.${extension}` : `branding/favicon-${Date.now()}.${extension}`
    const { error: uploadError } = await supabase.storage.from('platform-assets').upload(path, file, { contentType: file.type, upsert: false })
    if (uploadError) { setError('تعذر رفع الصورة: ' + uploadError.message); setUploading(null); return }
    const { data } = supabase.storage.from('platform-assets').getPublicUrl(path)
    setSettings(current => ({ ...current, [field]: data.publicUrl }))
    setUploading(null)
    setNotice(field === 'logo_url' ? 'تم رفع الشعار. اضغط حفظ التعديلات لتفعيله.' : 'تم رفع الأيقونة. اضغط حفظ التعديلات لتفعيلها.')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !authorized) return
    if (!settings.platform_name.trim() || !settings.tagline.trim()) { setError('اسم المنصة والوصف المختصر مطلوبان.'); return }
    if (![settings.owner_vehicle_monthly_fee_egp, settings.supplier_vehicle_registration_fee_egp, employeeFeeEgp].every(value => Number.isFinite(value) && value >= 0 && value <= 1000000)) { setError('تأكد أن جميع الرسوم أرقام صحيحة بين صفر ومليون جنيه.'); return }
    setSaving(true); setError(''); setNotice('')
    const { data: auth } = await supabase.auth.getUser()
    let partnerLogos: PlatformSettings['partner_logos']
    try {
      partnerLogos = partnerLogosText.split('\n').map(line => line.trim()).filter(Boolean).map(line => { const [name, logo_url, website_url] = line.split('|').map(part => part.trim()); if (!name || !logo_url || !/^https:\/\//i.test(logo_url)) throw new Error('اكتب كل شريك بالشكل: اسم الشركة | رابط اللوجو https:// | رابط الموقع اختياري'); if (website_url && !/^https:\/\//i.test(website_url)) throw new Error('رابط موقع الشركة يجب أن يبدأ بـ https://'); return { name, logo_url, ...(website_url ? { website_url } : {}) } })
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'راجع بيانات شعارات الشركاء.'); setSaving(false); return }
    const payload = {
      partner_logos: partnerLogos, partner_ticker_seconds: settings.partner_ticker_seconds,
      platform_name: settings.platform_name.trim(), tagline: settings.tagline.trim(),
      description: settings.description.trim(), logo_url: settings.logo_url || null,
      favicon_url: settings.favicon_url || null, support_email: settings.support_email?.trim() || null,
      support_phone: settings.support_phone?.trim() || null, website_url: settings.website_url?.trim() || null,
      address: settings.address?.trim() || null, footer_text: settings.footer_text.trim(),
      announcement_text: settings.announcement_text?.trim() || null,
      primary_color: settings.primary_color, secondary_color: settings.secondary_color,
      registration_enabled: settings.registration_enabled,
      owner_registration_enabled: settings.owner_registration_enabled,
      company_registration_enabled: settings.company_registration_enabled,
      supplier_registration_enabled: settings.supplier_registration_enabled,
      maintenance_mode: settings.maintenance_mode,
      owner_vehicle_monthly_fee_egp: Math.round(settings.owner_vehicle_monthly_fee_egp),
      supplier_vehicle_registration_fee_egp: Math.round(settings.supplier_vehicle_registration_fee_egp),
      company_subscription_required: settings.company_subscription_required,
      updated_at: new Date().toISOString(),
      updated_by: auth.user?.id || null
    }
    const { error: saveError } = await supabase.from('platform_settings').update(payload).eq('id', true)
    if (saveError) { setSaving(false); setError('تعذر حفظ إعدادات المنصة: ' + saveError.message); return }
    const { error: employeeFeeSaveError } = await supabase.from('employee_service_settings').update({ request_fee_enabled: employeeFeeEnabled, request_fee_egp: Number(employeeFeeEgp.toFixed(2)), updated_at: new Date().toISOString(), updated_by: auth.user?.id || null }).eq('id', true)
    setSaving(false)
    if (employeeFeeSaveError) { setError('تم حفظ إعدادات المنصة، لكن تعذر حفظ رسوم خدمات الموظفين: ' + employeeFeeSaveError.message); return }
    window.dispatchEvent(new Event('platform-settings-updated'))
    setNotice('تم حفظ إعدادات الهوية بنجاح. سيتم تحديث اسم المنصة وشعارها وألوانها في الصفحات المشتركة، مع إعادة تحميل الصفحة لتحديث بيانات العنوان والأيقونة.')
  }

  function update<K extends keyof PlatformSettings>(key: K, value: PlatformSettings[K]) {
    setSettings(current => ({ ...current, [key]: value }))
  }

  return <main dir="rtl" className="mc-platform-settings-main min-h-screen bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.10),_transparent_36%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] px-3 py-5 sm:px-6 sm:py-8">
    <div className="mx-auto max-w-6xl">
      <header className="mc-unified-platform-header mc-admin-workspace-header sticky top-3 z-20 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/80 bg-white/90 p-4 shadow-[0_18px_55px_-30px_rgba(15,23,42,0.35)] backdrop-blur-xl sm:p-6">
        <div><PlatformBrand compact /><h1 className="mt-1 text-2xl font-extrabold text-slate-900">هوية المنصة وإعداداتها العامة</h1><p className="mt-2 text-sm leading-6 text-slate-500">تعديل الاسم والشعار ومعلومات التواصل ومظهر المنصة وخيارات التسجيل من مكان واحد.</p></div>
        <a href="/workspace/admin" className="inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold"><ArrowRight size={17}/> العودة للوحة الإدارة</a>
      </header>
      <AdminPageNavigation />
      {error && <p role="alert" className="mt-5 rounded-2xl border border-red-100 bg-red-50/90 p-4 text-sm leading-7 text-red-800 shadow-sm">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/90 p-4 text-sm leading-7 text-emerald-800 shadow-sm">{notice}</p>}
      {loading ? <div className="flex justify-center py-16 text-slate-500"><LoaderCircle className="animate-spin"/> جارٍ تحميل الإعدادات...</div> : authorized && <form onSubmit={save} className="mt-6 space-y-6">
        <section className="rounded-3xl border border-white bg-white/95 p-5 shadow-[0_20px_60px_-38px_rgba(15,23,42,0.30)] sm:p-7">
          <h2 className="text-lg font-extrabold">اسم المنصة وهويتها</h2>
          <p className="mt-1 text-sm text-slate-500">يتم عرض هذه البيانات في الواجهة العامة وعنوان المنصة وبيانات التذييل.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>اسم المنصة *<input required maxLength={100} value={settings.platform_name} onChange={e=>update('platform_name',e.target.value)} className={fieldClass}/></label>
            <label className={labelClass}>الوصف المختصر *<input required maxLength={180} value={settings.tagline} onChange={e=>update('tagline',e.target.value)} className={fieldClass}/></label>
            <label className={labelClass+' sm:col-span-2'}>وصف المنصة<textarea maxLength={1200} rows={3} value={settings.description} onChange={e=>update('description',e.target.value)} className={fieldClass}/></label>
            <div className="rounded-xl border border-slate-100 p-4">
              <div className="flex items-center gap-3">{settings.logo_url ? <img src={settings.logo_url} alt="شعار المنصة" className="h-16 w-16 rounded-xl border object-contain"/> : <span className="grid h-16 w-16 place-items-center rounded-xl bg-blue-50 text-blue-700"><ImagePlus/></span>}<div><p className="font-bold">شعار المنصة</p><p className="mt-1 text-xs text-slate-500">PNG / JPG / WebP / SVG · حتى 2MB</p></div></div>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold"><ImagePlus size={16}/>{uploading === 'logo_url' ? 'جارٍ الرفع...' : 'رفع شعار'}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={Boolean(uploading)} onChange={e=>void uploadAsset(e,'logo_url')} className="sr-only"/></label>
              {settings.logo_url && <button type="button" onClick={()=>update('logo_url',null)} className="mr-2 rounded-lg border px-3 py-2 text-sm font-bold text-red-700">إزالة الشعار</button>}
            </div>
            <div className="rounded-xl border border-slate-100 p-4">
              <div className="flex items-center gap-3">{settings.favicon_url ? <img src={settings.favicon_url} alt="أيقونة المتصفح" className="h-12 w-12 rounded-xl border object-contain"/> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100"><ImagePlus/></span>}<div><p className="font-bold">أيقونة المتصفح</p><p className="mt-1 text-xs text-slate-500">اختياري · حتى 2MB</p></div></div>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold"><ImagePlus size={16}/>{uploading === 'favicon_url' ? 'جارٍ الرفع...' : 'رفع أيقونة'}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon" disabled={Boolean(uploading)} onChange={e=>void uploadAsset(e,'favicon_url')} className="sr-only"/></label>
              {settings.favicon_url && <button type="button" onClick={()=>update('favicon_url',null)} className="mr-2 rounded-lg border px-3 py-2 text-sm font-bold text-red-700">إزالة الأيقونة</button>}
            </div>
          </div>
        </section>
        <section className="rounded-3xl border border-white bg-white/95 p-5 shadow-[0_20px_60px_-38px_rgba(15,23,42,0.30)] sm:p-7">
          <h2 className="text-lg font-extrabold">شريط شعارات الشركات الشريكة</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">أضف فقط الشركات التي وافقت على عرض شعارها كشريك للمنصة. يتحرك الشريط تلقائيًا ويتوقف مؤقتًا عند مرور المؤشر عليه. كل سطر يمثل شركة واحدة.</p>
          <label className={labelClass+' mt-4'}>الشركات والشعارات
            <textarea rows={5} value={partnerLogosText} onChange={e=>setPartnerLogosText(e.target.value)} placeholder={'اسم الشركة | https://example.com/logo.png | https://example.com\nاسم شركة أخرى | https://example.com/logo2.png'} className={fieldClass+' font-mono text-xs'} dir="ltr"/>
          </label>
          <p className="mt-2 text-xs leading-6 text-slate-500">الصيغة: اسم الشركة | رابط صورة الشعار https:// | رابط الموقع اختياري. اترك الحقل فارغًا لإخفاء الشريط حتى إضافة شركاء حقيقيين.</p>
          <label className={labelClass+' mt-4'}>سرعة الشريط (بالثواني لكل دورة)
            <input type="number" min={12} max={90} value={settings.partner_ticker_seconds} onChange={e=>update('partner_ticker_seconds',Number(e.target.value))} className={fieldClass}/>
          </label>
        </section>
        <section className="rounded-3xl border border-white bg-white/95 p-5 shadow-[0_20px_60px_-38px_rgba(15,23,42,0.30)] sm:p-7">
          <h2 className="text-lg font-extrabold">معلومات التواصل الرسمية</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>بريد الدعم<input type="email" maxLength={254} value={settings.support_email || ''} onChange={e=>update('support_email',e.target.value)} className={fieldClass}/></label>
            <label className={labelClass}>هاتف الدعم<input maxLength={40} value={settings.support_phone || ''} onChange={e=>update('support_phone',e.target.value)} className={fieldClass}/></label>
            <label className={labelClass}>الموقع الإلكتروني<input type="url" maxLength={500} placeholder="https://example.com" value={settings.website_url || ''} onChange={e=>update('website_url',e.target.value)} className={fieldClass}/></label>
            <label className={labelClass}>العنوان<input maxLength={300} value={settings.address || ''} onChange={e=>update('address',e.target.value)} className={fieldClass}/></label>
            <label className={labelClass+' sm:col-span-2'}>نص التذييل وحقوق النشر<input maxLength={300} value={settings.footer_text} onChange={e=>update('footer_text',e.target.value)} className={fieldClass}/></label>
            <label className={labelClass+' sm:col-span-2'}>إعلان عام أعلى الموقع (اختياري)<textarea maxLength={500} rows={2} value={settings.announcement_text || ''} onChange={e=>update('announcement_text',e.target.value)} className={fieldClass}/></label>
          </div>
        </section>
        <section className="rounded-3xl border border-white bg-white/95 p-5 shadow-[0_20px_60px_-38px_rgba(15,23,42,0.30)] sm:p-7">
          <div className="flex items-start gap-3"><div className="min-w-0"><h2 className="text-lg font-extrabold">الرسوم والاشتراكات والخدمات</h2><p className="mt-1 text-sm leading-6 text-slate-500">إدارة الرسوم التي تُستخدم في طلبات تسجيل السيارات وخدمات الموظفين، والتحكم في إلزام الشركات بالاشتراك.</p></div></div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>رسوم تسجيل سيارة المالك لكل شهر (جنيه)<input type="number" min={0} max={1000000} step={1} value={settings.owner_vehicle_monthly_fee_egp} onChange={e=>update('owner_vehicle_monthly_fee_egp',Number(e.target.value))} className={fieldClass}/></label>
            <label className={labelClass}>رسوم تسجيل سيارة مورد الأسطول (جنيه)<input type="number" min={0} max={1000000} step={1} value={settings.supplier_vehicle_registration_fee_egp} onChange={e=>update('supplier_vehicle_registration_fee_egp',Number(e.target.value))} className={fieldClass}/></label>
            <label className="flex items-center gap-3 rounded-xl border p-4 text-sm font-bold sm:col-span-2"><input type="checkbox" checked={settings.company_subscription_required} onChange={e=>update('company_subscription_required',e.target.checked)} className="h-4 w-4"/><span>إلزام الشركات باشتراك نشط قبل نشر طلبات تأجير جديدة</span></label>
            <div className="rounded-xl border border-slate-200 p-4 sm:col-span-2"><label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={employeeFeeEnabled} disabled className="h-4 w-4"/>تفعيل رسوم إنشاء طلبات الموظفين</label><label className={labelClass+' mt-4'}>رسوم طلب الموظف (جنيه)<input type="number" min={0} max={1000000} step={0.5} disabled={!employeeFeeEnabled} value={employeeFeeEgp} onChange={e=>setEmployeeFeeEgp(Number(e.target.value))} className={fieldClass+' disabled:bg-slate-100 disabled:text-slate-400'}/></label><p className="mt-2 text-xs leading-6 text-slate-500">إعداد الرسوم محفوظ في قاعدة البيانات، لكن تفعيلها متوقف مؤقتًا لحين استكمال دورة الدفع وإرفاق إثبات التحويل ومراجعة الإدارة؛ إبقاء هذا الخيار مغلقًا يمنع تعطيل إرسال طلبات الموظفين.</p></div>
          </div>
        </section>
        <section className="rounded-3xl border border-white bg-white/95 p-5 shadow-[0_20px_60px_-38px_rgba(15,23,42,0.30)] sm:p-7">
          <h2 className="text-lg font-extrabold">المظهر وإتاحة التسجيل</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>اللون الأساسي<div className="mt-2 flex items-center gap-3"><input type="color" value={settings.primary_color} onChange={e=>update('primary_color',e.target.value)} className="h-12 w-16 cursor-pointer rounded-lg border p-1"/><code>{settings.primary_color}</code></div></label>
            <label className={labelClass}>اللون الثانوي<div className="mt-2 flex items-center gap-3"><input type="color" value={settings.secondary_color} onChange={e=>update('secondary_color',e.target.value)} className="h-12 w-16 cursor-pointer rounded-lg border p-1"/><code>{settings.secondary_color}</code></div></label>
            <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm font-extrabold text-slate-800">معاينة مباشرة للهوية البصرية</strong>
                <span className="text-xs font-semibold text-slate-500">تتحدث مع تغيير الألوان قبل الحفظ</span>
              </div>
              <div dir="rtl" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 text-white" style={{background:`linear-gradient(110deg, ${settings.secondary_color} 0%, ${settings.primary_color} 100%)`}}>
                  <div className="flex items-center gap-2">
                    {settings.logo_url && <img src={settings.logo_url} alt="" className="h-9 w-9 rounded-lg bg-white p-1 object-contain"/>}
                    <span className="font-black">{settings.platform_name}</span>
                  </div>
                  <span className="text-xs font-bold text-white/85">{settings.tagline}</span>
                  <span className="rounded-lg px-4 py-2 text-xs font-black text-white shadow-sm" style={{background:'#f97316'}}>ابدأ الآن</span>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-2">
                  <div className="rounded-xl p-4 text-white" style={{background:`linear-gradient(135deg, ${settings.secondary_color}, ${settings.primary_color})`}}>
                    <span className="text-xs font-bold text-white/80">بطاقة مميزة</span>
                    <p className="mt-2 font-extrabold">تسويق السيارات للشركات</p>
                    <span className="mt-3 inline-flex rounded-md px-3 py-1 text-xs font-black text-white" style={{background:'#f97316'}}>إجراء رئيسي</span>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <span className="text-xs font-bold text-slate-500">بطاقة محتوى</span>
                    <p className="mt-2 font-extrabold text-slate-800">معاينة تباين الألوان</p>
                    <span className="mt-3 inline-flex rounded-md px-3 py-1 text-xs font-black text-white" style={{background:settings.primary_color}}>اللون الأساسي</span>
                  </div>
                </div>
                <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs font-semibold text-slate-500">{settings.footer_text || 'نص التذييل'}</div>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">المعاينة تعرض الاسم والوصف والألوان ونص التذييل الحالي. التغييرات لا تُطبق على الموقع إلا بعد الحفظ.</p>
            </div>
            {([
              ['registration_enabled','السماح بإنشاء حسابات جديدة'],
              ['owner_registration_enabled','تسجيل ملاك السيارات'],
              ['company_registration_enabled','تسجيل الشركات'],
              ['supplier_registration_enabled','تسجيل موردي الأساطيل'],
              ['maintenance_mode','وضع الصيانة (إيقاف الواجهة العامة)']
            ] as const).map(([key,label])=><label key={key} className="flex items-center gap-3 rounded-xl border p-4 text-sm font-bold"><input type="checkbox" checked={settings[key]} onChange={e=>update(key,e.target.checked)} className="h-4 w-4"/>{label}</label>)}
            <p className="sm:col-span-2 rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-900"><ShieldCheck className="ml-1 inline" size={15}/> تؤثر هذه الخيارات على مسارات التسجيل والواجهة العامة فقط؛ وتظل لوحة صاحب المنصة متاحة لإعادة تشغيل الخدمة، ولا تُحذف الحسابات القائمة.</p>
          </div>
        </section>
        <div className="sticky bottom-3 flex justify-end rounded-2xl border bg-white/95 p-3 shadow-lg backdrop-blur"><button disabled={saving || Boolean(uploading)} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-blue-700 px-6 font-extrabold text-white disabled:opacity-50"><Save size={18}/>{saving ? 'جارٍ الحفظ...' : 'حفظ كل التعديلات'}</button></div>
      </form>}
    </div>
  </main>
}
