import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Building2, CarFront, MapPin, Wrench, ClipboardList, FileText, ImagePlus, LogOut, MessageCircle, Plus, RefreshCw, X, Clock3, CheckCircle2, XCircle, Send, Trash2, Megaphone, Bot, UserRound, AlertTriangle, Pencil, CalendarClock, Eye, CreditCard, Bell, Sparkles, WandSparkles, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { vehicleCatalog } from '../data/vehicleCatalog'
import PlatformBrand from './PlatformBrand'
import PlatformLoading from './PlatformLoading'
import AccountNotifications from './AccountNotifications'
import SupplierNavigation from './SupplierNavigation'
import AccountProfilePage from './AccountProfilePage'
import PlanUpgradeNotice from './PlanUpgradeNotice'
import PromotionalCarousel from './PromotionalCarousel'
import HomepageBanner from './HomepageBanner'
import CompanyPageTitleCard from './CompanyPageTitleCard'
import CompanyPageSidebar from './CompanyPageSidebar'
import { captureFormValues, clearFormDraft, readFormDraft, restoreFormValues, writeFormDraft } from '../lib/formDrafts'
import { createMyCarCheckout, PaymentMethodChoice, type MyCarPaymentMethod } from './PaymentMethodChoice'

type Role = 'company' | 'owner' | 'supplier'
type Organization = { id: string; name: string; organization_type: string; approval_status?: string | null }
type Vehicle = { id: string; make: string; model: string; model_year: number; vehicle_type: string; governorate: string; address?: string; transmission?: string; seats?: number; license_expiry_date: string | null; registration_expires_at?: string | null; with_driver?: boolean; has_gps?: boolean; notes?: string | null; review_note?: string | null; yearly_price_egp?: number | null; monthly_price_egp: number; review_status: string; payment_status: string; images?: { url: string; alt_text: string }[] }
type RentalOffer = { id: string; monthly_price_egp: number; yearly_price_egp: number | null; vehicle_count: number; message: string | null; status: string; created_at?: string; updated_at?: string; organizations: { id: string; name: string } | { id: string; name: string }[] | null }
type RentalOfferHistory = { id: string; offer_id: string; request_id: string; event_type: 'edited' | 'withdrawn' | 'deleted'; offer_snapshot: { monthly_price_egp?: number; yearly_price_egp?: number | null; vehicle_count?: number; message?: string | null }; occurred_at: string }
type VehicleReviewEvent = { id: string; vehicle_id: string; event_type: string; previous_status: string | null; new_status: string | null; summary: string; created_at: string }
type RentalRequest = { id: string; title: string; details: string | null; vehicle_type: string; quantity: number; duration_type: string; duration_months: number; governorate: string; with_driver: boolean; status: string; created_at: string; rental_offers?: RentalOffer[] }
type SubmittedOffer = { id: string; monthly_price_egp: number; yearly_price_egp: number | null; vehicle_count: number; message: string | null; status: 'submitted' | 'accepted' | 'rejected' | 'withdrawn' | string; created_at: string; updated_at: string; source: 'company' | 'employee'; rental_requests: { id: string; title: string; vehicle_type: string; quantity: number; governorate: string; status: string; seats?: number | null } | null }

const names: Record<Role, string> = { company: 'مساحة الشركة', owner: 'مساحة مالك السيارة', supplier: 'مساحة مورد الأسطول' }
const governorates = ['القاهرة','الجيزة','الإسكندرية','الدقهلية','البحر الأحمر','البحيرة','الفيوم','الغربية','الإسماعيلية','المنوفية','المنيا','القليوبية','الوادي الجديد','السويس','أسوان','أسيوط','بني سويف','بورسعيد','دمياط','الشرقية','جنوب سيناء','كفر الشيخ','مطروح','الأقصر','قنا','شمال سيناء','سوهاج']
const vehicleTypes = ['سيدان','SUV','ميكروباص','ميني باص','أتوبيس','نقل خفيف','نقل ثقيل','فان','أخرى']

function matchesRentalRequestVehicleType(vehicleType: string, requestType: string) {
  return requestType === 'أخرى'
    || vehicleType.trim().toLocaleLowerCase('ar') === requestType.trim().toLocaleLowerCase('ar')
    || (requestType === 'فان / ميكروباص' && ['فان', 'ميكروباص'].includes(vehicleType.trim()))
    || (requestType === 'نقل' && vehicleType.startsWith('نقل'))
}

function rentalRequestEligibilityMessage(vehicles: Vehicle[], request: RentalRequest, role: Role) {
  const approved = vehicles.filter(vehicle => vehicle.review_status === 'approved')
  if (!approved.length) return 'لا توجد سيارة معتمدة في أسطولك حتى الآن. أضف سيارة وانتظر اعتماد الإدارة.'
  const paid = approved.filter(vehicle => vehicle.payment_status === 'verified' || vehicle.payment_status === 'waived')
  if (!paid.length) return 'توجد سيارات مسجلة، لكن رسوم تسجيلها لم يتم تأكيدها بعد.'
  const today = new Date().toLocaleDateString('en-CA')
  const licensed = paid.filter(vehicle => !vehicle.license_expiry_date || vehicle.license_expiry_date >= today)
  if (!licensed.length) return 'رخص السيارات المعتمدة منتهية؛ حدّث بيانات الترخيص أولًا.'
  const registered = licensed.filter(vehicle => role !== 'owner' || (!!vehicle.registration_expires_at && new Date(vehicle.registration_expires_at).getTime() > Date.now()))
  if (!registered.length) return 'انتهت مدة تسجيل السيارة؛ جدّد التسجيل لتتمكن من تقديم عرض.'
  const withDriver = request.with_driver ? registered.filter(vehicle => vehicle.with_driver) : registered
  if (!withDriver.length) return 'الطلب يشترط توفير سيارة بسائق، ولا توجد سيارة معتمدة بسائق في أسطولك.'
  const sameGovernorate = withDriver.filter(vehicle => vehicle.governorate === request.governorate)
  if (!sameGovernorate.length) return 'لا توجد سيارة مطابقة للمحافظة المطلوبة: ' + request.governorate + '.'
  const sameType = sameGovernorate.filter(vehicle => matchesRentalRequestVehicleType(vehicle.vehicle_type, request.vehicle_type))
  if (!sameType.length) return 'نوع السيارة المطلوب (' + request.vehicle_type + ') غير متوفر في أسطولك حاليًا.'
  return 'لا توجد سيارة مستوفية لكل شروط الطلب حاليًا.'
}

function requestAgeLabel(createdAt: string, now = Date.now()) {
  const publishedAt = new Date(createdAt).getTime()
  if (!Number.isFinite(publishedAt)) return 'تاريخ النشر غير متاح'
  const elapsed = Math.max(0, now - publishedAt)
  const minutes = Math.floor(elapsed / 60000)
  if (minutes < 60) return minutes < 5 ? 'جديد' : `منذ ${minutes} دقيقة`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours < 2 ? 'منذ ساعة' : `منذ ${hours} ساعة`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'منذ يوم'
  if (days < 11) return `منذ ${days} أيام`
  return `منذ ${days} يومًا`
}

function inferVehicleProfile(make: string, model: string): { type: string; seats: number; confidence: 'high' | 'medium' | 'low' } {
  const text = `${make} ${model}`.toLowerCase()
  const has = (terms: string[]) => terms.some(term => text.includes(term.toLowerCase()))
  if (has(['hiace','urvan','staria','h-1','sprinter','transit','ducato','daily','toano','sunray','view','gran max','doblo','kangoo','dokker','berlingo','partner','expert','boxer','citan','v-class','carnival','odyssey','pacifica','voyager','carens','xpander','ertiga','xl7','apv','innova','avanza','veloz','livina','confero','g10','g50','g9','dream'])) return { type: 'فان', seats: has(['hiace','urvan','sprinter','transit','daily','toano','sunray','view','ducato','boxer','expert']) ? 12 : 7, confidence: 'medium' }
  if (has(['coaster','county','rosa','civilian','higer','king long','yutong','tourismo','marcopolo','school bus','minibus','ميني باص'])) return { type: 'ميني باص', seats: 24, confidence: 'high' }
  if (has(['bus','أتوبيس','autobus','coach','volvo b'])) return { type: 'أتوبيس', seats: 45, confidence: 'high' }
  if (has(['f-150','ranger','hilux','l200','d-max','poer','wingle','tunland','ram ','1500','2500','3500','canyon','sierra','yodha','pik up','pickup'])) return { type: 'نقل خفيف', seats: 5, confidence: 'medium' }
  if (has(['f-series','eurocargo','s-way','stralis','n-series','t-series','n300','proMaster','cargo','truck','نقل ثقيل'])) return { type: 'نقل ثقيل', seats: 3, confidence: 'medium' }
  if (has(['land cruiser','prado','fortuner','palisade','santa fe','sorento','telluride','pilot','highlander','pathfinder','patrol','terra','explorer','expedition','tahoe','suburban','yukon','durango','grand cherokee','commander','gls','gle','x7','x5','xc90','q7','q8','rx8','tiggo 8','h9','tank 500','okavango','teramont','touareg','cayenne','range rover','defender','discovery','mohave','ev9'])) return { type: 'SUV', seats: has(['palisade','santa fe','sorento','telluride','pilot','highlander','pathfinder','patrol','explorer','expedition','tahoe','suburban','yukon','gls','x7','xc90','q7','land cruiser','prado','fortuner','teramont','ev9','tank 500']) ? 7 : 5, confidence: 'medium' }
  if (has(['suv','crossover','tucson','sportage','creta','duster','captiva','captur','kicks','qashqai','x-trail','rav4','rush','raize','chr','c-hr','kona','venue','jolion','h6','tiggo 3','tiggo 4','tiggo 7','mg zs','mg hs','rx5','rx8','coolray','cs35','cs55','cs75','emzoom','emkoo','dashing','x70','x90','asx','outlander','pajero','eclipse cross','cx-3','cx-30','cx-5','cx-60','cx-9','cx-90','x1','x2','x3','x4','x6','x5','gla','glb','glc','eqa','eqb','q2','q3','q5','macan','ux','nx','rx','gx','lx','model y','model x','id.4','id.6','eletre'])) return { type: 'SUV', seats: 5, confidence: 'medium' }
  if (has(['microbus','ميكروباص','jumper','ducato passenger','n300','gran max'])) return { type: 'ميكروباص', seats: 14, confidence: 'medium' }
  if (has(['lorry','tractor','prime mover','heavy duty'])) return { type: 'نقل ثقيل', seats: 3, confidence: 'low' }
  if (has(['corolla','yaris','sunny','sentra','elantra','accent','cerato','picanto','rio','optra','aveo','lanos','cruze','logan','megane','flu ence','fluenc','symbol','301','206','208','tipo','linea','city','civic','accord','mazda 2','mazda 3','mazda 6','lancer','attrage','swift','baleno','ciaz','octavia','rapid','jetta','golf','polo','passat','c-class','e-class','a-class','3 series','5 series','series 3','series 5','a3','a4','a6','camry','verna','f3','mg 5','mg 6','mg 7','emgrand','arrizo','model 3','model s','model 7','s-class','is ','es ','gs ','ls '])) return { type: 'سيدان', seats: 5, confidence: 'medium' }
  return { type: 'سيدان', seats: 5, confidence: 'low' }
}

const vehicleModelProductionYears: Record<string, [number, number]> = {
  'Hyundai|Accent': [1994, 2026], 'Hyundai|Elantra': [1990, 2026], 'Hyundai|Verna': [1999, 2026], 'Hyundai|Tucson': [2004, 2026], 'Hyundai|Creta': [2014, 2026], 'Hyundai|Sonata': [1985, 2026],
  'Kia|Picanto': [2004, 2026], 'Kia|Rio': [1999, 2023], 'Kia|Cerato': [2003, 2026], 'Kia|Sportage': [1993, 2026], 'Kia|Sorento': [2002, 2026], 'Kia|Optima': [2000, 2020],
  'Nissan|Sunny': [1966, 2026], 'Nissan|Sentra': [1982, 2026], 'Nissan|Qashqai': [2006, 2026], 'Nissan|Juke': [2010, 2026], 'Nissan|X-Trail': [2000, 2026],
  'Toyota|Corolla': [1966, 2026], 'Toyota|Yaris': [1999, 2026], 'Toyota|Camry': [1982, 2026], 'Toyota|Land Cruiser': [1951, 2026], 'Toyota|Hilux': [1968, 2026],
  'Chevrolet|Lanos': [1997, 2017], 'Chevrolet|Aveo': [2002, 2020], 'Chevrolet|Optra': [2002, 2012], 'Chevrolet|Cruze': [2008, 2019], 'Chevrolet|Captiva': [2006, 2026],
  'Mitsubishi|Lancer': [1973, 2017], 'Mitsubishi|Lancer EX': [2007, 2017], 'Mitsubishi|Attrage': [2013, 2026], 'Mitsubishi|Pajero': [1982, 2021],
  'Renault|Logan': [2004, 2026], 'Renault|Megane': [1995, 2026], 'Renault|Fluence': [2009, 2016], 'Renault|Duster': [2010, 2026],
  'Peugeot|301': [2012, 2023], 'Peugeot|206': [1998, 2012], 'Peugeot|307': [2001, 2008], 'Peugeot|3008': [2008, 2026],
  'MG|MG 5': [2012, 2026], 'MG|ZS': [2017, 2026], 'MG|HS': [2018, 2026], 'BYD|F3': [2005, 2026],
  'BMW|Series 3': [1975, 2026], 'BMW|Series 5': [1972, 2026], 'Mercedes-Benz|C-Class': [1993, 2026], 'Mercedes-Benz|E-Class': [1993, 2026],
  'Volkswagen|Golf': [1974, 2026], 'Volkswagen|Passat': [1973, 2026], 'Volkswagen|Polo': [1975, 2026], 'Škoda|Octavia': [1996, 2026],
  'Honda|Civic': [1972, 2026], 'Honda|Accord': [1976, 2026], 'Suzuki|Swift': [1983, 2026], 'Suzuki|Alto': [1979, 2026]
}
function getVehicleModelYearRange(make: string, model: string) {
  const range = vehicleModelProductionYears[make + '|' + model]
  return range ? { start: range[0], end: Math.min(range[1], new Date().getFullYear()), exact: true } : { start: 1980, end: new Date().getFullYear(), exact: false }
}

const fieldClass = 'mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
const primaryClass = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 font-extrabold text-white hover:bg-blue-800 disabled:opacity-50'

export default function WorkspacePage({ role, employeeView = false }: { role: Role; employeeView?: boolean }) {
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null)
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [showReviewModal, setShowReviewModal] = useState(false)
  const [showCompanyFreeWelcome, setShowCompanyFreeWelcome] = useState(false)
  const [showSupplierWelcome, setShowSupplierWelcome] = useState(false)
  const [showOwnerWelcome, setShowOwnerWelcome] = useState(false)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [vehicleSearch, setVehicleSearch] = useState('')
  const [vehicleStatusFilter, setVehicleStatusFilter] = useState('all')
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState('all')
  const [vehicleGovernorateFilter, setVehicleGovernorateFilter] = useState('all')
  const [activeAdsCount, setActiveAdsCount] = useState(0)
  const [requests, setRequests] = useState<RentalRequest[]>([])
  const [submittedOffers, setSubmittedOffers] = useState<SubmittedOffer[]>([])
  const [offerHistory, setOfferHistory] = useState<RentalOfferHistory[]>([])
  const [offeredRequestIds, setOfferedRequestIds] = useState<Set<string>>(new Set())
  const [ageClock, setAgeClock] = useState(Date.now())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingStage, setSavingStage] = useState('')
  const [showVehicleSuccess, setShowVehicleSuccess] = useState(false)
  const [vehicleFormStep, setVehicleFormStep] = useState(1)
  const previousVehicleFormStep = useRef(vehicleFormStep)
  const [selectedModelYear, setSelectedModelYear] = useState(String(new Date().getFullYear()))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [planLimitNotice, setPlanLimitNotice] = useState('')
  const [canReuseRequests, setCanReuseRequests] = useState(false)
  const [offerRequest, setOfferRequest] = useState<string | null>(null)
  const [paymentVehicle, setPaymentVehicle] = useState<string | null>(null)
  const [paymentStageVehicle, setPaymentStageVehicle] = useState<Vehicle | null>(null)
  const [checkoutMethod, setCheckoutMethod] = useState<MyCarPaymentMethod>('manual')
  const [manualPaymentMethod, setManualPaymentMethod] = useState<'instapay' | 'vodafone_cash'>('instapay')
  const [paymentSubmissions, setPaymentSubmissions] = useState<Record<string, string>>({})
  const [paymentDetails, setPaymentDetails] = useState({ instapay_number: '', vodafone_cash_number: '' })
  const [registrationFees, setRegistrationFees] = useState({ ownerMonthly: 150, supplierMonthly: 150 })
  const [discountPreview, setDiscountPreview] = useState<{ code: string; original: number; discount: number; final: number } | null>(null)
  const [discountLoading, setDiscountLoading] = useState(false)
  const [discountFeedback, setDiscountFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [photoPreviews, setPhotoPreviews] = useState<{ file: File; url: string }[]>([])
  const [addressPickerOpen, setAddressPickerOpen] = useState(false)
  const [vehicleAddress, setVehicleAddress] = useState('')
  const [manualArea, setManualArea] = useState('')
  const [manualGovernorate, setManualGovernorate] = useState('')
  const [locationLookupLoading, setLocationLookupLoading] = useState(false)
  const [addressPickerError, setAddressPickerError] = useState('')
  const [addressPickerStep, setAddressPickerStep] = useState<'choice' | 'manual'>('choice')
  const [invalidVehicleFields, setInvalidVehicleFields] = useState<string[]>([])
  const [showVehicleValidation, setShowVehicleValidation] = useState(false)
  const [deleteVehicleTarget, setDeleteVehicleTarget] = useState<Vehicle | null>(null)
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null)
  const [editPhotoFiles, setEditPhotoFiles] = useState<File[]>([])
  const [ownerOfferStats, setOwnerOfferStats] = useState({ pending: 0, accepted: 0, declined: 0 })
  const [supplierOfferStats, setSupplierOfferStats] = useState({ pending: 0, accepted: 0, declined: 0, company: 0, employee: 0 })
  const [vehicleEngagement, setVehicleEngagement] = useState<Record<string, { conversations: number; directOffers: number }>>({})
  const [vehicleReviewEvents, setVehicleReviewEvents] = useState<Record<string, VehicleReviewEvent[]>>({})
  const [expandedVehicleTimeline, setExpandedVehicleTimeline] = useState<string | null>(null)
  const [vehiclePromotionStats, setVehiclePromotionStats] = useState<Record<string, { status: string; startsAt: string | null; endsAt: string | null; active: boolean; placementType: string | null; planName: string | null }>>({})
  const [activePromotionNoticeVehicle, setActivePromotionNoticeVehicle] = useState<Vehicle | null>(null)
  const [deleteVehicleReason, setDeleteVehicleReason] = useState('')
  const [deletingVehicle, setDeletingVehicle] = useState(false)
  const [selectedMake, setSelectedMake] = useState('')
  const [selectedModel, setSelectedModel] = useState('')
  const [gpsStatus, setGpsStatus] = useState('')
  const [inferredType, setInferredType] = useState('')
  const [inferredSeats, setInferredSeats] = useState(5)
  const [profileConfidence, setProfileConfidence] = useState<'high' | 'medium' | 'low'>('low')
  const path = window.location.pathname
  const isAccountPage = path.endsWith('/account')
  const isVehicleForm = path.endsWith('/vehicles/new')
  const isRequestForm = path.endsWith('/requests/new')
  const isCompanyVehicles = role === 'company' && path.includes('/vehicles')
  const isRequestList = path.includes('/requests') && !isRequestForm
  const isSupplierRequestList = role !== 'company' && path.includes('/requests')
  const isOfferTracking = role !== 'company' && path.endsWith('/offers')

  useEffect(() => {
    const previousStep = previousVehicleFormStep.current
    previousVehicleFormStep.current = vehicleFormStep
    if (!isVehicleForm || previousStep === vehicleFormStep) return
    const frame = window.requestAnimationFrame(() => {
      const activeStep = document.querySelector<HTMLElement>('[data-vehicle-step="' + vehicleFormStep + '"]')
      activeStep?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [vehicleFormStep, isVehicleForm])

  async function loadWorkspace() {
    if (!supabase) { window.location.replace('/?login=1'); return }
    const client = supabase
    setLoading(true)
    setError('')
    try {
    const { data: authData, error: authError } = await client.auth.getUser()
    if (authError || !authData.user) { window.location.replace('/?login=1'); return }
    const authUser = authData.user
    const { data: feeSettings } = await client.from('public_platform_settings').select('owner_vehicle_monthly_fee_egp,supplier_vehicle_registration_fee_egp').eq('id', true).maybeSingle()
    if (feeSettings) setRegistrationFees({ ownerMonthly: Number(feeSettings.owner_vehicle_monthly_fee_egp ?? 150), supplierMonthly: Number(feeSettings.supplier_vehicle_registration_fee_egp ?? 150) })
    setUser({ id: authUser.id, name: String(authUser.user_metadata?.display_name || authUser.user_metadata?.organization_name || 'مستخدم My Car'), email: authUser.email || authUser.phone || '' })
    const welcomePending = localStorage.getItem('mycar_welcome_banner') === '1'
    const vehiclePaymentPending = localStorage.getItem('mycar_vehicle_payment_banner') === '1'
    const ownerWelcomeKey = 'mycar_owner_welcome_pending_' + authUser.id
    const ownerWelcomeSeenKey = 'mycar_owner_welcome_seen_' + authUser.id
    const ownerWelcomeQueued = localStorage.getItem(ownerWelcomeKey) === '1'
    const ownerWelcomeAlreadySeen = localStorage.getItem(ownerWelcomeSeenKey) === '1'
    const companyFreeWelcomeKey = 'mycar_company_free_welcome_pending_' + authUser.id
    const companyFreeWelcomeSeenKey = 'mycar_company_free_welcome_seen_' + authUser.id
    const companyFreeWelcomePending = role === 'company'
      && localStorage.getItem(companyFreeWelcomeKey) === '1'
      && localStorage.getItem(companyFreeWelcomeSeenKey) !== '1'
    const supplierWelcomeKey = 'mycar_supplier_welcome_pending_' + authUser.id
    const supplierWelcomeSeenKey = 'mycar_supplier_welcome_seen_' + authUser.id
    const supplierWelcomePending = role === 'supplier'
      && localStorage.getItem(supplierWelcomeKey) === '1'
      && localStorage.getItem(supplierWelcomeSeenKey) !== '1'
    if (vehiclePaymentPending) {
      setNotice('تم استلام بيانات السيارة والتحويل بنجاح. طلبك الآن قيد مراجعة الإدارة، وستظهر حالة السيارة هنا حتى اكتمال المراجعة.')
    } else if (welcomePending) {
      setNotice('أهلًا بك في My Car! تم تأكيد بريدك وتجهيز حسابك بنجاح. نتمنى لك تجربة موفقة.')
    }
    const expectedType = role === 'owner' ? 'individual_owner' : role === 'supplier' ? 'fleet_supplier' : 'company'
    const { data: memberships, error: membershipError } = await client.from('organization_memberships').select('organization_id, organizations!inner(id,name,organization_type,approval_status)').eq('user_id', authUser.id).eq('organizations.organization_type', expectedType).limit(1)
    if (membershipError) { setError(membershipError.message); return }
    const member = memberships?.[0] as unknown as { organization_id: string; organizations: Organization | Organization[] | null } | undefined
    const org = Array.isArray(member?.organizations) ? member?.organizations[0] : member?.organizations
    if (!member?.organization_id || !org) { setError('لم يتم ربط حسابك بمؤسسة من النوع الصحيح بعد. سجّل الخروج ثم ادخل مجددًا، أو أعد إكمال التسجيل.'); return }
    if (org.organization_type !== expectedType) {
      const correctPath = org.organization_type === 'company' ? '/workspace/company' : org.organization_type === 'fleet_supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'
      window.location.replace(correctPath)
      return
    }
    // Google OAuth can return to the workspace without preserving the queued
    // localStorage marker in some browser redirect/session paths. For a newly
    // created owner account awaiting its first review, recover the one-time
    // welcome from the authenticated account creation timestamp.
    const accountCreatedAt = Date.parse(authUser.created_at)
    const accountCreatedWithin24Hours = Number.isFinite(accountCreatedAt)
      && Date.now() >= accountCreatedAt
      && Date.now() - accountCreatedAt <= 24 * 60 * 60 * 1000
    const ownerWelcomePending = role === 'owner'
      && !ownerWelcomeAlreadySeen
      && (ownerWelcomeQueued || (accountCreatedWithin24Hours && org.approval_status === 'pending_review'))
    // Supplier welcome should survive email-confirmation and OAuth redirects even
    // when browser storage markers are lost; mirror the owner's first-login fallback.
    const supplierWelcomeAlreadySeen = localStorage.getItem(supplierWelcomeSeenKey) === '1'
    const supplierWelcomePendingAfterSignup = role === 'supplier'
      && !supplierWelcomeAlreadySeen
      && (supplierWelcomePending || (accountCreatedWithin24Hours && org.approval_status === 'pending_review'))

    setOrganization({ ...org, id: member.organization_id })
    if (ownerWelcomePending) {
      localStorage.setItem(ownerWelcomeSeenKey, '1')
      localStorage.removeItem(ownerWelcomeKey)
      setShowOwnerWelcome(true)
    }
    if (companyFreeWelcomePending) {
      localStorage.setItem(companyFreeWelcomeSeenKey, '1')
      localStorage.removeItem(companyFreeWelcomeKey)
      setShowCompanyFreeWelcome(true)
    }
    if (supplierWelcomePendingAfterSignup) {
      localStorage.setItem(supplierWelcomeSeenKey, '1')
      localStorage.removeItem(supplierWelcomeKey)
      setShowSupplierWelcome(true)
    }
    if (role === 'company') {
      const { data: reuseAllowed } = await client.rpc('company_has_plan_feature', { p_organization_id: member.organization_id, p_feature: 'request_reuse' })
      setCanReuseRequests(reuseAllowed === true)
    }
    if (org.approval_status === 'pending_review') {
      const reviewNoticeKey = 'mycar_review_notice_seen_' + authUser.id
      if (localStorage.getItem(reviewNoticeKey) !== '1') setShowReviewModal(true)
    }
    if (welcomePending) localStorage.removeItem('mycar_welcome_banner')
    if (vehiclePaymentPending) localStorage.removeItem('mycar_vehicle_payment_banner')
    if (isAccountPage) { /* Profile metadata is already available from the authenticated user. */ } else if (role === 'company') {
      if (isCompanyVehicles) {
        const result = await client.from('vehicles').select('id,make,model,model_year,vehicle_type,governorate,license_expiry_date,monthly_price_egp,review_status,payment_status').eq('review_status','approved').in('payment_status',['verified','waived']).or(`license_expiry_date.is.null,license_expiry_date.gte.${new Date().toLocaleDateString('en-CA')}`).order('created_at',{ascending:false})
        if (result.error) setError(result.error.message); else setVehicles((result.data || []) as Vehicle[])
      } else {
        const result = await client.from('rental_requests').select('id,title,details,vehicle_type,quantity,duration_type,duration_months,governorate,with_driver,status,created_at,rental_offers(id,monthly_price_egp,yearly_price_egp,vehicle_count,message,status,created_at,updated_at,organizations(id,name))').eq('organization_id', member.organization_id).order('created_at',{ascending:false})
        if (result.error) setError(result.error.message); else {
          const companyRequests = (result.data || []) as unknown as RentalRequest[]
          setRequests(companyRequests)
          const requestIds = companyRequests.map(request => request.id)
          if (requestIds.length) {
            const historyResult = await client.from('rental_offer_history').select('id,offer_id,request_id,event_type,offer_snapshot,occurred_at').in('request_id', requestIds).order('occurred_at', { ascending: false })
            if (historyResult.error) setError('تعذر تحميل سجل تغييرات العروض المقبولة: ' + historyResult.error.message)
            else setOfferHistory((historyResult.data || []) as RentalOfferHistory[])
          } else setOfferHistory([])
        }
        if (path === '/workspace/company') {
          const cars = await client.from('vehicles').select('id,make,model,model_year,vehicle_type,governorate,license_expiry_date,monthly_price_egp,review_status,payment_status').eq('review_status','approved').in('payment_status',['verified','waived']).or(`license_expiry_date.is.null,license_expiry_date.gte.${new Date().toLocaleDateString('en-CA')}`).order('created_at',{ascending:false}).limit(4)
          if (!cars.error) setVehicles((cars.data || []) as Vehicle[])
        }
      }
    } else if (isOfferTracking) {
      const [companyOffersResult, employeeOffersResult] = await Promise.all([
        client.from('rental_offers').select('id,monthly_price_egp,yearly_price_egp,vehicle_count,message,status,created_at,updated_at,rental_requests(id,title,vehicle_type,quantity,governorate,status)').eq('organization_id', member.organization_id).order('created_at', { ascending: false }),
        client.from('employee_rental_offers').select('id,request_id,monthly_price_egp,status,message,driver_notes,created_at,updated_at,employee_rental_requests(id,title,vehicle_type,seats,governorate,status)').eq('created_by', authUser.id).order('created_at', { ascending: false })
      ])
      if (companyOffersResult.error) setError('تعذر تحميل عروض الشركات: ' + companyOffersResult.error.message)
      if (employeeOffersResult.error) setError(previous => previous ? previous + ' · تعذر تحميل عروض الموظفين: ' + employeeOffersResult.error.message : 'تعذر تحميل عروض الموظفين: ' + employeeOffersResult.error.message)
      const companyOffers = ((companyOffersResult.data || []) as unknown as SubmittedOffer[]).map(offer => ({ ...offer, source: 'company' as const }))
      const employeeOffers = (employeeOffersResult.data || []).map((offer: any) => {
        const request = Array.isArray(offer.employee_rental_requests) ? offer.employee_rental_requests[0] : offer.employee_rental_requests
        return {
          id: offer.id,
          monthly_price_egp: offer.monthly_price_egp,
          yearly_price_egp: null,
          vehicle_count: 1,
          message: offer.driver_notes || offer.message || null,
          status: offer.status,
          created_at: offer.created_at,
          updated_at: offer.updated_at || offer.created_at,
          source: 'employee' as const,
          rental_requests: request ? { id: request.id, title: request.title, vehicle_type: request.vehicle_type, quantity: 1, governorate: request.governorate, status: request.status, seats: request.seats } : null
        }
      })
      setSubmittedOffers([...companyOffers, ...employeeOffers].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()))
    } else if (!isRequestForm && !isRequestList) {
      const result = await client.from('vehicles').select('id,make,model,model_year,vehicle_type,governorate,address,transmission,seats,license_expiry_date,registration_expires_at,with_driver,has_gps,notes,yearly_price_egp,monthly_price_egp,review_status,payment_status').eq('organization_id',member.organization_id).order('created_at',{ascending:false})
      if (path === '/workspace/owner/vehicles' || path === '/workspace/supplier/vehicles') {
        const promotions = await client.from('vehicle_promotions').select('id,vehicle_id,status,starts_at,ends_at,payment_status,created_at,plan_placement_type_snapshot,plan_name_snapshot').eq('organization_id', member.organization_id)
        if (promotions.error) setError('تعذر تحميل عدد الإعلانات النشطة: ' + promotions.error.message)
        else {
          const now = Date.now()
          const isActivePromotion = (ad: NonNullable<typeof promotions.data>[number]) =>
            ad.status === 'approved'
            && (ad.payment_status === 'verified' || ad.payment_status === 'waived')
            && (!ad.starts_at || new Date(ad.starts_at).getTime() <= now)
            && (!ad.ends_at || new Date(ad.ends_at).getTime() > now)
          setActiveAdsCount((promotions.data || []).filter(isActivePromotion).length)
          const promotionByVehicle: Record<string, { status: string; startsAt: string | null; endsAt: string | null; active: boolean; placementType: string | null; planName: string | null }> = {}
          // Prefer a currently active promotion over newer rejected/cancelled/expired attempts.
          // If none is active, retain the latest attempt so its review state remains visible.
          const orderedPromotions = [...(promotions.data || [])].sort((a, b) =>
            Number(isActivePromotion(b)) - Number(isActivePromotion(a))
            || new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
          for (const ad of orderedPromotions) {
            if (!ad.vehicle_id || promotionByVehicle[ad.vehicle_id]) continue
            promotionByVehicle[ad.vehicle_id] = {
              status: ad.status,
              startsAt: ad.starts_at,
              endsAt: ad.ends_at,
              active: isActivePromotion(ad),
              placementType: ad.plan_placement_type_snapshot || null,
              planName: ad.plan_name_snapshot || null
            }
          }
          setVehiclePromotionStats(promotionByVehicle)
        }
      }
      if (result.error) setError(result.error.message)
      else {
        const vehicleRows = (result.data || []) as Vehicle[]
        const requestedPaymentVehicleId = new URLSearchParams(window.location.search).get('paymentVehicle')
        if (requestedPaymentVehicleId) {
          const pendingPaymentVehicle = vehicleRows.find(vehicle => vehicle.id === requestedPaymentVehicleId && vehicle.review_status === 'pending_payment')
          if (pendingPaymentVehicle) {
            const returnTo = role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'
            window.location.replace('/payment/checkout?purpose=vehicle_registration&entity_id=' + encodeURIComponent(pendingPaymentVehicle.id) + '&return_to=' + encodeURIComponent(returnTo))
            return
          }
        }
        // Clear previous card metrics before refreshing so an earlier result can never linger.
        if (role === 'owner') setVehicleEngagement({})
        if (path === '/workspace/owner/vehicles' || path === '/workspace/supplier/vehicles') {
          const openRequests = await client.from('rental_requests').select('id,title,details,vehicle_type,quantity,duration_type,duration_months,governorate,with_driver,status,created_at').eq('status','open').order('created_at',{ascending:false}).limit(20)
          if (!openRequests.error) {
             const availableRequests = (openRequests.data || []) as RentalRequest[]
             setRequests(availableRequests)
             if (role === 'owner' || role === 'supplier') {
               const [companyOffers, employeeOffers] = await Promise.all([
                 client.from('rental_offers').select('id,status').eq('organization_id', member.organization_id),
                 client.from('employee_rental_offers').select('id,status').eq('created_by', authUser.id)
               ])
               const statuses = [...(companyOffers.data || []), ...(employeeOffers.data || [])].map(item => item.status)
               const stats = {
                 pending: statuses.filter(status => status === 'submitted').length,
                 accepted: statuses.filter(status => status === 'accepted').length,
                 declined: statuses.filter(status => status === 'rejected' || status === 'withdrawn').length
               }
               if (role === 'owner') setOwnerOfferStats(stats)
               else setSupplierOfferStats({ ...stats, company: (companyOffers.data || []).length, employee: (employeeOffers.data || []).length })
             }
           }
        }
        if (vehicleRows.length) {
          if (role === 'owner') {
            const vehicleIds = vehicleRows.map(vehicle => vehicle.id)
            const [conversationRows, directOfferRows] = await Promise.all([
              client.from('conversations').select('id,vehicle_id,company_organization_id').eq('provider_organization_id', member.organization_id).not('company_organization_id', 'is', null).in('vehicle_id', vehicleIds),
              client.from('vehicle_offers').select('id,vehicle_id').eq('provider_organization_id', member.organization_id).in('vehicle_id', vehicleIds)
            ])
            if (conversationRows.error) setError('تعذر تحميل مؤشرات محادثات الشركات: ' + conversationRows.error.message)
            if (directOfferRows.error) setError(previous => previous ? previous + ' · تعذر تحميل العروض المباشرة: ' + directOfferRows.error.message : 'تعذر تحميل العروض المباشرة: ' + directOfferRows.error.message)
            const engagement: Record<string, { conversations: number; directOffers: number }> = {}
            for (const vehicle of vehicleRows) engagement[vehicle.id] = { conversations: 0, directOffers: 0 }
            const countedConversationIds = new Set<string>()
            for (const row of conversationRows.data || []) {
              if (!row.id || !row.vehicle_id || !row.company_organization_id || !engagement[row.vehicle_id] || countedConversationIds.has(row.id)) continue
              countedConversationIds.add(row.id)
              engagement[row.vehicle_id].conversations += 1
            }
            for (const row of directOfferRows.data || []) if (row.vehicle_id && engagement[row.vehicle_id]) engagement[row.vehicle_id].directOffers += 1
            setVehicleEngagement(engagement)
          } else setVehicleEngagement({})
          const paymentResult = await client.from('vehicle_payment_submissions').select('vehicle_id,review_status,created_at').in('vehicle_id', vehicleRows.map(vehicle => vehicle.id)).order('created_at', { ascending: false })
          if (!paymentResult.error) {
            const latest: Record<string, string> = {}
            for (const submission of paymentResult.data || []) {
              if (!latest[submission.vehicle_id]) latest[submission.vehicle_id] = submission.review_status
            }
            setPaymentSubmissions(latest)
          }
        } else setPaymentSubmissions({})
        if (vehicleRows.length) {
          const reviewFeedbackResult = role === 'supplier' ? await client.from('vehicle_review_feedback').select('vehicle_id,review_note').in('vehicle_id', vehicleRows.map(vehicle => vehicle.id)) : { data: [], error: null }
          if (reviewFeedbackResult.error) setError('تعذر تحميل أسباب مراجعة السيارات: ' + reviewFeedbackResult.error.message)
          const reviewFeedbackByVehicle = Object.fromEntries((reviewFeedbackResult.data || []).map(item => [item.vehicle_id, item.review_note])) as Record<string, string>
          const timelineResult = await client.from('vehicle_review_events').select('id,vehicle_id,event_type,previous_status,new_status,summary,created_at').in('vehicle_id', vehicleRows.map(vehicle => vehicle.id)).order('created_at', { ascending: false })
          if (timelineResult.error) setError('تعذر تحميل السجل الزمني لمراجعة السيارات: ' + timelineResult.error.message)
          const timelineByVehicle: Record<string, VehicleReviewEvent[]> = {}
          for (const event of (timelineResult.data || []) as VehicleReviewEvent[]) (timelineByVehicle[event.vehicle_id] ||= []).push(event)
          setVehicleReviewEvents(timelineByVehicle)
          const imageResult = await client.from('vehicle_images').select('vehicle_id,storage_path,alt_text,sort_order').in('vehicle_id', vehicleRows.map(vehicle => vehicle.id)).order('sort_order', { ascending: true })
          if (imageResult.error) setError('تم تحميل السيارات، لكن تعذر تحميل صورها: ' + imageResult.error.message)
          const imageRows = imageResult.data || []
          const signedImages = await Promise.all(imageRows.map(async image => {
            const signed = await client.storage.from('vehicle-images').createSignedUrl(image.storage_path, 3600)
            return signed.error || !signed.data?.signedUrl ? null : { vehicle_id: image.vehicle_id, url: signed.data.signedUrl, alt_text: image.alt_text || 'صورة السيارة' }
          }))
          setVehicles(vehicleRows.map(vehicle => ({ ...vehicle, review_note: reviewFeedbackByVehicle[vehicle.id] || null, images: signedImages.filter((image): image is { vehicle_id: string; url: string; alt_text: string } => Boolean(image && image.vehicle_id === vehicle.id)).map(image => ({ url: image.url, alt_text: image.alt_text })) })))
        } else setVehicles([])
      }
    } else {
      if (role === 'owner') {
        const ownerVehicles = await client.from('vehicles').select('id,make,model,model_year,vehicle_type,governorate,license_expiry_date,registration_expires_at,with_driver,monthly_price_egp,review_status,payment_status').eq('organization_id', member.organization_id)
        if (ownerVehicles.error) setError('تعذر تحميل سياراتك للتحقق من مطابقة الطلبات: ' + ownerVehicles.error.message)
        else setVehicles((ownerVehicles.data || []) as Vehicle[])
      }
      if (role === 'supplier') {
        const supplierVehicles = await client.from('vehicles').select('id,make,model,model_year,vehicle_type,governorate,license_expiry_date,registration_expires_at,with_driver,monthly_price_egp,review_status,payment_status').eq('organization_id', member.organization_id)
        if (supplierVehicles.error) setError('تعذر تحميل سيارات الأسطول للتحقق من أهلية تقديم العروض: ' + supplierVehicles.error.message)
        else setVehicles((supplierVehicles.data || []) as Vehicle[])
      }
      const result = await client.from('rental_requests').select('id,title,details,vehicle_type,quantity,duration_type,duration_months,governorate,with_driver,status,created_at').eq('status','open').order('created_at',{ascending:false})
      if (result.error) setError(result.error.message); else {
        const openRequests = (result.data || []) as RentalRequest[]
        setRequests(openRequests)
        if (openRequests.length) {
          const offerResult = await client.from('rental_offers').select('request_id').eq('organization_id', member.organization_id).in('request_id', openRequests.map(request => request.id))
          if (offerResult.error) setError('تعذر التحقق من العروض السابقة: ' + offerResult.error.message)
          else setOfferedRequestIds(new Set((offerResult.data || []).map((offer: { request_id: string }) => offer.request_id)))
        } else setOfferedRequestIds(new Set())
      }
    }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'تعذر تحميل بيانات مساحة العمل. حاول تحديث الصفحة.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadWorkspace() }, [])
  useEffect(() => {
    if (loading || !user || !organization) return
    const forms = Array.from(document.querySelectorAll<HTMLFormElement>('form[data-draft-key]'))
    for (const form of forms) {
      const key = form.dataset.draftKey
      if (!key) continue
      const draft = readFormDraft(key)
      if (!draft) continue
      restoreFormValues(form, draft.values)
      if (key.endsWith(':vehicle')) {
        const values = draft.values
        if (typeof values.make === 'string') setSelectedMake(values.make)
        if (typeof values.model === 'string') setSelectedModel(values.model)
        if (typeof values.vehicle_type === 'string') setInferredType(values.vehicle_type)
        if (typeof values.seats === 'string' || typeof values.seats === 'number') setInferredSeats(Number(values.seats) || 5)
        if (typeof values.has_gps === 'string') setGpsStatus(values.has_gps)
      }
    }
  }, [loading, user?.id, organization?.id, paymentVehicle, offerRequest, editingVehicle])
  const persistWorkspaceDraft = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget
    const key = form.dataset.draftKey
    if (key) writeFormDraft(key, captureFormValues(form))
  }
  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    const loadPaymentDetails = async () => {
      const { data: rpcData, error: rpcError } = await client.rpc('get_public_payment_details')
      if (!active) return
      let data = Array.isArray(rpcData) ? rpcData[0] : rpcData
      if (rpcError || !data) {
        const fallback = await client.from('public_platform_settings').select('instapay_number,vodafone_cash_number').eq('id', true).maybeSingle()
        if (!active) return
        if (fallback.error) { setError('تعذر تحميل بيانات الدفع الرسمية: ' + (rpcError?.message || fallback.error.message)); return }
        data = fallback.data
      }
      setPaymentDetails({ instapay_number: String(data?.instapay_number || '').trim(), vodafone_cash_number: String(data?.vodafone_cash_number || '').trim() })
    }
    void loadPaymentDetails()
    const refresh = () => { void loadPaymentDetails() }
    window.addEventListener('focus', refresh)
    return () => { active = false; window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    const offerId = new URLSearchParams(window.location.search).get('offer')
    if (!offerId || !submittedOffers.some(offer => offer.id === offerId)) return
    const timer = window.setTimeout(() => {
      document.getElementById(`offer-${offerId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 120)
    return () => window.clearTimeout(timer)
  }, [submittedOffers])
  useEffect(() => {
    if (!showOwnerWelcome) return
    const timer = window.setTimeout(() => setShowOwnerWelcome(false), 10000)
    return () => window.clearTimeout(timer)
  }, [showOwnerWelcome])
  useEffect(() => {
    if (!showCompanyFreeWelcome) return
    const timer = window.setTimeout(() => setShowCompanyFreeWelcome(false), 10000)
    return () => window.clearTimeout(timer)
  }, [showCompanyFreeWelcome])
  useEffect(() => {
    if (!showSupplierWelcome) return
    const timer = window.setTimeout(() => setShowSupplierWelcome(false), 10000)
    return () => window.clearTimeout(timer)
  }, [showSupplierWelcome])
  useEffect(() => { const timer = window.setInterval(() => setAgeClock(Date.now()), 60000); return () => window.clearInterval(timer) }, [])

  const vehicleFieldClass = (name: string) => `${fieldClass} ${invalidVehicleFields.includes(name) ? '!border-rose-500 !bg-rose-50/60 !ring-2 !ring-rose-100 placeholder:!text-rose-300' : ''}`

  async function signOut() { if (supabase) await supabase.auth.signOut(); window.location.replace('/') }

  function handleVehicleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (vehicleFormStep >= 3) { void saveVehicle(event); return }
    const formElement = event.currentTarget
    const panel = formElement.querySelector<HTMLElement>('[data-vehicle-step="' + vehicleFormStep + '"]')
    const controls = Array.from(panel?.querySelectorAll('input, select, textarea') || []) as Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
    const invalidNames = controls.filter(control => control.required && !control.checkValidity()).map(control => control.name)
    if (invalidNames.length) {
      setInvalidVehicleFields(invalidNames)
      setShowVehicleValidation(true)
      setError('استكمل البيانات المطلوبة في هذه المرحلة قبل الانتقال للخطوة التالية.')
      const firstInvalid = controls.find(control => invalidNames.includes(control.name))
      if (firstInvalid) { firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' }); firstInvalid.focus({ preventScroll: true }) }
      return
    }
    setInvalidVehicleFields([])
    setShowVehicleValidation(false)
    setError('')
    setVehicleFormStep(current => Math.min(3, current + 1))
  }
  async function saveVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const formElement = event.currentTarget
    const requiredControls = Array.from(formElement.elements).filter((element): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement).filter(element => element.required)
    const invalidNames = requiredControls.filter(element => !element.checkValidity()).map(element => element.name)
    if (photoPreviews.length < 1 || photoPreviews.length > 8) invalidNames.push('vehicle_photos')
    if (invalidNames.length) {
      setInvalidVehicleFields(invalidNames)
      setShowVehicleValidation(true)
      setError('يرجى استكمال البيانات المطلوبة الموضحة باللون الأحمر قبل الانتقال للخطوة التالية.')
      const firstInvalid = formElement.elements.namedItem(invalidNames[0])
      if (firstInvalid instanceof HTMLElement) { firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' }); firstInvalid.focus({ preventScroll: true }) }
      return
    }
    setInvalidVehicleFields([]); setShowVehicleValidation(false)
    if (!supabase || !user || !organization) { setError('انتهت جلسة الدخول أو لم يتم تحميل بيانات الحساب. حدّث الصفحة وسجّل الدخول مرة أخرى.'); return }
    setSaving(true); setSavingStage('جاري عملية التسجيل'); setError(''); setNotice('')
    const form = new FormData(formElement)
    const payload = {
      organization_id: organization.id, created_by: user.id,
      make: String(form.get('make') === 'أخرى / ماركة غير موجودة' ? form.get('custom_make') : form.get('make') || '').trim(), model: String(form.get('make') === 'أخرى / ماركة غير موجودة' || form.get('model') === 'أخرى / موديل غير موجود' ? form.get('custom_model') : form.get('model') || '').trim(),
      model_year: Number(form.get('model_year')), license_expiry_date: String(form.get('license_expiry_date') || ''), vehicle_type: String(form.get('vehicle_type') || ''),
      transmission: String(form.get('transmission') || 'automatic'), seats: Number(form.get('seats')),
      governorate: String(form.get('governorate') || ''), address: String(form.get('address') || '').trim(),
      monthly_price_egp: Number(form.get('monthly_price_egp')), yearly_price_egp: form.get('yearly_price_egp') ? Number(form.get('yearly_price_egp')) : null,
      with_driver: form.get('with_driver') === 'on', has_gps: form.get('has_gps') === 'yes', notes: String(form.get('notes') || '').trim() || null,
      review_status: 'pending_payment', payment_status: 'pending'
    }
    const photos = photoPreviews.map(photo => photo.file)
    if (photos.length < 1 || photos.length > 8) { setError('ارفع صورة واحدة على الأقل، وبحد أقصى 8 صور للسيارة.'); setSaving(false); setSavingStage(''); return }
    if (photos.some(photo => !['image/jpeg','image/png','image/webp'].includes(photo.type) || photo.size > 8 * 1024 * 1024)) { setError('الصور المقبولة JPG أو PNG أو WEBP، وبحد أقصى 8 ميجابايت لكل صورة.'); setSaving(false); setSavingStage(''); return }
    let savedVehicleId = ''
    const uploadedPaths: string[] = []
    try {
      setSavingStage('جاري عملية التسجيل')
      const insertPromise = supabase.from('vehicles').insert(payload).select('id').single()
      const insertResult = await Promise.race([
        insertPromise,
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('انتهت مهلة حفظ البيانات. تحقق من اتصال الإنترنت ثم حدّث الصفحة قبل إعادة المحاولة.')), 30000))
      ])
      if (insertResult.error || !insertResult.data) {
        const message = insertResult.error?.message || 'تعذر حفظ بيانات السيارة.'
        setError(message.includes('Could not find the table') ? 'قاعدة بيانات السيارات لم تُفعّل بعد. يلزم تطبيق Migration السيارات والطلبات أولًا.' : 'تعذر حفظ بيانات السيارة: ' + message)
        return
      }
      savedVehicleId = insertResult.data.id
      setSavingStage('جاري عملية التسجيل')
      for (let index = 0; index < photos.length; index++) {
        const photo = photos[index]
        const safeName = photo.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'vehicle-photo'
        const storagePath = organization.id + '/' + savedVehicleId + '/' + crypto.randomUUID() + '-' + safeName
        const uploadPromise = supabase.storage.from('vehicle-images').upload(storagePath, photo, { contentType: photo.type, upsert: false })
        const upload = await Promise.race([
          uploadPromise,
          new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('تأخر رفع الصورة رقم ' + (index + 1) + '. بيانات السيارة محفوظة بالفعل؛ يمكنك إعادة فتح الصفحة والتواصل مع الدعم لإكمال الصور.')), 45000))
        ])
        if (upload.error) throw new Error('تم حفظ بيانات السيارة، لكن تعذر رفع الصورة رقم ' + (index + 1) + ': ' + upload.error.message)
        uploadedPaths.push(storagePath)
        setSavingStage('جاري عملية التسجيل')
      }
      setSavingStage('جاري عملية التسجيل')
      const imageRows = uploadedPaths.map((storage_path, index) => ({ vehicle_id: savedVehicleId, organization_id: organization.id, storage_path, alt_text: payload.make + ' ' + payload.model, sort_order: index, created_by: user.id }))
      const imageInsertPromise = supabase.from('vehicle_images').insert(imageRows)
      const imageInsert = await Promise.race([
        imageInsertPromise,
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('تم حفظ بيانات السيارة ورفع الصور، لكن تأخر ربط الصور بالسجل. حدّث الصفحة قبل أي محاولة جديدة.')), 30000))
      ])
      if (imageInsert.error) throw new Error('تم حفظ بيانات السيارة، لكن تعذر ربط الصور بها: ' + imageInsert.error.message)
      setNotice('')
      clearFormDraft(`workspace:${user.id}:${organization.id}:${path}:vehicle`)
      formElement.reset()
      photoPreviews.forEach(photo => URL.revokeObjectURL(photo.url))
      setPhotoPreviews([])
      setVehicleAddress('')
      setSelectedMake(''); setSelectedModel(''); setInferredType(''); setInferredSeats(5); setProfileConfidence('low')
      setSaving(false)
      setSavingStage('')
      const checkoutParams = new URLSearchParams({
        purpose: 'vehicle_registration',
        entity_id: savedVehicleId,
        return_to: role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'
      })
      window.location.assign('/payment/checkout?' + checkoutParams.toString())
      return
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'حدث خطأ غير متوقع أثناء حفظ السيارة.'
      if (savedVehicleId) {
        setError(message + ' رقم سجل السيارة: ' + savedVehicleId + '. لا تعِد إرسال النموذج قبل تحديث الصفحة والتحقق من ظهور السيارة.')
        await loadWorkspace()
      } else {
        setError(message)
      }
    } finally {
      setSaving(false)
      setSavingStage('')
    }
  }

  async function saveVehicleEdits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user || !organization || !editingVehicle || saving) return
    const form = new FormData(event.currentTarget)
    const updates = {
      make: String(form.get('make') || '').trim(),
      model: String(form.get('model') || '').trim(),
      model_year: Number(form.get('model_year')),
      vehicle_type: String(form.get('vehicle_type') || ''),
      governorate: String(form.get('governorate') || ''),
      address: String(form.get('address') || '').trim(),
      transmission: String(form.get('transmission') || 'automatic'),
      seats: Number(form.get('seats')),
      license_expiry_date: String(form.get('license_expiry_date') || ''),
      monthly_price_egp: Number(form.get('monthly_price_egp')),
      yearly_price_egp: form.get('yearly_price_egp') ? Number(form.get('yearly_price_egp')) : null,
      with_driver: form.get('with_driver') === 'on',
      has_gps: form.get('has_gps') === 'on',
      notes: String(form.get('notes') || '').trim() || null
    }
    if (!updates.make || !updates.model || !updates.governorate || !updates.address || !updates.license_expiry_date || updates.model_year < 1990 || updates.model_year > 2100 || updates.monthly_price_egp < 0 || updates.seats < 2 || updates.seats > 60) {
      setError('راجع بيانات السيارة؛ توجد حقول مطلوبة أو قيم غير صحيحة.')
      return
    }
    if ((editingVehicle.images?.length || 0) + editPhotoFiles.length > 8) {
      setError('الحد الأقصى 8 صور للسيارة. الصور الحالية ستظل محفوظة عند إضافة صور جديدة.')
      return
    }
    setSaving(true); setError(''); setNotice('')
    try {
      const { data, error: updateError } = await supabase.rpc('owner_update_vehicle_details', { p_vehicle_id: editingVehicle.id, p_updates: updates })
      if (updateError || !data) throw new Error(updateError?.message || 'تعذر تحديث بيانات السيارة.')
      for (let index = 0; index < editPhotoFiles.length; index++) {
        const photo = editPhotoFiles[index]
        if (!['image/jpeg','image/png','image/webp'].includes(photo.type) || photo.size > 8 * 1024 * 1024) throw new Error('الصور المقبولة JPG أو PNG أو WEBP وبحد أقصى 8 ميجابايت للصورة.')
        const safeName = photo.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'vehicle-photo'
        const storagePath = organization.id + '/' + editingVehicle.id + '/' + crypto.randomUUID() + '-' + safeName
        const upload = await supabase.storage.from('vehicle-images').upload(storagePath, photo, { contentType: photo.type, upsert: false })
        if (upload.error) throw new Error('تم تحديث البيانات، لكن تعذر رفع صورة إضافية: ' + upload.error.message)
        const imageInsert = await supabase.from('vehicle_images').insert({ vehicle_id: editingVehicle.id, organization_id: organization.id, storage_path: storagePath, alt_text: updates.make + ' ' + updates.model, sort_order: (editingVehicle.images?.length || 0) + index, created_by: user.id })
        if (imageInsert.error) throw new Error('تم رفع الصورة لكن تعذر ربطها بالسيارة: ' + imageInsert.error.message)
      }
      clearFormDraft(`workspace:${user.id}:${organization.id}:${path}:edit:${editingVehicle.id}`)
      setEditingVehicle(null); setEditPhotoFiles([])
      setNotice(editingVehicle.review_status === 'approved' ? 'تم تحديث بيانات السيارة وإرسالها للمراجعة من جديد. ستختفي مؤقتًا من الكتالوج حتى اعتماد التعديلات.' : 'تم تحديث بيانات السيارة بنجاح.')
      await loadWorkspace()
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'حدث خطأ أثناء تحديث السيارة.') }
    finally { setSaving(false) }
  }

  async function deleteVehicle() {
    if (!supabase || !organization || !deleteVehicleTarget || !deleteVehicleReason || deletingVehicle) return
    setDeletingVehicle(true); setError(''); setNotice('')
    try {
      const vehicleId = deleteVehicleTarget.id
      // Keep the parent row available while Storage RLS validates ownership of its image paths.
      const imageRows = await supabase.from('vehicle_images').select('storage_path').eq('vehicle_id', vehicleId).eq('organization_id', organization.id)
      if (imageRows.error) throw new Error('تعذر تجهيز ملفات السيارة للحذف: ' + imageRows.error.message)
      const paths = (imageRows.data || []).map(row => row.storage_path).filter(Boolean)
      if (paths.length) {
        const storageResult = await supabase.storage.from('vehicle-images').remove(paths)
        if (storageResult.error) throw new Error('تعذر حذف صور السيارة من التخزين: ' + storageResult.error.message + '. لم يتم حذف سجل السيارة؛ حاول مرة أخرى.')
      }
      // Related image/payment rows are configured with ON DELETE CASCADE; deleting them
      // individually is blocked by their intentionally restricted RLS policies.
      const result = await supabase.from('vehicles').delete().eq('id', vehicleId).eq('organization_id', organization.id).select('id').maybeSingle()
      if (result.error) throw new Error('تعذر حذف السيارة: ' + result.error.message)
      if (!result.data?.id) throw new Error('لم يتم حذف السيارة. تأكد أن السيارة تابعة لحسابك وأن لديك صلاحية حذفها.')
      setVehicles(current => current.filter(vehicle => vehicle.id !== vehicleId))
      setPaymentSubmissions(current => { const next = { ...current }; delete next[vehicleId]; return next })
      if (paymentVehicle === vehicleId) setPaymentVehicle(null)
      const reason = deleteVehicleReason
      setDeleteVehicleTarget(null); setDeleteVehicleReason('')
      setNotice('تم حذف السيارة وملفاتها المرتبطة بنجاح. سبب الحذف: ' + reason + '.')
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'حدث خطأ أثناء حذف السيارة. حاول مرة أخرى.') }
    finally { setDeletingVehicle(false) }
  }

  async function reuseRequest(request: RentalRequest) {
    if (!supabase || !organization || saving) return
    setError(''); setNotice(''); setPlanLimitNotice('')
    const { data: allowed, error: featureError } = await supabase.rpc('company_has_plan_feature', { p_organization_id: organization.id, p_feature: 'request_reuse' })
    if (featureError) { setError('تعذر التحقق من صلاحية إعادة استخدام الطلب. حاول مرة أخرى.'); return }
    if (allowed !== true) { setPlanLimitNotice('إعادة استخدام طلبات التأجير متاحة ضمن الباقة الاحترافية وباقة المؤسسات. يمكنك ترقية اشتراك شركتك لتفعيل الميزة.'); return }
    setSaving(true)
    const { data: newRequestId, error: reuseError } = await supabase.rpc('company_reuse_rental_request', { p_request_id: request.id })
    setSaving(false)
    if (reuseError) {
      if (/الحد الشهري|الباقة|اشتراك سارٍ/i.test(reuseError.message)) setPlanLimitNotice(reuseError.message)
      else setError('تعذر إعادة استخدام الطلب: ' + reuseError.message)
      return
    }
    if (!newRequestId) { setError('لم يتم إنشاء الطلب الجديد. حدّث الصفحة وحاول مرة أخرى.'); return }
    setNotice('تم إنشاء طلب جديد بنفس بيانات الطلب السابق. يمكنك تعديل التفاصيل من الطلب الجديد.')
    await loadWorkspace()
  }

  async function saveRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user || !organization) return
    setSaving(true); setError(''); setNotice(''); setPlanLimitNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const durationType = String(form.get('duration_type') || 'monthly')
    const payload = {
      organization_id: organization.id, created_by: user.id,
      title: String(form.get('title') || '').trim(), vehicle_type: String(form.get('vehicle_type') || ''),
      quantity: Number(form.get('quantity')), duration_type: durationType,
      duration_months: durationType === 'yearly' ? Number(form.get('duration_months') || 12) : Number(form.get('duration_months') || 1),
      governorate: String(form.get('governorate') || ''), with_driver: form.get('with_driver') === 'on',
      details: String(form.get('details') || '').trim() || null, status: 'open'
    }
    // Pre-check the monthly request allowance for both free and subscribed companies.
    const { data: hasCurrentPlan, error: subscriptionCheckError } = await supabase.rpc('company_subscription_is_current', { p_organization_id: organization.id })
    if (subscriptionCheckError) { setSaving(false); setError('تعذر التحقق من حالة اشتراك الشركة. حاول مرة أخرى.'); return }
    let monthlyLimit = 3
    let periodStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
    let periodEnd = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString()
    if (hasCurrentPlan === true) {
      const { data: limits, error: limitsError } = await supabase.rpc('company_current_plan_limits', { p_organization_id: organization.id })
      if (limitsError || !limits) { setSaving(false); setError('تعذر قراءة حدود الباقة الحالية. حاول مرة أخرى.'); return }
      const rawLimit = limits.monthly_requests
      monthlyLimit = rawLimit === 'unlimited' ? Number.POSITIVE_INFINITY : Number(rawLimit)
      const { data: period, error: periodError } = await supabase.rpc('company_current_subscription_period', { p_organization_id: organization.id })
      if (periodError || !period?.starts_at || !period?.ends_at) { setSaving(false); setError('تعذر التحقق من مدة الاشتراك الحالية. حاول مرة أخرى.'); return }
      periodStart = period.starts_at
      periodEnd = period.ends_at
    }
    if (Number.isFinite(monthlyLimit)) {
      const { count, error: countError } = await supabase.from('rental_requests').select('id', { count: 'exact', head: true }).eq('organization_id', organization.id).gte('created_at', periodStart).lt('created_at', periodEnd)
      if (countError) { setSaving(false); setError('تعذر التحقق من حد الطلبات الشهري. حاول مرة أخرى.'); return }
      if ((count || 0) >= monthlyLimit) {
        setSaving(false)
        setPlanLimitNotice(hasCurrentPlan === true
          ? 'وصلت إلى الحد المسموح به في باقتك (' + monthlyLimit + ' طلبات) خلال مدة الاشتراك الحالية. يمكنك ترقية الباقة لمتابعة إضافة طلبات جديدة.'
          : 'استخدمت الحد المجاني المسموح به (3 طلبات خلال الشهر الحالي). اشترك في إحدى باقات الشركات لمتابعة نشر الطلبات وزيادة حدود الاستخدام.')
        return
      }
    }
    const { error: saveError } = await supabase.from('rental_requests').insert(payload)
    setSaving(false)
    if (saveError) {
      const message = saveError.message.includes('Could not find the table') ? 'قاعدة بيانات الطلبات لم تُفعّل بعد. يلزم تطبيق Migration السيارات والطلبات أولًا.' : saveError.message
      if (saveError.code === '42501' && /row-level security|policy/i.test(message)) setPlanLimitNotice('لم تسمح صلاحيات الشركة بإضافة الطلب. تحقق من اشتراكك الحالي وحدود الباقة، أو تواصل مع مسؤول المنصة إذا كان حسابك قيد المراجعة.')
      else setError(message)
      return
    }
    setNotice('تم نشر طلب التأجير بنجاح، ويمكن لملاك السيارات وموردي الأساطيل الاطلاع عليه وتقديم عروض.')
    clearFormDraft(`workspace:${user.id}:${organization.id}:${path}:request`)
    formElement.reset()
    await loadWorkspace()
  }

  async function saveOffer(event: FormEvent<HTMLFormElement>, requestId: string) {
    event.preventDefault()
    if (!supabase || !user || !organization) return
    setSaving(true); setError(''); setNotice('')
    const form = new FormData(event.currentTarget)
    const payload = {
      request_id: requestId, organization_id: organization.id, created_by: user.id,
      monthly_price_egp: Number(form.get('monthly_price_egp')),
      yearly_price_egp: form.get('yearly_price_egp') ? Number(form.get('yearly_price_egp')) : null,
      vehicle_count: Number(form.get('vehicle_count')),
      message: String(form.get('message') || '').trim() || null, status: 'submitted'
    }
    const { error: saveError } = await supabase.from('rental_offers').insert(payload)
    setSaving(false)
    if (saveError) { setError(saveError.code === '23505' ? 'سبق أن قدمت عرضًا لهذا الطلب.' : saveError.code === '42501' ? 'تعذر إرسال العرض: تأكد من وجود عدد كافٍ من السيارات المعتمدة والمدفوعة والمطابقة للطلب، وأن الترخيص ساري.' : saveError.message.includes('Could not find the table') ? 'قاعدة بيانات العروض لم تُفعّل بعد. يلزم تطبيق Migration السيارات والطلبات أولًا.' : saveError.message); return }
    clearFormDraft(`workspace:${user.id}:${organization.id}:${path}:offer:${requestId}`)
    setOfferRequest(null)
    setNotice('تم إرسال عرضك للشركة بنجاح. يمكنك متابعة حالة العرض من صفحة «متابعة العروض».')
    window.location.href = role === 'owner' ? '/workspace/owner/offers' : '/workspace/supplier/offers'
  }

  async function respondToRentalOffer(offerId: string, requestId: string, status: 'accepted' | 'rejected') {
    if (!supabase || !organization || saving) return
    setSaving(true); setError(''); setNotice('')
    const { data, error: updateError } = await supabase.rpc('company_respond_to_rental_offer', {
      p_offer_id: offerId,
      p_status: status
    })
    setSaving(false)
    if (updateError) { setError('تعذر تحديث حالة العرض: ' + updateError.message); return }
    if (data !== true) { setError('لم يتم تأكيد تحديث العرض. حدّث الصفحة لمراجعة حالته الحالية.'); return }
    setRequests(current => current.map(request => request.id !== requestId ? request : {
      ...request,
      rental_offers: (request.rental_offers || []).map(offer => offer.id === offerId ? { ...offer, status } : offer)
    }))
    setNotice(status === 'accepted' ? 'تم قبول العرض بنجاح. يمكنك استكمال التفاصيل عبر مراسلات المنصة.' : 'تم رفض العرض وتحديث حالته بنجاح.')
  }

  async function startConversation(requestId: string, providerOrganizationId: string) {
    if (!supabase || !user || !organization) return
    setError(''); setNotice('')
    const { data: existing, error: lookupError } = await supabase.from('conversations').select('id').eq('request_id',requestId).eq('company_organization_id',organization.id).eq('provider_organization_id',providerOrganizationId).maybeSingle()
    if (lookupError) { setError(lookupError.message); return }
    if (existing?.id) { window.location.href='/workspace/company/messages?conversation='+existing.id; return }
    const { data, error: createError } = await supabase.from('conversations').insert({ request_id:requestId, company_organization_id:organization.id, provider_organization_id:providerOrganizationId, created_by:user.id }).select('id').single()
    if (createError) { setError(createError.message); return }
    window.location.href='/workspace/company/messages?conversation='+data.id
  }

  async function previewVehicleDiscount(vehicle: Vehicle, formElement: HTMLFormElement) {
    if (!supabase || !formElement) return
    const form = new FormData(formElement)
    const code = String(form.get('coupon_code') || '').trim().toUpperCase()
    if (!code) { setDiscountPreview(null); setDiscountFeedback({ type: 'error', text: 'اكتب كود الخصم أولًا.' }); return }
    setDiscountLoading(true); setError(''); setDiscountFeedback(null)
    const periodMonths = Number(form.get('period_months') || 1)
    let data: any = null
    let previewError: { message: string } | null = null
    try {
      const result = await supabase.rpc('preview_discount_code', { p_code: code, p_service: 'vehicle_registration', p_reference_id: vehicle.id, p_period: 'monthly', p_period_months: periodMonths })
      data = result.data
      previewError = result.error
    } catch (caught) {
      previewError = { message: caught instanceof Error ? caught.message : 'تعذر الاتصال بخدمة التحقق من البروموكود.' }
    }
    setDiscountLoading(false)
    if (previewError || !data) {
      setDiscountPreview(null)
      const rawMessage = previewError?.message || 'تعذر التحقق من كود الخصم.'
      let message = rawMessage
      if (rawMessage.includes('لقد استخدمت هذا الكود الحد الأقصى')) message = 'تم استخدام هذا البروموكود بالفعل على حسابك، ولا يمكن استخدامه مرة أخرى حسب شروط الكود.'
      else if (rawMessage.includes('كود الخصم غير صالح أو منتهي الصلاحية')) message = 'هذا البروموكود غير موجود أو غير مفعل أو خارج فترة صلاحيته. راجع كتابة الكود أو تواصل مع إدارة المنصة.'
      else if (/jwt|token|session|auth session|refresh token/i.test(rawMessage)) message = 'تعذر التحقق من جلسة تسجيل الدخول. حدّث الجلسة بتسجيل الدخول مرة أخرى ثم أعد تطبيق الكود؛ لم يتم إرسال طلب الدفع.'
      else if (/failed to fetch|network|timeout|fetch error/i.test(rawMessage)) message = 'تعذر الاتصال بخدمة التحقق من البروموكود. تحقق من الإنترنت ثم أعد المحاولة؛ لم يتم إرسال طلب الدفع.'
      else if (rawMessage.includes('تم استنفاد عدد مرات استخدام الكود')) message = 'تم استنفاد العدد المسموح لاستخدام هذا البروموكود.'
      else if (rawMessage.includes('كود الخصم غير متاح لهذه الخدمة')) message = 'هذا البروموكود غير متاح لخدمة تسجيل السيارة.'
      else if (rawMessage.includes('كود الخصم غير متاح لنوع حسابك')) message = 'هذا البروموكود غير متاح لنوع حسابك.'
      else if (rawMessage.includes('هذا الكود مخصص للعملاء الجدد')) message = 'هذا البروموكود مخصص للعملاء الجدد فقط ولا ينطبق على هذا الحساب.'
      else if (rawMessage.includes('قيمة الطلب أقل من الحد الأدنى')) message = 'قيمة الرسوم أقل من الحد الأدنى المطلوب لتفعيل هذا البروموكود.'
      setDiscountFeedback({ type: 'error', text: message })
      return
    }
    setDiscountPreview({ code: String(data.code || code), original: Number(data.original_amount_egp || 0), discount: Number(data.discount_amount_egp || 0), final: Number(data.final_amount_egp || 0) })
    setDiscountFeedback({ type: 'success', text: 'تم التحقق من البروموكود وتطبيق الخصم بنجاح.' })
  }

  async function submitTransfer(event: FormEvent<HTMLFormElement>, vehicle: Vehicle) {
    event.preventDefault()
    if (saving || !supabase || !user || !organization) return
    setSaving(true); setError(''); setNotice('')
    const form = new FormData(event.currentTarget)
    const months = Number(form.get('period_months') || 1)
    const selectedTransferMethod = String(form.get('transfer_method') || manualPaymentMethod)
    const senderMobile = String(form.get('sender_mobile') || '').trim()
    const senderName = String(form.get('sender_name') || '').trim()
    if (checkoutMethod === 'manual' && selectedTransferMethod === 'vodafone_cash' && (!/^01[0125][0-9]{8}$/.test(senderMobile) || !senderName)) {
      setSaving(false)
      setError('أدخل رقم موبايل التحويل المصري المكوّن من 11 رقمًا واسم صاحب التحويل.')
      return
    }
    if (checkoutMethod === 'online') {
      const couponCode = String(form.get('coupon_code') || '').trim().toUpperCase()
      if (couponCode && discountPreview?.code === couponCode && discountPreview.final <= 0) {
        const zeroDuePayload = {
          vehicle_id: vehicle.id, organization_id: organization.id, submitted_by: user.id,
          amount_egp: (role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly) * months,
          period_months: months,
          coupon_code: couponCode, transfer_method: 'online',
          transfer_reference: 'لا يوجد مبلغ مستحق بعد الخصم', proof_path: null, review_status: 'pending'
        }
        const { error: zeroDueError } = await supabase.from('vehicle_payment_submissions').insert(zeroDuePayload)
        setSaving(false)
        if (zeroDueError) { setError(zeroDueError.message); return }
        clearFormDraft(`workspace:${user.id}:${organization.id}:${path}:payment:${vehicle.id}`)
        setPaymentVehicle(null); setPaymentStageVehicle(null); setCheckoutMethod('manual')
        window.history.replaceState({}, '', window.location.pathname)
        setCheckoutMethod('manual')
    setPaymentSubmissions(current => ({ ...current, [vehicle.id]: 'pending' }))
        localStorage.removeItem('mycar_vehicle_payment_banner')
        setShowVehicleSuccess(true)
        window.setTimeout(() => window.location.replace(role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'), 6000)
        return
      }
      try {
        await createMyCarCheckout({ purpose: 'vehicle_registration', entityId: vehicle.id, periodMonths: months, couponCode: couponCode || null })
      } catch (checkoutError) {
        setSaving(false)
        setError(checkoutError instanceof Error ? checkoutError.message : 'تعذر بدء الدفع الإلكتروني. يمكنك اختيار التحويل اليدوي.')
      }
      return
    }
    const proof = form.get('payment_proof')
    let proofPath: string | null = null
    if (proof instanceof File && proof.size > 0) {
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
      if (!allowed.includes(proof.type) || proof.size > 5 * 1024 * 1024) {
        setSaving(false); setError('ملف الإثبات يجب أن يكون صورة JPG أو PNG أو WEBP أو PDF وبحجم لا يتجاوز 5 ميجابايت.'); return
      }
      const extension = proof.type === 'application/pdf' ? 'pdf' : proof.type.split('/')[1].replace('jpeg','jpg')
      proofPath = organization.id + '/' + vehicle.id + '/' + crypto.randomUUID() + '.' + extension
      const { error: uploadError } = await supabase.storage.from('payment-proofs').upload(proofPath, proof, { contentType: proof.type, upsert: false })
      if (uploadError) { setSaving(false); setError('تعذر رفع إثبات التحويل: ' + uploadError.message); return }
    }
    const payload = {
      vehicle_id: vehicle.id, organization_id: organization.id, submitted_by: user.id,
      amount_egp: (role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly) * months,
      period_months: months,
      coupon_code: String(form.get('coupon_code') || '').trim().toUpperCase() || null,
      transfer_method: selectedTransferMethod,
      transfer_reference: [
        selectedTransferMethod === 'vodafone_cash' ? 'رقم موبايل التحويل: ' + senderMobile : null,
        selectedTransferMethod === 'vodafone_cash' ? 'اسم صاحب التحويل: ' + senderName : null,
        'رقم العملية: ' + String(form.get('transfer_reference') || '').trim(),
        'تاريخ التحويل: ' + String(form.get('transfer_date') || '').trim(),
        'الملاحظات: ' + String(form.get('transfer_notes') || '').trim()
      ].join(' | '),
      proof_path: proofPath,
      review_status: 'pending'
    }
    const { error: saveError } = await supabase.from('vehicle_payment_submissions').insert(payload)
    setSaving(false)
    if (saveError) {
      if (proofPath) await supabase.storage.from('payment-proofs').remove([proofPath])
      setError(saveError.message.includes('Could not find the table') ? 'نموذج التحويل لم يُفعّل بعد. يلزم تطبيق Migration مراجعة التحويلات.' : saveError.message); return
    }
    clearFormDraft(`workspace:${user.id}:${organization.id}:${path}:payment:${vehicle.id}`)
    setPaymentVehicle(null)
    setPaymentStageVehicle(null)
    window.history.replaceState({}, '', window.location.pathname)
    setPaymentSubmissions(current => ({ ...current, [vehicle.id]: 'pending' }))
    localStorage.removeItem('mycar_vehicle_payment_banner')
    setShowVehicleSuccess(true)
    window.setTimeout(() => {
      window.location.replace(role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles')
    }, 6000)
  }

  if (loading || !user) return <PlatformLoading pageName={isVehicleForm ? 'صفحة إضافة سيارة جديدة' : undefined} />;

  const reviewNoticeAlreadySeen = localStorage.getItem('mycar_review_notice_seen_' + user.id) === '1'
  const reviewStatusNotice = organization?.approval_status === 'pending_review' && !reviewNoticeAlreadySeen ? (
    <>
      <div role="status" className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950 shadow-sm"><span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><Clock3 size={19}/></span><div><p className="font-extrabold">حسابك قيد المراجعة</p><p className="mt-1 text-sm leading-6 text-amber-900">بيانات حسابك وصلت لفريق My Car وهي حاليًا قيد المراجعة. هنبلغك فور اعتماد الحساب وتفعيل خدماته.</p></div></div>
      {showReviewModal && <div className="fixed inset-0 z-[130] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation"><section role="alertdialog" aria-modal="true" aria-labelledby="account-review-title" className="w-full max-w-md overflow-hidden rounded-3xl border border-amber-100 bg-white text-center shadow-2xl"><div className="h-2 bg-gradient-to-l from-amber-400 via-orange-400 to-blue-600"/><div className="px-6 py-8 sm:px-9"><div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-amber-50 text-amber-600 ring-8 ring-amber-50/70"><Clock3 size={39}/></div><h2 id="account-review-title" className="mt-6 text-xl font-black text-slate-900 sm:text-2xl">حسابك قيد المراجعة</h2><span className="mt-3 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800">في انتظار الموافقة</span><p className="mt-4 text-sm leading-7 text-slate-600">شكرًا لتسجيلك في منصة My Car عربيتي. تم استلام بيانات حسابك بنجاح، وهي حاليًا قيد المراجعة من فريق الإدارة.</p><p className="mt-2 text-sm leading-7 text-slate-600">هنرسل لك إشعارًا فور الانتهاء من مراجعة حسابك وتفعيل خدمات المنصة.</p><button type="button" onClick={() => { localStorage.setItem('mycar_review_notice_seen_' + (user?.id || 'account'), '1'); setShowReviewModal(false) }} className="mt-7 min-h-12 w-full rounded-xl bg-[#123b68] px-5 font-extrabold text-white shadow-lg transition hover:bg-blue-900">حسنًا، فهمت</button></div></section></div>}
    </>
  ) : null;
  const isWorkspaceHome = (role === 'company' && path === '/workspace/company') || (role === 'owner' && path === '/workspace/owner/vehicles') || (role === 'supplier' && path === '/workspace/supplier/vehicles')
  const activeVehicles = vehicles.filter(vehicle => vehicle.review_status === 'approved' && (vehicle.payment_status === 'verified' || vehicle.payment_status === 'waived') && (role !== 'owner' || (!!vehicle.registration_expires_at && new Date(vehicle.registration_expires_at).getTime() > Date.now()))).length
  const displayedVehicles = role === 'supplier' ? vehicles.filter(vehicle => {
    const search = vehicleSearch.trim().toLocaleLowerCase('ar-EG')
    const searchable = [vehicle.make, vehicle.model, String(vehicle.model_year), vehicle.vehicle_type, vehicle.governorate].join(' ').toLocaleLowerCase('ar-EG')
    const statusMatches = vehicleStatusFilter === 'all'
      || (vehicleStatusFilter === 'active' && vehicle.review_status === 'approved' && ['verified', 'waived'].includes(vehicle.payment_status))
      || (vehicleStatusFilter === 'review' && vehicle.review_status === 'pending_review')
      || (vehicleStatusFilter === 'payment' && (vehicle.review_status === 'pending_payment' || vehicle.payment_status === 'pending'))
      || (vehicleStatusFilter === 'rejected' && vehicle.review_status === 'rejected')
      || (vehicleStatusFilter === 'paused' && vehicle.review_status === 'paused')
      || (vehicleStatusFilter === 'action' && (vehicle.review_status === 'rejected' || vehicle.review_status === 'pending_payment' || vehicle.payment_status === 'pending'))
    return (!search || searchable.includes(search)) && statusMatches
      && (vehicleTypeFilter === 'all' || vehicle.vehicle_type === vehicleTypeFilter)
      && (vehicleGovernorateFilter === 'all' || vehicle.governorate === vehicleGovernorateFilter)
  }) : vehicles
  const supplierVehicleBuckets = role === 'supplier' ? [
    { key: 'action', title: 'تحتاج إجراء منك', description: 'استكمل الدفع أو صحّح بيانات السيارات المرفوضة', count: vehicles.filter(vehicle => vehicle.review_status === 'rejected' || vehicle.review_status === 'pending_payment' || vehicle.payment_status === 'pending').length, tone: 'border-orange-200 bg-orange-50 text-orange-900', icon: '⚡' },
    { key: 'review', title: 'قيد مراجعة الإدارة', description: 'تم إرسال البيانات وتنتظر قرار فريق المراجعة', count: vehicles.filter(vehicle => vehicle.review_status === 'pending_review').length, tone: 'border-sky-200 bg-sky-50 text-sky-900', icon: '◷' },
    { key: 'active', title: 'معتمدة ونشطة', description: 'جاهزة للظهور واستقبال فرص الشركات', count: vehicles.filter(vehicle => vehicle.review_status === 'approved' && ['verified', 'waived'].includes(vehicle.payment_status)).length, tone: 'border-emerald-200 bg-emerald-50 text-emerald-900', icon: '✓' },
    { key: 'paused', title: 'متوقفة', description: 'سيارات غير نشطة حاليًا', count: vehicles.filter(vehicle => vehicle.review_status === 'paused').length, tone: 'border-slate-200 bg-slate-50 text-slate-800', icon: 'Ⅱ' }
  ] : []
  // Count only the owner's approved, paid registrations that will actually expire
  // within the next 30 days. Missing dates and already-expired registrations must
  // not be reported as "approaching expiry".
  const registrationExpiryWindowEnd = Date.now() + 30 * 24 * 60 * 60 * 1000
  const expiringVehicles = role === 'owner' ? vehicles.filter(vehicle => {
    if (vehicle.review_status !== 'approved' || !['verified', 'waived'].includes(vehicle.payment_status) || !vehicle.registration_expires_at) return false
    const expiryTime = new Date(vehicle.registration_expires_at).getTime()
    return Number.isFinite(expiryTime) && expiryTime > Date.now() && expiryTime <= registrationExpiryWindowEnd
  }) : []
  const matchingOwnerRequests = role === 'owner' ? requests.filter(request => vehicles.some(vehicle => vehicle.review_status === 'approved' && ['verified','waived'].includes(vehicle.payment_status) && (!vehicle.license_expiry_date || vehicle.license_expiry_date >= new Date().toLocaleDateString('en-CA')) && (!!vehicle.registration_expires_at && new Date(vehicle.registration_expires_at).getTime() > Date.now()) && (!request.with_driver || vehicle.with_driver) && vehicle.governorate === request.governorate && matchesRentalRequestVehicleType(vehicle.vehicle_type, request.vehicle_type))).length : 0
  const matchingSupplierRequests = role === 'supplier' ? requests.filter(request => vehicles.some(vehicle => vehicle.review_status === 'approved' && ['verified','waived'].includes(vehicle.payment_status) && (!vehicle.license_expiry_date || vehicle.license_expiry_date >= new Date().toLocaleDateString('en-CA')) && (!request.with_driver || vehicle.with_driver) && vehicle.governorate === request.governorate && matchesRentalRequestVehicleType(vehicle.vehicle_type, request.vehicle_type))).length : 0
  const pendingVehicles = vehicles.filter(vehicle => vehicle.review_status === 'pending_review' || vehicle.payment_status === 'pending').length
  const receivedOffers = requests.reduce((total, request) => total + (request.rental_offers?.length || 0), 0)
  const dashboard = isWorkspaceHome ? <section className="mc-dashboard mt-6 space-y-5">
    <div
      className={"mc-dashboard-hero relative isolate overflow-hidden rounded-[1.75rem] border border-white/15 bg-gradient-to-l from-[#071b35] via-[#103d70] to-[#087da5] p-6 text-white shadow-[0_24px_65px_-24px_rgba(3,24,55,.65)] sm:p-8 " + (role === "company" ? "mc-company-dark-card" : "") + (role === "owner" ? " mc-owner-dashboard-hero min-h-[290px] sm:min-h-[310px] bg-cover bg-center" : "")}
      style={role === 'owner' ? { backgroundImage: "linear-gradient(90deg, rgba(5,22,45,.97) 0%, rgba(8,42,78,.91) 48%, rgba(7,54,91,.48) 100%), url('/images/mycar-vehicle-registration-promo.jpg')" } : undefined}
    >
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-blue-950/20 via-transparent to-cyan-400/10" />
      <div className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full border-[30px] border-orange-400/60 shadow-[0_0_55px_rgba(251,146,60,.22)]" />
      <div className="pointer-events-none absolute -bottom-24 right-1/3 h-56 w-56 rounded-full bg-cyan-300/15 blur-3xl" />
      <div className={"relative flex min-h-[230px] flex-col gap-7 " + (role === "owner" ? "items-center text-center" : "justify-between md:flex-row md:items-end")}>
        <div className={role === "owner" ? "w-full max-w-2xl text-center" : "max-w-2xl"}>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-extrabold text-cyan-100 shadow-sm backdrop-blur-sm"><Building2 size={14}/> {role === 'owner' ? 'حسابك على My Car عربيتي' : 'لوحة إدارة حسابك'}</span>
          <h2 className="mt-5 text-2xl font-black leading-tight tracking-tight sm:text-3xl">مرحبًا، {user.name.split(' ')[0]} 👋</h2>
          <p className="mt-3 max-w-xl text-sm font-medium leading-7 text-blue-50 sm:text-base">
            {role === 'owner'
              ? vehicles.length === 0
                ? 'سيارتك الأولى قد تكون بداية فرصة مميزة مع الشركات. سجّلها الآن واعرض بياناتها أمام الشركات الباحثة عن سيارات للتعاقد.'
                : 'خلّي سيارتك دايمًا جاهزة للفرص. تابع بياناتها وحالة اعتمادها، واكتشف طلبات الشركات المناسبة.'
              : role === 'company'
                ? 'تابع احتياجات شركتك، أنشئ طلبات التأجير، وقارن عروض الملاك وموردي الأساطيل من مكان واحد.'
                : 'أدر سيارات أسطولك، تابع حالة المراجعة والتفعيل، واستجب لطلبات الشركات المناسبة.'}
          </p>
        </div>
        <a href={role === 'company' ? '/workspace/company/requests/new' : role === 'supplier' ? '/workspace/supplier/vehicles/new' : '/workspace/owner/vehicles/new'} className={"inline-flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-2xl px-6 font-black shadow-[0_12px_28px_-10px_rgba(0,0,0,.5)] transition duration-200 hover:-translate-y-0.5 " + (role === 'owner' ? "mc-owner-dashboard-cta self-center min-w-[220px] border border-orange-200/80 bg-gradient-to-r from-[#ffb52e] to-[#ff8a18] text-[#142b48] hover:from-[#ffc34e] hover:to-[#ff9a2f]" : "bg-white text-[#123b68] hover:bg-cyan-50")}><Plus size={19}/>{role === 'company' ? 'إنشاء طلب تأجير' : role === 'owner' && vehicles.length === 0 ? 'أضف سيارتك الأولى' : role === 'owner' ? 'إضافة سيارة جديدة' : 'إضافة سيارة جديدة'}</a>
      </div>
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {(role === 'company' ? [
        {label:'إجمالي طلباتك',value:requests.length,detail:'طلبات التأجير المسجلة',icon:ClipboardList,tone:'bg-blue-50 text-blue-700'},
        {label:'العروض المستلمة',value:receivedOffers,detail:'عروض من الملاك والموردين',icon:FileText,tone:'bg-emerald-50 text-emerald-700'},
        {label:'طلبات مفتوحة',value:requests.filter(item=>item.status==='open').length,detail:'تستقبل عروضًا حاليًا',icon:MessageCircle,tone:'bg-amber-50 text-amber-700'}
      ] : [
        {label:'إجمالي السيارات',value:vehicles.filter(vehicle=>vehicle.review_status!=='pending_payment').length,detail:'السيارات التي أُرسل تسجيلها؛ لا يشمل التسجيلات غير المكتملة',icon:CarFront,tone:'bg-blue-50 text-blue-700'},
        {label:'سيارات نشطة',value:activeVehicles,detail:'معتمدة ومفعّلة للشركات',icon:Building2,tone:'bg-emerald-50 text-emerald-700'},
        {label:'تحت المراجعة',value:pendingVehicles,detail:'تحتاج متابعة الإدارة',icon:ClipboardList,tone:'bg-amber-50 text-amber-700'},
        {label:'الإعلانات النشطة',value:activeAdsCount,detail:'إعلانات سياراتك الظاهرة للشركات',icon:Megaphone,tone:'bg-indigo-50 text-indigo-700',href:'/workspace/advertising-plans'},
        ...(role === 'owner' ? [{label:'عروض بانتظار الرد',value:ownerOfferStats.pending,detail:'عروض أرسلتها ولم تتلق ردًا بعد',icon:Clock3,tone:'bg-blue-50 text-blue-700'},{label:'تسجيلات قاربت على الانتهاء',value:expiringVehicles.length,detail:'سيارات تحتاج إلى تجديد التسجيل',icon:CalendarClock,tone:'bg-amber-50 text-amber-700'},{label:'فرص مطابقة لسياراتك',value:matchingOwnerRequests,detail:'طلبات شركات تستوفي شروط سياراتك',icon:Eye,tone:'bg-cyan-50 text-cyan-700'},{label:'عروض مقبولة',value:ownerOfferStats.accepted,detail:'عروض وافقت عليها الشركات',icon:CheckCircle2,tone:'bg-emerald-50 text-emerald-700'}] : role === 'supplier' ? [{label:'طلبات مطابقة لأسطولك',value:matchingSupplierRequests,detail:'طلبات مفتوحة تناسب سياراتك المعتمدة',icon:Eye,tone:'bg-cyan-50 text-cyan-700'},{label:'عروض بانتظار الرد',value:supplierOfferStats.pending,detail:'عروض الشركات والموظفين التي تنتظر الرد',icon:Clock3,tone:'bg-amber-50 text-amber-700'},{label:'عروض مقبولة',value:supplierOfferStats.accepted,detail:'عروض وافقت عليها الجهات الطالبة',icon:CheckCircle2,tone:'bg-emerald-50 text-emerald-700'}] : [])
      ]).map((item,index)=><article key={item.label} className={`group relative isolate overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_18px_rgba(15,40,75,0.06)] transition duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_12px_28px_rgba(15,40,75,0.11)] sm:rounded-3xl sm:p-5 ${index===3?'ring-1 ring-indigo-100':''}`}><div className="pointer-events-none absolute -right-8 -top-10 -z-10 h-28 w-28 rounded-full bg-slate-100/70 blur-2xl transition group-hover:bg-blue-100/80"/><div className="flex items-start justify-between gap-2"><div className="min-w-0"><span className="block text-xs font-extrabold tracking-wide text-slate-500 sm:text-sm">{item.label}</span><strong className="mt-3 block text-3xl font-black leading-none tracking-tight text-slate-950 sm:text-4xl">{item.value.toLocaleString('ar-EG')}</strong></div><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 ring-inset ring-black/5 ${item.tone}`}><item.icon size={20} strokeWidth={2.2}/></span></div><p className="mt-3 border-t border-slate-100 pt-3 text-[11px] font-medium leading-5 text-slate-500 sm:text-xs">{item.detail}</p>{'href' in item && <a href={item.href} aria-label="الانتقال إلى باقات الإعلانات" className="absolute inset-0 z-10 rounded-2xl sm:rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300" />}{'href' in item && <span className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-indigo-700"><Megaphone size={14}/> اضغط لعرض باقات الإعلانات <span aria-hidden="true">←</span></span>}</article>)}
    </div>
    <HomepageBanner role={role === 'owner' ? 'individual_owner' : role === 'supplier' ? 'fleet_supplier' : 'company'} />
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-extrabold text-slate-950">اختصارات سريعة</h3><p className="mt-1 text-sm text-slate-500">انتقل مباشرةً إلى أهم المهام في حسابك</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">مساحة عملك</span></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(role === 'company' ? [
          {href:'/workspace/company/managed-sourcing',title:'فوّض My Car للبحث عن السيارات',desc:'دع فريق المنصة يبحث ويتواصل ويجهز عروضًا مقارنة نيابةً عن شركتك',icon:Wrench},
          {href:'/workspace/company/requests/new',title:'طلب سيارات جديد',desc:'حدد احتياج شركتك واستقبل عروضًا مناسبة',icon:Plus},
          {href:'/workspace/company/requests',title:'متابعة طلباتي',desc:'راجع الطلبات والعروض الواردة',icon:ClipboardList},
          {href:'/workspace/catalog',title:'استكشاف السيارات',desc:'تصفح السيارات المعتمدة والمتاحة',icon:CarFront},
          {href:'/messages',title:'المحادثات',desc:'تواصل داخل المنصة مع الأطراف الأخرى',icon:MessageCircle}
        ] : [
          {href:role === 'supplier' ? '/workspace/supplier/requests' : '/workspace/owner/requests',title:'طلبات الشركات',desc:'استكشف احتياجات الشركات وقدّم عروضك المناسبة',icon:ClipboardList},
          {href:role === 'supplier' ? '/workspace/supplier/offers' : '/workspace/owner/offers',title:'متابعة العروض المقدمة',desc:'تابع رد الشركات وحالة كل عرض أرسلته',icon:Clock3},
          {href:'/messages',title:'المحادثات',desc:'تابع رسائلك وتواصل بأمان',icon:MessageCircle},
          ...(role === 'supplier' ? [{href:'/workspace/provider-employee-requests',title:'طلبات الموظفين',desc:'استعرض طلبات الموظفين المطابقة لسياراتك',icon:UserRound},{href:'/workspace/catalog',title:'كتالوج السيارات',desc:'تعرّف على السيارات المنشورة',icon:Building2},{href:'/workspace/supplier/insights',title:'تقارير وتحليلات الأسطول',desc:'راجع أداء السيارات والعروض والإعلانات وصدّر التقارير',icon:Eye},{href:'/services',title:'خدمات السيارات',desc:'استكشف خدمات دعم وصيانة الأساطيل',icon:Wrench}] : [])
        ]).map(item=><a key={item.href} href={item.href} className={"group flex min-h-[88px] items-center gap-3 rounded-xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md " + (item.href === "/workspace/provider-employee-requests" ? "mc-employee-requests-shortcut border-blue-200/80" : "border-slate-200 hover:border-blue-200 hover:bg-blue-50/60 hover:shadow-sm")}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 transition group-hover:bg-blue-700 group-hover:text-white"><item.icon size={20}/></span><span className="min-w-0"><strong className="block text-sm font-extrabold text-slate-900">{item.title}</strong><span className="mt-1 block text-xs leading-5 text-slate-500">{item.desc}</span></span><ArrowLeft size={16} className="mr-auto shrink-0 text-slate-400 transition group-hover:-translate-x-1 group-hover:text-blue-700"/></a>)}
      </div>
    </div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(260px,.8fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3"><div><h3 className="font-extrabold text-slate-950">{role==='company'?'السيارات المتاحة حديثًا':'أحدث طلبات الشركات'}</h3><p className="mt-1 text-xs text-slate-500">{role==='company'?'سيارات معتمدة وجاهزة للاستعراض':'فرص تشغيل منشورة على المنصة'}</p></div><a href={role==='company'?'/workspace/catalog':role==='supplier'?'/workspace/supplier/requests':'/workspace/owner/requests'} className="text-xs font-extrabold text-blue-700">عرض الكل ←</a></div>
        {role==='company' ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{vehicles.slice(0,4).map(v=><article key={v.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-white text-blue-700"><CarFront size={20}/></span><div className="min-w-0"><strong className="block truncate text-sm">{v.make} {v.model}</strong><span className="text-xs text-slate-500">{v.model_year} · {v.governorate}</span></div></div><p className="mt-2 text-xs font-bold text-blue-800">{Number(v.monthly_price_egp).toLocaleString('ar-EG')} جنيه / شهر</p></article>)}{vehicles.length===0&&<p className="col-span-2 py-6 text-center text-sm text-slate-500">لا توجد سيارات معتمدة للعرض حاليًا.</p>}</div> : <div className="mt-4 divide-y divide-slate-100">{requests.slice(0,4).map(r=><div key={r.id} className="py-3"><strong className="block text-sm text-slate-800">{r.title}</strong><span className="mt-1 block text-xs text-slate-500">{r.vehicle_type} · {r.quantity} سيارة · {r.governorate} · {r.duration_months} شهر</span></div>)}{requests.length===0&&<p className="py-6 text-center text-sm text-slate-500">لا توجد طلبات مفتوحة حاليًا.</p>}</div>}
      </section>
      <section className={role === 'owner' ? "group relative isolate overflow-hidden rounded-[1.8rem] border border-[#315987] bg-[#071a33] p-5 text-white shadow-[0_22px_55px_rgba(3,15,35,0.34)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_64px_rgba(3,15,35,0.42)] sm:p-7" : "rounded-2xl border border-cyan-200/70 bg-gradient-to-br from-[#0e3260] via-[#0b2b50] to-[#071a32] p-5 text-white shadow-sm " + (role === "company" ? "mc-company-dark-card" : "")}>
        {role === 'owner' ? <>
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_88%_8%,rgba(249,115,22,0.22),transparent_34%),linear-gradient(125deg,#123d70_0%,#092548_48%,#06152b_100%)]"/>
          <div className="pointer-events-none absolute -right-16 -top-24 -z-10 h-64 w-64 rounded-full border border-white/10"/>
          <div className="pointer-events-none absolute -right-7 -top-16 -z-10 h-48 w-48 rounded-full border border-white/[0.07]"/>
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-amber-300 via-orange-500 to-orange-600"/>
          <div className="relative grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-orange-300/30 bg-orange-400/10 px-3 py-1.5 text-[11px] font-extrabold text-orange-200 shadow-[0_4px_18px_rgba(249,115,22,0.08)]">
                <Sparkles size={13} strokeWidth={2.5}/> باقات إعلانية مميزة
              </div>
              <h3 className="mt-4 text-[22px] font-black leading-[1.35] tracking-tight text-white sm:text-[27px]">خلي سيارتك تكون في المقدمة</h3>
              <p className="mt-2 max-w-lg text-sm font-medium leading-7 text-slate-200">اكتشف باقات الإعلان المميزة لزيادة ظهور سياراتك أمام الشركات.</p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <a href="/workspace/advertising-plans" style={{backgroundColor:'#F97316',color:'#FFFFFF',borderColor:'#FB923C'}} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-black shadow-[0_9px_24px_rgba(249,115,22,0.34)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_13px_30px_rgba(249,115,22,0.44)] focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-300/50">
                  استكشف باقات الإعلانات <ArrowLeft size={17} strokeWidth={2.5}/>
                </a>
                <span className="text-xs font-semibold text-blue-200">ظهور أقوى لسياراتك أمام الشركات</span>
              </div>
            </div>
            <div className="relative mx-auto flex h-36 w-36 shrink-0 items-center justify-center sm:mx-0 sm:h-44 sm:w-44">
              <div className="absolute inset-1 rounded-full border border-orange-300/25"/>
              <div className="absolute inset-4 rounded-full border border-white/10"/>
              <div className="absolute inset-7 rounded-[2rem] bg-gradient-to-br from-orange-400/25 via-orange-500/10 to-transparent shadow-[0_0_48px_rgba(249,115,22,0.15)]"/>
              <div className="relative grid h-[76px] w-[76px] place-items-center rounded-[1.65rem] border border-orange-200/35 bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-[0_14px_35px_rgba(249,115,22,0.35)] sm:h-[88px] sm:w-[88px]">
                <Megaphone size={39} strokeWidth={1.8}/>
              </div>
              <span className="absolute -bottom-1 right-0 rounded-full border border-white/15 bg-[#102f54] px-3 py-1.5 text-[10px] font-extrabold text-orange-200 shadow-lg">تميّز • ظهور • فرص</span>
            </div>
          </div>
        </> : <>
          <Wrench size={27} className="text-cyan-200"/>
          <h3 className="mt-3 font-extrabold">{role==='company'?'خدمة البحث عن السيارات نيابةً عن شركتك':'زد فرص ظهور سياراتك'}</h3>
          <p className="mt-2 text-sm leading-6 text-blue-100">{role==='company'?'فوّض فريق My Car لتحديد السيارات المناسبة لاحتياج شركتك، والبحث لدى الملاك وموردي الأساطيل، وتجهيز عروض مقارنة لتختار منها.':'اكتشف باقات الإعلان المميزة لزيادة ظهور سياراتك أمام الشركات.'}</p>
          <a href={role==='company'?'/workspace/company/managed-sourcing':'/workspace/advertising-plans'} className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-white px-4 text-sm font-extrabold text-blue-900">{role==='company'?'ابدأ طلب البحث والتفويض':'استكشف الباقات'}</a>
        </>}
      </section>
    </div>
  </section> : null
  const isWelcomeNotice = notice.startsWith('أهلًا بك في My Car')
  const nextStepHref = role === 'company' ? '/workspace/company/requests/new' : role === 'supplier' ? '/workspace/supplier/vehicles/new' : '/workspace/owner/vehicles/new'
  const nextStepLabel = role === 'company' ? 'إنشاء أول طلب تأجير' : role === 'supplier' ? 'إضافة أول سيارة للأسطول' : 'إضافة أول سيارة'
  const feedback = <>{planLimitNotice && <PlanUpgradeNotice title="وصلت إلى الحد المسموح في باقتك" message={planLimitNotice}/>}{error && <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm leading-7 text-red-800"><strong className="block">نحتاج إلى مساعدتك لإكمال الخطوة</strong>{error}<div className="mt-3 flex flex-wrap gap-3"><button type="button" onClick={() => void loadWorkspace()} className="rounded-lg border border-red-200 bg-white px-4 py-2 font-bold">إعادة المحاولة</button><a href="/?login=1" className="rounded-lg border border-red-200 bg-white px-4 py-2 font-bold">تسجيل الدخول مجددًا</a></div></div>}{notice && <div role="status" className={`mt-4 rounded-2xl border p-5 text-sm leading-7 ${isWelcomeNotice ? 'border-blue-200 bg-gradient-to-l from-blue-50 via-white to-sky-50 text-blue-950 shadow-sm' : 'border-emerald-100 bg-emerald-50 p-4 text-emerald-800'}`}>{isWelcomeNotice ? <><strong className="mb-1 block text-lg">أهلًا بك في My Car 👋</strong><p>{notice}</p><p className="mt-2 font-bold">حسابك جاهز. يمكنك البدء من الخطوة التالية:</p><div className="mt-4 flex flex-wrap gap-3"><a href={nextStepHref} className="inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 py-2 font-extrabold text-white">{nextStepLabel}</a><a href={role === 'company' ? '/workspace/catalog' : role === 'supplier' ? '/workspace/supplier/requests' : '/workspace/owner/requests'} className="inline-flex min-h-11 items-center rounded-xl border border-blue-200 bg-white px-4 py-2 font-bold text-blue-800">{role === 'company' ? 'استكشاف السيارات' : 'عرض طلبات الشركات'}</a></div></> : notice}</div>}</>
  const vehicleForm = paymentStageVehicle && paymentVehicle === paymentStageVehicle.id ? <section className="mt-6 overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-xl shadow-blue-950/5"><div className="bg-gradient-to-l from-[#0b2545] via-[#123b68] to-[#1676ad] p-6 text-white sm:p-8"><p className="text-xs font-bold text-cyan-100">تسجيل سيارة جديدة · المرحلة 3 من 4</p><h2 className="mt-2 text-2xl font-black">مراجعة السيارة وتأكيد الدفع</h2><p className="mt-3 text-sm leading-7 text-blue-100">راجع كل تفاصيل سيارتك أولًا، ثم أدخل بيانات التحويل لإرسال الطلب كاملًا إلى الإدارة.</p><div className="mt-6 grid grid-cols-4 gap-2 text-center">{['بيانات السيارة','مراجعة البيانات','تأكيد الدفع','مراجعة الإدارة'].map((step,index)=><div key={step} className="min-w-0"><div className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-xs font-black ${index<2?'bg-emerald-300 text-slate-950':index===2?'bg-white text-blue-900 ring-2 ring-cyan-200':'border border-white/40 bg-white/10 text-white'}`}>{index<2?'✓':index+1}</div><span className={`mt-2 block text-[10px] font-bold leading-4 sm:text-xs ${index===2?'text-white':'text-blue-100'}`}>{step}</span></div>)}</div></div><div className="p-6 sm:p-8"><div className="mb-5 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm"><div className="flex items-center justify-between gap-3 border-b border-blue-100 bg-blue-50/80 px-4 py-3"><div><p className="text-xs font-extrabold text-blue-700">المرحلة 2 · راجع بيانات سيارتك</p><h3 className="mt-1 text-base font-black text-slate-950">ملخص السيارة قبل إرسال الطلب</h3></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-blue-700 shadow-sm"><CarFront size={21}/></span></div><div className="p-4"><p className="text-lg font-black text-slate-950">{paymentStageVehicle.make} {paymentStageVehicle.model} · {paymentStageVehicle.model_year}</p><div className="mt-3 grid grid-cols-2 gap-3 text-sm">{[['نوع السيارة',paymentStageVehicle.vehicle_type],['المحافظة',paymentStageVehicle.governorate],['عدد المقاعد',paymentStageVehicle.seats ? `${paymentStageVehicle.seats} مقعد` : '—'],['ناقل الحركة',paymentStageVehicle.transmission==='manual'?'مانيوال':paymentStageVehicle.transmission==='automatic'?'أوتوماتيك':'—'],['انتهاء الرخصة',paymentStageVehicle.license_expiry_date || '—'],['السائق',paymentStageVehicle.with_driver?'متاحة بسائق':'بدون سائق'],['نظام GPS',paymentStageVehicle.has_gps?'متوفر':'غير متوفر'],['السعر الشهري',`${Number(paymentStageVehicle.monthly_price_egp||0).toLocaleString('ar-EG')} جنيه`]].map(([label,value])=><div key={label} className="rounded-xl bg-slate-50 p-3"><span className="block text-xs font-semibold text-slate-500">{label}</span><strong className="mt-1 block font-extrabold text-slate-900">{value}</strong></div>)}</div>{paymentStageVehicle.address&&<p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><span className="font-bold text-slate-500">العنوان: </span><span className="font-semibold text-slate-800">{paymentStageVehicle.address}</span></p>}<p className="mt-3 text-xs leading-6 text-slate-500">تأكد من صحة البيانات؛ ستراجع الإدارة بيانات السيارة وإثبات التحويل قبل اعتمادها وإتاحتها للشركات.</p></div></div><form data-draft-key={`workspace:${user?.id}:${organization?.id}:${path}:payment:${paymentStageVehicle.id}`} onInput={persistWorkspaceDraft} onChange={persistWorkspaceDraft} onSubmit={(event)=>void submitTransfer(event,paymentStageVehicle)} className="space-y-4"><p className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-xs font-semibold leading-6 text-sky-900">يتم حفظ البيانات المدخلة تلقائيًا على هذا الجهاز. إذا اخترت التحويل اليدوي وأرفقت إثباتًا، ستحتاج إلى إعادة اختيار الملف بعد إعادة تحميل الصفحة.</p><div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-7"><h4 className="font-extrabold text-slate-900">'ادفع رسوم تسجيل السيارة الآن'</h4><p className="mt-1 text-slate-700">رسوم التسجيل: `${(role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly).toLocaleString('ar-EG')} جنيه شهريًا لكل سيارة.`</p>{checkoutMethod==='manual'?<><div className="mt-3 grid gap-2 sm:grid-cols-2"><div className="rounded-xl border border-white bg-white p-3"><p className="text-xs font-bold text-slate-500">Vodafone Cash</p><p dir="ltr" className="mt-1 text-lg font-black tracking-wide text-slate-900">{paymentDetails.vodafone_cash_number || 'جارٍ تحميل بيانات الدفع...'}</p></div><div className="rounded-xl border border-white bg-white p-3"><p className="text-xs font-bold text-slate-500">InstaPay</p><p dir="ltr" className="mt-1 text-lg font-black tracking-wide text-slate-900">{paymentDetails.instapay_number || 'جارٍ تحميل بيانات الدفع...'}</p></div></div><p className="mt-2 text-xs text-slate-600">حوّل المبلغ أولًا إلى إحدى الوسيلتين، ثم سجّل بيانات العملية لإرسالها إلى الإدارة للمراجعة. المنصة لا تنفّذ التحويل تلقائيًا.</p></>:<p className="mt-3 text-xs leading-6 text-slate-600">ستنتقل إلى صفحة الدفع الآمنة، وبعد تأكيد العملية يُرسل طلب تسجيل السيارة إلى مراجعة الإدارة.</p>}</div><label className="block text-sm font-bold">مدة التسجيل بالشهور *<select name="period_months" defaultValue="1" onChange={() => setDiscountPreview(null)} className={fieldClass}><option value="1">شهر واحد — {(role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly).toLocaleString('ar-EG')} جنيه</option><option value="3">3 شهور — {((role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly) * 3).toLocaleString('ar-EG')} جنيه</option><option value="6">6 شهور — {((role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly) * 6).toLocaleString('ar-EG')} جنيه</option><option value="12">12 شهرًا — {((role === 'supplier' ? registrationFees.supplierMonthly : registrationFees.ownerMonthly) * 12).toLocaleString('ar-EG')} جنيه</option></select></label>
<label className="block text-sm font-bold">كود الخصم (اختياري)<div className="mt-2 flex gap-2"><input name="coupon_code" maxLength={60} autoCapitalize="characters" onChange={() => { setDiscountPreview(null); setDiscountFeedback(null) }} className={`mt-0 min-h-12 min-w-0 flex-1 rounded-xl border bg-white px-4 text-sm uppercase outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 ${discountFeedback?.type==='error'?'mc-field-error':'border-slate-200'}`} aria-invalid={discountFeedback?.type==='error'} placeholder="أدخل البروموكود"/><button type="button" disabled={discountLoading} onClick={(event) => { const form = event.currentTarget.form; if (form && paymentStageVehicle) void previewVehicleDiscount(paymentStageVehicle, form) }} className="min-h-12 shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-extrabold text-blue-800 disabled:opacity-50">{discountLoading ? 'جارٍ التحقق...' : 'تطبيق'}</button></div></label>{discountFeedback && <p role="status" className={`-mt-2 text-sm font-bold leading-6 ${discountFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'}`}>{discountFeedback.text}</p>}
{discountPreview && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm"><p className="font-extrabold text-emerald-900">تم تطبيق كود {discountPreview.code} بنجاح</p><div className="mt-2 flex justify-between text-slate-600"><span>قبل الخصم</span><span>{discountPreview.original.toLocaleString('ar-EG')} جنيه</span></div><div className="mt-1 flex justify-between font-bold text-emerald-800"><span>قيمة الخصم</span><span>−{discountPreview.discount.toLocaleString('ar-EG')} جنيه</span></div><div className="mt-2 flex justify-between border-t border-emerald-200 pt-2 font-black text-slate-900"><span>المبلغ المطلوب تحويله</span><span>{discountPreview.final.toLocaleString('ar-EG')} جنيه</span></div></div>}<PaymentMethodChoice purpose="vehicle_registration" value={checkoutMethod} onChange={setCheckoutMethod} manualMethod={manualPaymentMethod} onManualMethodChange={setManualPaymentMethod} availableManualMethods={[(paymentDetails.instapay_number?'instapay':null),(paymentDetails.vodafone_cash_number?'vodafone_cash':null)].filter(Boolean) as ('instapay'|'vodafone_cash')[]}/>{checkoutMethod==='manual'&&<>{manualPaymentMethod==='vodafone_cash'&&<><label className="block text-sm font-bold">رقم موبايل التحويل *<input name="sender_mobile" type="tel" inputMode="numeric" dir="ltr" required pattern="01[0125][0-9]{8}" minLength={11} maxLength={11} className={fieldClass+' text-left'} placeholder="01XXXXXXXXX"/></label><label className="block text-sm font-bold">اسم صاحب التحويل *<input name="sender_name" required maxLength={120} className={fieldClass} placeholder="اكتب الاسم المسجل به المحفظة"/></label></>}<label className="block text-sm font-bold">رقم العملية *<input name="transfer_reference" required minLength={3} maxLength={100} className={fieldClass} placeholder="أدخل رقم العملية كما يظهر في تطبيق التحويل"/></label><label className="block text-sm font-bold">تاريخ التحويل *<input name="transfer_date" type="date" required max={new Date().toISOString().slice(0,10)} className={fieldClass}/></label><label className="block text-sm font-bold">إثبات التحويل (اختياري)<input name="payment_proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className={fieldClass}/><span className="mt-1 block text-xs font-normal text-slate-500">صورة أو PDF، بحد أقصى 5 ميجابايت. يُتاح الملف لصاحب الطلب ومسؤولي المنصة فقط.</span></label><label className="block text-sm font-bold">الملاحظات<textarea name="transfer_notes" rows={2} maxLength={1000} className={fieldClass} placeholder="ملاحظات إضافية (اختياري)"/></label></> }<div className="flex flex-col-reverse gap-3 sm:flex-row"><button type="button" onClick={()=>{setPaymentStageVehicle(null);setPaymentVehicle(null);window.location.href=role==='supplier'?'/workspace/supplier/vehicles':'/workspace/owner/vehicles'}} className="min-h-12 rounded-xl border border-slate-200 px-5 font-bold text-slate-700">استكمال الدفع لاحقًا</button><button disabled={saving} className={primaryClass+" flex-1"}>{saving ? 'جارٍ تجهيز الدفع...' : checkoutMethod==='online' ? 'الانتقال إلى الدفع الإلكتروني' : 'تأكيد بيانات التحويل وإرسال الطلب'}</button></div></form></div></section> : <section className="mt-6 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_20px_60px_rgba(7,30,58,.14)]">
    <header className="relative isolate min-h-[250px] overflow-hidden bg-cover bg-center px-5 py-7 text-white sm:min-h-[280px] sm:px-8 sm:py-9" style={{backgroundImage:"linear-gradient(90deg,rgba(3,18,38,.94) 0%,rgba(5,35,67,.82) 52%,rgba(4,44,72,.60) 100%),url('https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1800&q=85')",backgroundPosition:"center 58%",backgroundSize:"cover"}}>
      <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full border-[30px] border-white/5"/>
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-1/3 h-64 w-64 rounded-full bg-cyan-300/10 blur-3xl"/>
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-300/40 bg-orange-400/10 px-3 py-1.5 text-xs font-extrabold text-orange-200"><Sparkles size={15}/> تسجيل ذكي من My Car</span>
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/25 bg-emerald-300/10 px-3 py-1.5 text-[11px] font-bold text-emerald-100"><ShieldCheck size={14}/> حفظ تلقائي وآمن</span>
        </div>
        <div className="mt-6 flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-orange-300 shadow-lg sm:h-16 sm:w-16"><CarFront size={32}/></span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-cyan-100">{role === 'supplier' ? 'إضافة سيارة جديدة إلى أسطولك' : 'إضافة سيارة جديدة إلى حسابك'}</p>
            <h2 className="mt-1 text-2xl font-black leading-tight sm:text-3xl">{vehicleFormStep === 1 ? 'البيانات الأساسية' : vehicleFormStep === 2 ? 'المواصفات والمزايا' : 'التجهيزات ورفع الصور'}</h2>
            <p className="mt-2 text-sm leading-6 text-blue-100">أكمل بيانات سيارتك خطوة بخطوة لتجهيزها للمراجعة والعرض أمام الشركات.</p>
          </div>
        </div>
        <div className="mt-7 grid grid-cols-3 gap-2 sm:gap-4">
          {['البيانات الأساسية','المواصفات والمزايا','التجهيزات ورفع الصور'].map((step,index)=><div key={step} className={`relative min-w-0 rounded-2xl border px-2 py-3 text-center transition-all sm:px-4 sm:py-4 ${index+1===vehicleFormStep?'border-orange-300 bg-orange-400/15 shadow-lg shadow-orange-950/15':index+1<vehicleFormStep?'border-emerald-300/40 bg-emerald-300/10':'border-white/15 bg-white/5'}`}>
            <span className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-black shadow-md sm:h-10 sm:w-10 ${index+1===vehicleFormStep?'bg-gradient-to-br from-orange-400 to-amber-500 text-white':index+1<vehicleFormStep?'bg-emerald-300 text-emerald-950':'border border-white/30 bg-white/10 text-white'}`}>{index+1<vehicleFormStep?'✓':index+1}</span>
            <span className="mt-2 block text-[10px] font-extrabold leading-4 text-white sm:text-xs">{step}</span>
          </div>)}
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-l from-orange-500 via-orange-400 to-cyan-300 transition-all duration-500" style={{width:`${(vehicleFormStep/3)*100}%`}}/></div>
        <div className="mt-2 flex items-center justify-between gap-3 text-[11px] font-semibold text-blue-100"><span>الخطوة {vehicleFormStep} من 3</span><span>{vehicleFormStep===1?'ابدأ ببيانات السيارة':vehicleFormStep===2?'أكمل المواصفات ومكان السيارة':'أضف التجهيزات والصور'}</span></div>
      </div>
    </header>
    <div className="bg-gradient-to-b from-slate-50 to-white p-4 sm:p-8">
      <form data-draft-key={`workspace:${user?.id}:${organization?.id}:${path}:vehicle`} onInput={persistWorkspaceDraft} onChange={persistWorkspaceDraft} noValidate onSubmit={handleVehicleFormSubmit} className="mx-auto grid w-full max-w-none gap-6"><div data-vehicle-step="1" hidden={vehicleFormStep !== 1} style={{ display: vehicleFormStep === 1 ? "grid" : "none" }} className="scroll-mt-6 grid gap-6 rounded-2xl border border-orange-200/70 bg-slate-50 p-5 shadow-[0_12px_32px_rgba(0,0,0,.16)] sm:grid-cols-2 sm:p-8"><div className="sm:col-span-2 overflow-hidden rounded-2xl border border-cyan-100 bg-gradient-to-l from-cyan-50 via-white to-blue-50 p-4 shadow-sm"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-700 to-cyan-500 text-white shadow-md shadow-blue-900/15"><Sparkles size={19}/></span><div className="min-w-0"><p className="text-sm font-black text-blue-950">خلّي My Car يساعدك في تسجيل سيارتك</p><p className="mt-1 text-xs font-medium leading-6 text-slate-600">اختر الماركة والموديل، وسنقترح تلقائيًا نوع السيارة وعدد المقاعد المناسبين. تقدر تراجع أي اقتراح وتعدّله بنفسك.</p><div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full border border-cyan-100 bg-white px-2.5 py-1 text-[10px] font-bold text-cyan-800">اقتراحات تلقائية</span><span className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-[10px] font-bold text-blue-800">3 خطوات واضحة</span><span className="rounded-full border border-emerald-100 bg-white px-2.5 py-1 text-[10px] font-bold text-emerald-800">حفظ تلقائي</span></div></div></div><p className="mt-3 border-t border-cyan-100 pt-3 text-[11px] font-semibold leading-5 text-slate-500">يتم حفظ البيانات التي تدخلها تلقائيًا على هذا الجهاز. لأسباب تتعلق بأمان الملفات، ستحتاج إلى إعادة اختيار صور السيارة إذا أغلقت الصفحة أو أعدت تحميلها.</p></div><div className="sm:col-span-2">{showVehicleValidation && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm leading-7 text-rose-800"><span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-rose-100"><XCircle size={18}/></span><div><strong className="block font-extrabold">باقي بعض البيانات المطلوبة</strong><p>راجع الخانات المحددة باللون الأحمر، واستكملها قبل الضغط على «التالي».</p></div></div>}</div>
    <div className="sm:col-span-2 mt-1 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700"><CarFront size={18}/></span><div><h3 className="text-sm font-black text-slate-900">بيانات المركبة</h3><p className="mt-0.5 text-xs font-medium text-slate-500">الماركة والموديل وسنة الصنع والترخيص</p></div><span className="h-px flex-1 bg-slate-100"/></div>
    <label className="block rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-sm font-bold transition focus-within:border-blue-300 focus-within:bg-white">ماركة السيارة *<select name="make" required value={selectedMake} onChange={event => { setSelectedMake(event.target.value); setSelectedModel(''); setSelectedModelYear(String(new Date().getFullYear())); setInferredType(''); setInferredSeats(5); setProfileConfidence('low') }} className={vehicleFieldClass('make')}><option value="">اختر الماركة</option>{Object.keys(vehicleCatalog).map(make => <option key={make} value={make}>{make}</option>)}</select></label>
    {selectedMake === 'أخرى / ماركة غير موجودة' && <label className="vehicle-form-field text-sm font-bold">اكتب اسم الماركة *<input name="custom_make" required maxLength={80} className={vehicleFieldClass('custom_make')} placeholder="اكتب اسم الماركة"/></label>}
    <label className="vehicle-form-field text-sm font-bold">موديل السيارة *<select name="model" required value={selectedModel} onChange={event => { const model = event.target.value; setSelectedModel(model); const years = getVehicleModelYearRange(selectedMake, model); setSelectedModelYear(String(years.end)); if (selectedMake && model && model !== 'أخرى / موديل غير موجود' && selectedMake !== 'أخرى / ماركة غير موجودة') { const profile = inferVehicleProfile(selectedMake, model); setInferredType(profile.type); setInferredSeats(profile.seats); setProfileConfidence(profile.confidence) } else { setInferredType(''); setInferredSeats(5); setProfileConfidence('low') } }} disabled={!selectedMake || selectedMake === 'أخرى / ماركة غير موجودة'} className={fieldClass}><option value="">اختر الموديل</option>{(vehicleCatalog[selectedMake] || []).map(model => <option key={model} value={model}>{model}</option>)}{selectedMake && <option value="أخرى / موديل غير موجود">موديل غير موجود بالقائمة</option>}</select></label>
    {(selectedMake === 'أخرى / ماركة غير موجودة' || selectedModel === 'أخرى / موديل غير موجود') && <label className="vehicle-form-field text-sm font-bold">اكتب اسم الموديل *<input name="custom_model" required maxLength={100} className={vehicleFieldClass('custom_model')} placeholder="اكتب اسم الموديل"/></label>}
    <label className="vehicle-form-field text-sm font-bold">سنة الصنع *<select name="model_year" required value={selectedModelYear} onChange={event => setSelectedModelYear(event.target.value)} disabled={!selectedMake || !selectedModel} className={vehicleFieldClass('model_year')}><option value="">اختر سنة الصنع</option>{Array.from({length: getVehicleModelYearRange(selectedMake, selectedModel).end - getVehicleModelYearRange(selectedMake, selectedModel).start + 1}, (_, index) => getVehicleModelYearRange(selectedMake, selectedModel).end - index).map(year => <option key={year} value={year}>{year}</option>)}</select><span className="mt-1 block text-xs font-medium text-slate-500">{!selectedMake || !selectedModel ? "اختر الماركة والموديل أولًا لعرض سنوات الصنع." : getVehicleModelYearRange(selectedMake, selectedModel).exact ? "تم تضييق القائمة حسب سنوات إنتاج هذا الموديل." : "لا تتوفر لدينا بيانات إنتاج مؤكدة لهذا الموديل؛ تظهر سنوات عامة لتختار سنة سيارتك الصحيحة."}</span></label>
    <label className="vehicle-form-field min-w-0 self-start rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm font-bold transition focus-within:border-blue-300 focus-within:bg-white sm:max-w-[340px]">تاريخ انتهاء الرخصة *<span className="mt-2 block max-w-[260px]"><input name="license_expiry_date" type="date" required className={`${vehicleFieldClass('license_expiry_date')} !mt-0 !h-11 !min-h-0 !w-full !rounded-lg !px-3 text-sm`}/></span><span className="mt-2 block text-xs font-medium leading-5 text-slate-500">حدد تاريخ انتهاء الرخصة المسجل في مستند السيارة.</span></label>
    </div><div data-vehicle-step="2" hidden={vehicleFormStep !== 2} style={{ display: vehicleFormStep === 2 ? "grid" : "none" }} className="scroll-mt-6 grid gap-6 rounded-2xl border border-orange-200/70 bg-slate-50 p-5 shadow-[0_12px_32px_rgba(0,0,0,.16)] sm:grid-cols-2 sm:p-8"><div className="sm:col-span-2 flex items-center gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-l from-indigo-50 to-white p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-900/15"><WandSparkles size={19}/></span><div><p className="text-sm font-black text-indigo-950">مواصفات منظمة واقتراحات ذكية</p><p className="mt-1 text-xs leading-5 text-slate-600">بعض البيانات قد تكون مقترحة تلقائيًا بناءً على الموديل. راجعها قبل المتابعة.</p></div></div><div className="sm:col-span-2 mt-3 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700"><ClipboardList size={18}/></span><div><h3 className="text-sm font-black text-slate-900">مواصفات التشغيل</h3><p className="mt-0.5 text-xs font-medium text-slate-500">حدد فئة السيارة وتجهيزاتها</p></div><span className="h-px flex-1 bg-slate-100"/></div>
    <label className="vehicle-form-field text-sm font-bold">نوع السيارة *<select name="vehicle_type" required value={inferredType} onChange={event => setInferredType(event.target.value)} className={vehicleFieldClass('vehicle_type')}><option value="">اختر النوع</option>{vehicleTypes.map(v=><option key={v}>{v}</option>)}</select>{inferredType && <span className="mt-1 block text-xs font-medium text-emerald-700">تم اقتراح النوع تلقائيًا من الماركة والموديل — يمكنك تعديله عند الحاجة.</span>}</label>
    <label className="vehicle-form-field text-sm font-bold">ناقل الحركة *<select name="transmission" required className={vehicleFieldClass('transmission')}><option value="automatic">أوتوماتيك</option><option value="manual">مانيوال</option></select></label>
    <label className="vehicle-form-field text-sm font-bold">عدد المقاعد *<input name="seats" type="number" required min={2} max={60} value={inferredSeats} onChange={event => setInferredSeats(Number(event.target.value))} className={vehicleFieldClass('seats')}/>{selectedModel && selectedModel !== 'أخرى / موديل غير موجود' && <span className="mt-1 block text-xs font-medium text-slate-500">{profileConfidence === 'high' ? 'تقدير مبني على فئة الموديل.' : profileConfidence === 'medium' ? 'عدد مقاعد مقترح حسب الفئة الشائعة للموديل؛ راجعه حسب تجهيز سيارتك.' : 'لم نحدد هذا الموديل بدقة؛ تحقق من عدد المقاعد الفعلي.'}</span>}</label>
    <div className="sm:col-span-2 mt-3 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700"><Building2 size={18}/></span><div><h3 className="text-sm font-black text-slate-900">الموقع والأسعار</h3><p className="mt-0.5 text-xs font-medium text-slate-500">أين توجد السيارة وما تكلفة تأجيرها؟</p></div><span className="h-px flex-1 bg-slate-100"/></div>
    <label className="vehicle-form-field text-sm font-bold">المحافظة *<select name="governorate" required className={vehicleFieldClass('governorate')}><option value="">اختر المحافظة</option>{governorates.map(g=><option key={g}>{g}</option>)}</select></label>
    <label className="vehicle-form-field text-sm font-bold">عنوان السيارة *<input name="address" required maxLength={180} readOnly value={vehicleAddress} onClick={event => { if (!vehicleAddress && event.currentTarget.value) setVehicleAddress(event.currentTarget.value); setAddressPickerStep('choice'); setAddressPickerError(''); setAddressPickerOpen(true) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setAddressPickerStep('choice'); setAddressPickerOpen(true) } }} className={vehicleFieldClass('address')+' cursor-pointer'} placeholder="اضغط لاختيار المنطقة والمحافظة" aria-haspopup="dialog" aria-expanded={addressPickerOpen}/><span className="mt-1 block text-xs font-medium text-slate-500">يمكنك تحديد موقعك أو كتابة المنطقة والمحافظة يدويًا. لا نحتاج إلى عنوانك التفصيلي.</span></label>
    <label className="vehicle-form-field text-sm font-bold">السعر الشهري بالجنيه *<input name="monthly_price_egp" type="number" required min={0} step="0.01" className={vehicleFieldClass('monthly_price_egp')}/></label>
    <label className="vehicle-form-field text-sm font-bold">السعر السنوي بالجنيه (اختياري)<input name="yearly_price_egp" type="number" min={0} step="0.01" className={vehicleFieldClass('yearly_price_egp')}/></label>
    </div><div data-vehicle-step="3" hidden={vehicleFormStep !== 3} style={{ display: vehicleFormStep === 3 ? "grid" : "none" }} className="scroll-mt-6 grid gap-6 rounded-2xl border border-orange-200/70 bg-slate-50 p-5 shadow-[0_12px_32px_rgba(0,0,0,.16)] sm:grid-cols-2 sm:p-8"><div className="sm:col-span-2 flex items-center gap-3 rounded-2xl border border-orange-100 bg-gradient-to-l from-orange-50 to-white p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-md shadow-orange-900/15"><ImagePlus size={19}/></span><div><p className="text-sm font-black text-orange-950">اللمسة الأخيرة قبل عرض سيارتك</p><p className="mt-1 text-xs leading-5 text-slate-600">أضف صورًا واضحة وحدد التجهيزات حتى تحصل الشركات على صورة متكاملة عن سيارتك.</p></div></div><div className="sm:col-span-2 mt-3 flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700"><Wrench size={18}/></span><div><h3 className="text-sm font-black text-slate-900">التجهيزات والصور</h3><p className="mt-0.5 text-xs font-medium text-slate-500">ساعد الشركات على معرفة حالة وتجهيزات سيارتك</p></div><span className="h-px flex-1 bg-slate-100"/></div>
    <label className="vehicle-form-field text-sm font-bold">نظام GPS *<select name="has_gps" required value={gpsStatus} onChange={event => setGpsStatus(event.target.value)} className={vehicleFieldClass('has_gps')}><option value="">حدد حالة GPS</option><option value="yes">نعم، السيارة مزودة بجهاز GPS</option><option value="no">لا، السيارة غير مزودة بجهاز GPS</option></select><span className="mt-1 block text-xs font-medium text-slate-500">تساعد هذه المعلومة الشركات على اختيار السيارة المناسبة لمتطلبات التشغيل.</span>{gpsStatus === 'no' && <span role="status" className="mt-3 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium leading-6 text-amber-950"><span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700"><AlertTriangle size={16}/></span><span><strong className="block text-sm font-extrabold">تنبيه مهم قبل تشغيل السيارة</strong>نوصي بتجهيز السيارة بجهاز GPS قبل بدء تشغيلها أو تسليمها للشركة؛ إذ يساعد نظام التتبع على متابعة موقع السيارة وتعزيز الأمان أثناء فترة التأجير.</span></span>}</label>
    <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-bold transition hover:border-blue-200 hover:bg-blue-50/40"><input type="checkbox" name="with_driver" className="h-4 w-4"/> السيارة متاحة بسائق</label>
    <label className="vehicle-form-field text-sm font-bold sm:col-span-2">صور السيارة *<span className="mt-2 block rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/50 p-5"><span className="flex items-center gap-3 text-blue-800"><ImagePlus size={24}/><span><span className="block font-extrabold">ارفع صورًا واضحة لسيارتك</span><span className="mt-1 block text-xs font-medium text-slate-500">من صورة واحدة إلى 8 صور · JPG أو PNG أو WEBP · 8 ميجابايت لكل صورة</span></span></span><input name="vehicle_photos" type="file" accept="image/jpeg,image/png,image/webp" required multiple onChange={(event) => { photoPreviews.forEach(photo => URL.revokeObjectURL(photo.url)); const files = Array.from(event.currentTarget.files || []); if (files.length > 8) { event.currentTarget.value = ''; setPhotoPreviews([]); setError('يمكن رفع 8 صور كحد أقصى للسيارة.'); return; } const unsupported = files.find(file => !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024); if (unsupported) { event.currentTarget.value = ''; setPhotoPreviews([]); setError('تأكد أن كل صورة بصيغة JPG أو PNG أو WEBP وبحجم لا يتجاوز 8 ميجابايت.'); return; } setPhotoPreviews(files.map(file => ({ file, url: URL.createObjectURL(file) }))); setError(''); }} className="mt-4 block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-blue-700 file:px-4 file:py-2 file:font-bold file:text-white"/></span></label>
    {photoPreviews.length > 0 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:col-span-2">{photoPreviews.map((photo,index)=><div key={photo.url} className="relative overflow-hidden rounded-xl border bg-slate-50"><img src={photo.url} alt={'معاينة صورة السيارة '+(index+1)} className="h-32 w-full object-cover"/><button type="button" onClick={() => { URL.revokeObjectURL(photo.url); setPhotoPreviews(current => current.filter(item => item.url !== photo.url)); }} className="absolute left-2 top-2 rounded-full bg-white/95 p-1 text-slate-700 shadow" aria-label="حذف الصورة من الاختيار"><X size={16}/></button><p className="truncate px-2 py-1 text-xs text-slate-600">{photo.file.name}</p></div>)}</div>}
    <label className="vehicle-form-field text-sm font-bold sm:col-span-2">ملاحظات إضافية<textarea name="notes" maxLength={2000} rows={3} className={fieldClass} placeholder="حالة السيارة أو شروط التأجير"/></label>
    {role === 'owner' && <div className="rounded-xl border border-sky-100 bg-sky-50 p-4 text-sm leading-8 text-sky-900 sm:col-span-2"><strong>رسوم تسجيل السيارة:</strong> {registrationFees.ownerMonthly.toLocaleString('ar-EG')} جنيه لكل سيارة شهريًا. لن تعتمد السيارة قبل إتمام عملية التحويل في المرحلة التالية. المبلغ مقابل اشتراك تسجيل السيارة وعرضها أمام الشركات فقط، ولا تضمن المنصة تشغيل السيارة أو الحصول على عقد تأجير.</div>}{role === 'supplier' && <div className="rounded-xl border border-sky-100 bg-sky-50 p-4 text-sm leading-8 text-sky-900 sm:col-span-2"><strong>رسوم تسجيل السيارة:</strong> {registrationFees.supplierMonthly.toLocaleString('ar-EG')} جنيه لكل سيارة شهريًا. لن تعتمد السيارة قبل إتمام عملية التحويل في المرحلة التالية. المبلغ مقابل اشتراك تسجيل السيارة وعرضها أمام الشركات فقط، ولا تضمن المنصة تشغيل السيارة أو الحصول على عقد تأجير.</div>}
    </div><div className="mt-2 flex w-full items-center justify-center border-t border-slate-200 pt-5"><div className="grid w-full max-w-[340px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:max-w-sm sm:gap-3"><button type="button" disabled={saving || vehicleFormStep === 1} onClick={() => { setVehicleFormStep(current => Math.max(1, current - 1)); setError(''); setInvalidVehicleFields([]); setShowVehicleValidation(false) }} className="inline-flex h-11 min-w-0 w-full items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2 text-xs font-extrabold text-slate-800 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 disabled:opacity-40 sm:h-12 sm:gap-2 sm:px-4 sm:text-sm"><ArrowLeft size={14} className="shrink-0"/> <span className="truncate">السابق</span></button><span aria-live="polite" className="inline-flex h-11 min-w-[58px] items-center justify-center rounded-xl border border-orange-200 bg-orange-50 px-2 text-xs font-black text-orange-800 sm:h-12 sm:min-w-[66px] sm:px-3 sm:text-sm">{vehicleFormStep} / 3</span><button type="submit" disabled={saving} className={primaryClass+" !h-11 !min-h-0 !min-w-0 !w-full !max-w-full justify-center gap-1 overflow-hidden whitespace-nowrap rounded-xl px-2 text-xs shadow-lg shadow-orange-900/20 sm:!h-12 sm:px-4 sm:text-sm"}><span className="truncate">{saving ? (savingStage || 'جارٍ الحفظ...') : vehicleFormStep < 3 ? 'التالي' : 'متابعة للدفع'}</span><ArrowLeft size={14} className="shrink-0"/></button></div></div>
  </form>
    </div>
  </section>
  const requestForm = <section className="mt-6 rounded-3xl border bg-white p-6 sm:p-8"><CompanyPageTitleCard eyebrow="إدارة احتياجات شركتك" title="إنشاء طلب تأجير سيارات" description="حدد نوع السيارات والعدد ومدة التشغيل والمحافظة، حتى يتمكن الملاك وموردو الأساطيل من تقديم عروض مناسبة." icon={ClipboardList} /><button onClick={() => { window.location.href='/workspace/company/requests' }} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-blue-800 shadow-sm hover:border-blue-300 hover:bg-blue-50"><ArrowLeft size={17}/> رجوع لطلبات الشركة</button><form data-draft-key={`workspace:${user?.id}:${organization?.id}:${path}:request`} onInput={persistWorkspaceDraft} onChange={persistWorkspaceDraft} onSubmit={saveRequest} className="mt-6 grid gap-4 sm:grid-cols-2">
    <label className="text-sm font-bold">عنوان الطلب *<input name="title" required minLength={3} maxLength={140} className={fieldClass} placeholder="مثال: سيارات لفريق المبيعات"/></label>
    <label className="text-sm font-bold">نوع السيارة *<select name="vehicle_type" required className={fieldClass}><option value="">اختر النوع</option>{vehicleTypes.map(v=><option key={v}>{v}</option>)}</select></label>
    <label className="text-sm font-bold">عدد السيارات *<input name="quantity" type="number" required min={1} max={500} defaultValue={1} className={fieldClass}/></label>
    <label className="text-sm font-bold">مدة التأجير *<select name="duration_type" className={fieldClass}><option value="monthly">شهري</option><option value="yearly">سنوي</option></select></label>
    <label className="text-sm font-bold">مدة العقد بالأشهر *<input name="duration_months" type="number" required min={1} max={60} defaultValue={12} className={fieldClass}/></label>
    <label className="text-sm font-bold">المحافظة *<select name="governorate" required className={fieldClass}><option value="">اختر المحافظة</option>{governorates.map(g=><option key={g}>{g}</option>)}</select></label>
    <label className="flex items-center gap-3 rounded-xl border p-4 text-sm font-bold sm:col-span-2"><input type="checkbox" name="with_driver" className="h-4 w-4"/> مطلوب سيارات بسائق</label>
    <label className="text-sm font-bold sm:col-span-2">تفاصيل الطلب<textarea name="details" rows={4} maxLength={3000} className={fieldClass} placeholder="مواعيد التشغيل، عدد أيام العمل، متطلبات إضافية..."/></label>
    <button disabled={saving} className={primaryClass+' sm:col-span-2'}>{saving ? 'جارٍ النشر...' : 'نشر طلب التأجير'} <Plus size={18}/></button>
  </form></section>

  const workspaceLinks = role === 'company' ? [{href:'/assistant',label:'مساعد My Car',icon:Bot},{href:'/workspace/company',label:'الرئيسية',icon:Building2},{href:'/workspace/company/team',label:'إدارة موظفي الشركة',icon:UserRound},{href:'/workspace/company/subscriptions',label:'اشتراك الشركة والباقات',icon:CreditCard},{href:'/workspace/company/alerts',label:'التنبيهات الذكية',icon:AlertTriangle},{href:'/workspace/company/insights',label:'المؤشرات والتقارير',icon:FileText},{href:'/workspace/company/managed-sourcing',label:'فوّض My Car للبحث',icon:ClipboardList},{href:'/workspace/company/requests',label:'طلبات التأجير',icon:ClipboardList},{href:'/workspace/company/requests/new',label:'طلب جديد',icon:Plus},{href:'/workspace/catalog',label:'السيارات المتاحة',icon:CarFront},{href:'/services',label:'خدمات السيارات',icon:Wrench},{href:'/messages',label:'المحادثات',icon:MessageCircle},{href:'/workspace/advertising-plans',label:'باقات الإعلانات',icon:FileText},{href:'/workspace/company/account',label:'الحساب',icon:UserRound},{href:'/workspace/notifications',label:'إعدادات الإشعارات',icon:Bell}] : role === 'supplier' ? [{href:'/assistant',label:'مساعد My Car',icon:Bot},{href:'/workspace/supplier/vehicles',label:'سيارات الأسطول',icon:CarFront},{href:'/workspace/supplier/vehicles/new',label:'إضافة سيارة',icon:Plus},{href:'/workspace/supplier/requests',label:'طلبات الشركات',icon:ClipboardList},{href:'/workspace/supplier/offers',label:'متابعة العروض',icon:Clock3},{href:'/workspace/provider/managed-sourcing',label:'تفويضات البحث',icon:ClipboardList},{href:'/workspace/catalog',label:'كتالوج السيارات',icon:Building2},{href:'/messages',label:'المحادثات',icon:MessageCircle},{href:'/workspace/advertising-plans',label:'باقات الإعلانات',icon:Wrench},{href:'/workspace/supplier/account',label:'الحساب',icon:UserRound}]  : [{href:'/assistant',label:'مساعد My Car',icon:Bot},{href:'/workspace/owner/vehicles',label:'سياراتي',icon:CarFront},{href:'/workspace/owner/vehicles/new',label:'إضافة سيارة',icon:Plus},{href:'/workspace/catalog',label:'كتالوج السيارات · عرض فقط',icon:Eye},{href:'/workspace/owner/requests',label:'طلبات الشركات',icon:ClipboardList},{href:'/services',label:'خدمات السيارات',icon:Wrench},{href:'/workspace/owner/offers',label:'متابعة العروض',icon:Clock3},{href:'/workspace/provider/managed-sourcing',label:'تفويضات البحث',icon:ClipboardList},{href:'/messages',label:'المحادثات',icon:MessageCircle},{href:'/workspace/advertising-plans',label:'باقات الإعلانات',icon:Wrench},{href:'/workspace/owner/account',label:'الحساب',icon:UserRound}]
  const sideNavigation = <nav aria-label="التنقل داخل مساحة العمل" className="mc-sidebar-nav">{workspaceLinks.map(({href,label,icon:Icon})=><a key={href} href={href} aria-current={path===href?'page':undefined} className={'mc-sidebar-link '+(path===href?'is-active':'')}><Icon size={19}/><span>{label}</span></a>)}<div className="mc-sidebar-divider"/><button type="button" onClick={()=>void signOut()} className="mc-sidebar-link mc-sidebar-logout"><LogOut size={19}/><span>تسجيل الخروج</span></button></nav>
  const companyActiveSection = path.endsWith('/account') ? 'account' : path.endsWith('/requests/new') ? 'new-request' : path.includes('/requests') ? 'requests' : path.includes('/vehicles') ? 'catalog' : 'overview'
  return <>
    <PlatformLoading fadeOut />
    {role === 'company' && <CompanyPageSidebar active={companyActiveSection} employeeView={employeeView} />}
    <main dir="rtl" className={`mc-workspace-main min-h-screen bg-[#f3f6fb] ${role === 'owner' ? 'mc-owner-workspace-main' : ''} ${role === 'company' ? 'mc-company-workspace-main' : ''}`}>
    {role === 'supplier' && <aside className="mc-workspace-sidebar"><div className="mc-sidebar-brand"><PlatformBrand compact/><span className="mc-sidebar-tag">مساحة العمل</span></div>{sideNavigation}<div className="mc-sidebar-promo"><CarFront size={27}/><strong>كل خدمات السيارات في مكان واحد</strong><p>إدارة أسهل وفرص تشغيل أكثر مع My Car عربيتي.</p><a href="/workspace/catalog">استكشف الكتالوج ←</a></div></aside>}
    <div className="mc-workspace-content min-w-0">
      {role !== 'owner' && <>
      <header className={`mc-workspace-topbar ${role === 'supplier' ? 'mc-supplier-topbar' : role === 'company' ? 'mc-company-topbar' : ''}`}>
        {role === 'supplier' ? <>
          <a href="/workspace/supplier/vehicles" aria-label="My Car عربيتي" className="mc-supplier-brand"><PlatformBrand compact/></a>
          <div className="mc-workspace-header-actions">
            <a href="/messages" aria-label="المحادثات" title="المحادثات" className="mc-top-icon"><MessageCircle size={19}/></a>
            <AccountNotifications/>
          </div>
        </> : <>
          <div className="mc-workspace-heading"><span className="text-xs font-bold text-slate-400">My Car / مساحة العمل</span><h1 className="mt-1 text-lg font-extrabold text-slate-900">{names[role]}</h1><p className="mc-workspace-subtitle">كل ما تحتاجه لإدارة سياراتك وطلباتك من مكان واحد.</p></div>
          <div className="mc-workspace-header-actions mc-company-header-actions"><a href="/messages" aria-label="المحادثات" title="فتح المحادثات" className="mc-top-icon mc-company-top-action"><MessageCircle size={18}/><span>المحادثات</span></a><button type="button" onClick={()=>void loadWorkspace()} aria-label="تحديث البيانات" title="تحديث بيانات مساحة الشركة" className="mc-top-icon mc-company-top-action"><RefreshCw size={17}/><span>تحديث البيانات</span></button><div className="mc-company-account-actions"><AccountNotifications/></div></div>
        </>}
      </header>
      {role === 'supplier' && <SupplierNavigation/>}

      </>}
      {reviewStatusNotice}
      {!isAccountPage && !isVehicleForm && !isRequestForm && isWorkspaceHome && (role === 'owner' || role === 'supplier') && <div className="mt-8 mb-5"><PromotionalCarousel role={role === 'owner' ? 'individual_owner' : 'fleet_supplier'} /></div>}
      <div className={`mc-workspace-page ${role === 'company' && (isRequestList || isRequestForm) ? 'mc-company-rental-requests-page' : ''}`}>
    {isAccountPage ? <AccountProfilePage role={role} /> : <>{dashboard}{feedback}</>}
    {isAccountPage ? null : isVehicleForm ? vehicleForm : isRequestForm ? requestForm : role === 'company' ? <>{!isWorkspaceHome && !isCompanyVehicles && !isRequestList ? <section className="mc-company-dark-card mt-6 rounded-3xl bg-slate-950 p-7 text-white"><h2 className="text-2xl font-extrabold">إدارة احتياجات تأجير السيارات</h2><p className="mt-3 text-sm leading-7 text-slate-300">أنشئ طلبات التأجير، وتابع الطلبات والعروض، واستعرض السيارات المعتمدة.</p><div className="mt-5 flex flex-wrap gap-3"><a className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 font-extrabold text-slate-950" href="/workspace/company/requests/new"><Plus size={18}/> إنشاء طلب</a><a className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/30 px-5 font-bold text-white" href="/workspace/company/requests"><ClipboardList size={18}/> طلباتي</a><a className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/30 px-5 font-bold text-white" href="/workspace/catalog"><CarFront size={18}/> السيارات المتاحة</a></div></section> : <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-extrabold">{isCompanyVehicles ? 'السيارات المعتمدة المتاحة' : 'طلبات التأجير'}</h2>{isRequestList && <a className={primaryClass} href="/workspace/company/requests/new"><Plus size={17}/> طلب جديد</a>}</div>}
      {isCompanyVehicles ? <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><div className="col-span-full"><CompanyPageTitleCard eyebrow="كتالوج المنصة" title="السيارات المعتمدة المتاحة" description="استعرض السيارات المعتمدة وقارن المواصفات والأسعار قبل التواصل مع مقدم السيارة." icon={CarFront} /></div>{vehicles.map(v=><article key={v.id} className="rounded-2xl border bg-white p-5"><p className="text-xs font-bold text-emerald-700">{v.governorate}</p><h3 className="mt-2 text-lg font-extrabold">{v.make} {v.model} · {v.model_year}</h3><p className="mt-1.5 text-sm font-semibold text-slate-600">{v.vehicle_type}</p><p className="mt-4 font-extrabold text-blue-800">{Number(v.monthly_price_egp).toLocaleString('ar-EG')} جنيه / شهر</p></article>)}</div> : isRequestList ? <><section className="mc-company-dark-card relative mt-5 overflow-hidden rounded-[28px] border border-blue-800/20 bg-gradient-to-l from-[#082b52] via-[#0d4f91] to-[#1679bd] p-5 text-white shadow-xl shadow-blue-950/15 sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -left-10 -top-16 h-52 w-52 rounded-full border-[24px] border-white/10"/>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-1/3 h-44 w-44 rounded-full bg-cyan-300/10 blur-2xl"/>
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/15 shadow-inner"><ClipboardList size={27}/></span>
            <div><span className="text-xs font-bold tracking-wide text-cyan-100">MY CAR · COMPANY REQUESTS</span><h2 className="mt-2 text-xl font-black sm:text-2xl">طلبات شركتك في مكان واحد</h2><p className="mt-2 max-w-2xl text-sm leading-7 text-blue-100">تابع احتياجات التأجير، وراجع العروض الواردة من ملاك السيارات وموردي الأساطيل، واختر الأنسب لعملك بسهولة.</p></div>
          </div>
          <a href="/workspace/company/requests/new" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 font-extrabold text-[#103b68] shadow-lg transition hover:-translate-y-0.5 hover:bg-cyan-50"><Plus size={18}/> إنشاء طلب جديد</a>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"><span className="text-xs font-semibold text-blue-100">إجمالي الطلبات</span><strong className="mt-1 block text-2xl font-black tabular-nums">{requests.length.toLocaleString('ar-EG')}</strong></div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"><span className="text-xs font-semibold text-blue-100">طلبات تستقبل عروضًا</span><strong className="mt-1 block text-2xl font-black tabular-nums">{requests.filter(item=>item.status==='open').length.toLocaleString('ar-EG')}</strong></div>
          <div className="col-span-2 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur sm:col-span-1"><span className="text-xs font-semibold text-blue-100">العروض المستلمة</span><strong className="mt-1 block text-2xl font-black tabular-nums">{requests.reduce((total,item)=>total+(item.rental_offers?.length||0),0).toLocaleString('ar-EG')}</strong></div>
        </div>
      </section><div className="mt-6 space-y-3">{requests.map(r=><article key={r.id} className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-extrabold">{r.title}</h3><p className="mt-2 text-sm text-slate-600">{r.vehicle_type} · {r.quantity} سيارة · {r.governorate}</p><p className="mt-1 text-sm text-slate-500">{r.duration_type === 'yearly' ? 'سنوي' : 'شهري'} · {r.duration_months} شهر · {r.with_driver ? 'بسائق' : 'بدون سائق'}</p>{r.details && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{r.details}</p>}</div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">{r.status === 'open' ? 'مفتوح لاستقبال العروض' : r.status}</span><button type="button" disabled={saving} onClick={()=>void reuseRequest(r)} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-blue-200 px-3 text-xs font-extrabold text-blue-800 disabled:opacity-50" ><RefreshCw size={14}/> {canReuseRequests ? 'إعادة استخدام الطلب' : 'إعادة استخدام الطلب · باقة أعلى'}</button></div></div><div className="mt-4 border-t pt-4"><h4 className="font-bold">العروض المستلمة ({r.rental_offers?.length || 0})</h4>{(r.rental_offers || []).map(o=><div key={o.id} className="mt-3 rounded-xl bg-slate-50 p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{(Array.isArray(o.organizations) ? o.organizations[0]?.name : o.organizations?.name) || 'مورد أسطول'}</strong><strong className="text-blue-800">{Number(o.monthly_price_egp).toLocaleString('ar-EG')} جنيه / شهر</strong></div><p className="mt-1 text-sm text-slate-600">عدد السيارات المعروضة: {o.vehicle_count}</p>{o.yearly_price_egp ? <p className="mt-1 text-sm text-slate-600">السعر السنوي: {Number(o.yearly_price_egp).toLocaleString('ar-EG')} جنيه</p> : null}{o.message && <p className="mt-2 text-sm leading-6 text-slate-600">{o.message}</p>}<div className="mt-3 flex flex-wrap items-center gap-2">{o.status === 'submitted' && <><button type="button" disabled={saving} onClick={() => void respondToRentalOffer(o.id,r.id,'accepted')} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white disabled:opacity-50"><CheckCircle2 size={16}/> قبول العرض</button><button type="button" disabled={saving} onClick={() => void respondToRentalOffer(o.id,r.id,'rejected')} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 px-4 text-sm font-bold text-rose-700 disabled:opacity-50"><XCircle size={16}/> رفض العرض</button></>}{o.status === 'accepted' && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-800"><CheckCircle2 size={15}/> تم قبول العرض</span>}{o.status === 'rejected' && <span className="text-sm font-bold text-rose-700">تم رفض العرض</span>}{o.status === 'withdrawn' && <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-800"><XCircle size={15}/> سحب مقدم العرض هذا العرض</span>}<button onClick={() => void startConversation(r.id,(Array.isArray(o.organizations) ? o.organizations[0]?.id : o.organizations?.id) || '')} disabled={!(Array.isArray(o.organizations) ? o.organizations[0]?.id : o.organizations?.id)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-200 px-4 text-sm font-bold text-blue-800 disabled:opacity-50"><MessageCircle size={16}/> بدء مراسلة داخل المنصة</button></div></div>)}{offerHistory.filter(history=>history.request_id===r.id).map(history=>{const snapshot=history.offer_snapshot||{};const eventCopy=history.event_type==='deleted'?{title:'العرض لم يعد موجودًا على المنصة',body:'تم الاحتفاظ بتفاصيل العرض الذي وافقت عليه الشركة، رغم حذفه أو اختفائه من قائمة العروض.'}:history.event_type==='withdrawn'?{title:'مقدم العرض سحب عرضه بعد الموافقة',body:'تم حفظ تفاصيل العرض وقت موافقة الشركة حتى تظل مراجعة الإجراء واضحة.'}:{title:'مقدم العرض عدّل العرض بعد موافقة الشركة',body:'التفاصيل التالية هي نسخة العرض وقت موافقة الشركة، وتم حفظها لتوضيح التعديل.'};return <div key={history.id} className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm font-extrabold text-amber-950">{eventCopy.title}</strong><span className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-amber-800">{new Date(history.occurred_at).toLocaleString('ar-EG')}</span></div><p className="mt-2 text-sm leading-6 text-amber-900">{eventCopy.body}</p><div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2"><p>السعر الشهري وقت الموافقة: <strong>{Number(snapshot.monthly_price_egp||0).toLocaleString('ar-EG')} جنيه</strong></p><p>عدد السيارات: <strong>{Number(snapshot.vehicle_count||0).toLocaleString('ar-EG')}</strong></p>{snapshot.yearly_price_egp ? <p>السعر السنوي: <strong>{Number(snapshot.yearly_price_egp).toLocaleString('ar-EG')} جنيه</strong></p> : null}</div>{snapshot.message && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">رسالة مقدم العرض: {snapshot.message}</p>}</div>})}{(!r.rental_offers || r.rental_offers.length===0) && !offerHistory.some(history=>history.request_id===r.id) && <p className="mt-2 text-sm text-slate-500">لم تصل عروض لهذا الطلب حتى الآن.</p>}</div></article>)}{requests.length===0 && <div className="rounded-2xl border border-dashed bg-white p-8 text-center text-slate-600">لا توجد طلبات بعد. أنشئ أول طلب لتبدأ استقبال العروض.</div>}</div></> : <div className="mt-5 rounded-2xl border bg-white p-6 text-sm text-slate-600">مرحبًا بك. اختر أحد المسارات من القائمة.</div>}
    </> : isOfferTracking ? <><section className="mc-company-dark-card mt-6 rounded-3xl border border-blue-100 bg-gradient-to-l from-[#0b2545] via-[#123b68] to-[#155e91] p-6 text-white shadow-lg"><div className="flex flex-wrap items-center justify-between gap-4"><div><span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-cyan-100"><Clock3 size={14}/> مركز متابعة العروض</span><h2 className="mt-3 text-2xl font-black">عروضي المقدمة للشركات والموظفين</h2><p className="mt-2 text-sm leading-6 text-blue-100">كل عروضك في مكان واحد؛ سواء قدمتها على طلبات الشركات أو طلبات الموظفين الباحثين عن سيارة بسائق.</p></div><div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-center"><strong className="block text-3xl font-black">{submittedOffers.length.toLocaleString('ar-EG')}</strong><span className="text-xs text-blue-100">إجمالي العروض</span></div></div></section><div className="mt-5 grid gap-3 sm:grid-cols-3">{[{label:'قيد مراجعة الشركة',count:submittedOffers.filter(o=>o.status==='submitted').length,icon:Clock3,tone:'bg-amber-50 text-amber-700'},{label:'عروض مقبولة',count:submittedOffers.filter(o=>o.status==='accepted').length,icon:CheckCircle2,tone:'bg-emerald-50 text-emerald-700'},{label:'عروض لم تتم',count:submittedOffers.filter(o=>o.status==='rejected'||o.status==='withdrawn').length,icon:XCircle,tone:'bg-slate-100 text-slate-600'}].map(item=><article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-bold text-slate-600">{item.label}</span><span className={'grid h-10 w-10 place-items-center rounded-xl '+item.tone}><item.icon size={19}/></span></div><strong className="mt-2 block text-2xl font-black text-slate-950">{item.count.toLocaleString('ar-EG')}</strong></article>)}</div><div className="mt-5 flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold text-slate-950">سجل العروض</h3><button type="button" onClick={()=>void loadWorkspace()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 text-sm font-bold text-blue-800"><RefreshCw size={15}/> تحديث الحالات</button></div><div className="mt-3 space-y-4">{submittedOffers.map(offer=>{const status=offer.status==='accepted'?{label:'تمت الموافقة على العرض',description:'الشركة وافقت على عرضك. يمكنك متابعة التفاصيل والتواصل من خلال محادثات المنصة.',icon:CheckCircle2,classes:'border-emerald-200 bg-emerald-50 text-emerald-800',step:2}:offer.status==='rejected'?{label:'لم يتم قبول العرض',description:'الشركة اعتذرت عن العرض. يمكنك متابعة طلبات أخرى وتقديم عروض جديدة.',icon:XCircle,classes:'border-rose-200 bg-rose-50 text-rose-800',step:2}:offer.status==='withdrawn'?{label:'تم سحب العرض',description:'هذا العرض لم يعد نشطًا ضمن عروضك المقدمة.',icon:XCircle,classes:'border-slate-200 bg-slate-50 text-slate-700',step:2}:{label:'بانتظار رد الشركة',description:'تم استلام عرضك بنجاح وهو متاح للشركة للمراجعة.',icon:Clock3,classes:'border-amber-200 bg-amber-50 text-amber-800',step:1};const StatusIcon=status.icon;const request=offer.rental_requests;return <article id={`offer-${offer.id}`} key={offer.id} className={"overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition "+(new URLSearchParams(window.location.search).get("offer")===offer.id?"ring-2 ring-sky-400 ring-offset-2":"")}><div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5"><div className="min-w-0"><p className="text-xs font-bold text-slate-500">{offer.source==='employee'?'طلب موظف':'طلب شركة'} · {request?.governorate || 'المحافظة غير محددة'}</p><h4 className="mt-1 text-lg font-extrabold text-slate-950">{request?.title || 'طلب تأجير'}</h4><p className="mt-1 text-sm text-slate-500">{request?.vehicle_type || 'نوع غير محدد'} · {offer.source==='employee'?'بسائق · '+(request?.seats||'—')+' ركاب':offer.vehicle_count+' سيارة من أصل '+(request?.quantity||'—')}</p></div><span className={'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-extrabold '+status.classes}><StatusIcon size={15}/>{status.label}</span></div><div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4"><div><span className="text-xs text-slate-500">السعر الشهري</span><strong className="mt-1 block text-base font-extrabold text-blue-800">{Number(offer.monthly_price_egp).toLocaleString('ar-EG')} جنيه</strong></div>{offer.source!=='employee'&&<div><span className="text-xs text-slate-500">السعر السنوي</span><strong className="mt-1 block text-base font-extrabold text-slate-900">{offer.yearly_price_egp?Number(offer.yearly_price_egp).toLocaleString('ar-EG')+' جنيه':'غير محدد'}</strong></div>}<div><span className="text-xs text-slate-500">تاريخ الإرسال</span><strong className="mt-1 block text-sm font-bold text-slate-800">{new Date(offer.created_at).toLocaleDateString('ar-EG')}</strong></div><div><span className="text-xs text-slate-500">آخر تحديث</span><strong className="mt-1 block text-sm font-bold text-slate-800">{new Date(offer.updated_at).toLocaleDateString('ar-EG')}</strong></div></div>{offer.message&&<div className="mx-5 mb-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700"><strong className="mb-1 block">{offer.source==='employee'?'ملاحظاتك للموظف':'رسالتك للشركة'}</strong>{offer.message}</div>}<div className="border-t border-slate-100 px-5 py-4"><div className="flex items-center gap-2 text-xs font-bold text-slate-600"><span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Send size={14}/></span> تم إرسال العرض</div><div className="me-3 mt-2 h-5 border-r-2 border-dashed border-slate-200"/><div className="flex items-center gap-2 text-xs font-bold"><span className={'grid h-7 w-7 place-items-center rounded-full '+(status.step===2?'bg-emerald-100 text-emerald-700':'bg-amber-100 text-amber-700')}><StatusIcon size={14}/></span><span className={status.step===2?'text-slate-800':'text-amber-800'}>{status.label}</span></div></div><div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/70 p-4"><a href={offer.source==='employee'?'/workspace/provider/employee-messages?offer='+offer.id:'/messages'} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white"><MessageCircle size={15}/> مراسلة {offer.source==='employee'?'الموظف':'الشركة'}</a><a href={role==='owner'?'/workspace/owner/requests':'/workspace/supplier/requests'} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700">استعراض طلبات أخرى</a></div></article>})}{submittedOffers.length===0&&<div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-700"><FileText size={25}/></span><h3 className="mt-3 font-extrabold text-slate-900">لا توجد عروض مقدمة حتى الآن</h3><p className="mt-2 text-sm leading-6 text-slate-500">عندما ترسل عرضًا على طلب شركة أو موظف، ستظهر تفاصيله وحالته هنا تلقائيًا.</p><a href={role==='owner'?'/workspace/owner/requests':'/workspace/supplier/requests'} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 font-bold text-white"><ClipboardList size={16}/> تصفح طلبات الشركات</a></div>}</div></> : isSupplierRequestList ? <><section className="mc-company-dark-card relative mt-5 overflow-hidden rounded-[28px] border border-blue-800/20 bg-gradient-to-l from-[#082b52] via-[#0d4f91] to-[#1679bd] p-5 text-white shadow-xl shadow-blue-950/15 sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -left-10 -top-16 h-52 w-52 rounded-full border-[24px] border-white/10"/>
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-1/3 h-44 w-44 rounded-full bg-cyan-300/10 blur-2xl"/>
      <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/15 shadow-inner"><ClipboardList size={27}/></span>
          <div><span className="text-xs font-bold tracking-wide text-cyan-100">MY CAR · BUSINESS OPPORTUNITIES</span><h2 className="mt-2 text-xl font-black sm:text-2xl">طلبات الشركات المتاحة لسياراتك</h2><p className="mt-2 max-w-2xl text-sm leading-7 text-blue-100">اكتشف احتياجات الشركات للتأجير، واختر الطلبات المناسبة لسياراتك، وقدّم عروضك مباشرة من خلال منصة My Car.</p></div>
        </div>
        <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15"><CarFront size={20}/></span><div><strong className="block text-2xl font-black tabular-nums">{requests.length.toLocaleString('ar-EG')}</strong><span className="text-xs text-blue-100">طلب متاح حاليًا</span></div></div>
      </div>
      <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"><span className="text-xs font-semibold text-blue-100">طلبات متاحة</span><strong className="mt-1 block text-2xl font-black tabular-nums">{requests.length.toLocaleString('ar-EG')}</strong></div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur"><span className="text-xs font-semibold text-blue-100">طلبات قدمت عليها عرضًا</span><strong className="mt-1 block text-2xl font-black tabular-nums">{offeredRequestIds.size.toLocaleString('ar-EG')}</strong></div>
        <div className="col-span-2 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur sm:col-span-1"><span className="text-xs font-semibold text-blue-100">طلبات لم تقدم عليها</span><strong className="mt-1 block text-2xl font-black tabular-nums">{Math.max(0,requests.length-offeredRequestIds.size).toLocaleString('ar-EG')}</strong></div>
      </div>
    </section><div className="mt-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-extrabold">طلبات التأجير المتاحة</h2><button type="button" onClick={()=>void loadWorkspace()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 text-sm font-bold text-blue-800"><RefreshCw size={15}/> تحديث الطلبات</button></div><div className="mt-4 space-y-3">{requests.map(r=>{const eligibleVehicles=vehicles.filter(v=>v.review_status==='approved'&&(v.payment_status==='verified'||v.payment_status==='waived')&&(!v.license_expiry_date||v.license_expiry_date>=new Date().toLocaleDateString('en-CA'))&&(role!=='owner'||(!!v.registration_expires_at&&new Date(v.registration_expires_at).getTime()>Date.now()))&&(!r.with_driver||v.with_driver===true)&&v.governorate===r.governorate&&matchesRentalRequestVehicleType(v.vehicle_type,r.vehicle_type));const canOffer=eligibleVehicles.length>0;return <article key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><h3 className="font-extrabold text-slate-950">{r.title}</h3><div className="flex flex-wrap gap-2"><span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-extrabold ${offeredRequestIds.has(r.id) ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>{offeredRequestIds.has(r.id) ? '✓ تم إرسال عرض بالفعل' : 'لم يتم إرسال عرض'}</span><span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${requestAgeLabel(r.created_at, ageClock) === 'جديد' ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}><Clock3 size={13}/>{requestAgeLabel(r.created_at, ageClock)}</span></div></div><p className="mt-2 text-sm text-slate-600">{r.vehicle_type} · {r.quantity} سيارة · {r.governorate} · {r.duration_months} شهر</p><p className="mt-1 text-xs text-slate-500">تاريخ النشر: {new Date(r.created_at).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'})}</p><p className="mt-1 text-sm text-slate-500">{r.with_driver ? 'مطلوب بسائق' : 'بدون سائق محدد'}</p>{r.details && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{r.details}</p>}{offeredRequestIds.has(r.id) ? <a href={role === 'owner' ? '/workspace/owner/offers' : '/workspace/supplier/offers'} className="mt-4 me-2 inline-flex min-h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-extrabold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-100"><CheckCircle2 size={16}/> متابعة حالة الطلب</a> : null}{canOffer && (role !== 'supplier' || !offeredRequestIds.has(r.id)) && <button onClick={() => setOfferRequest(offerRequest === r.id ? null : r.id)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white"><FileText size={16}/>{offerRequest === r.id ? 'إغلاق نموذج العرض' : 'تقديم عرض للشركة'}</button>}{!canOffer&&<div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"><p className="font-bold text-amber-900">لا توجد سيارة مطابقة في {role==='owner'?'سياراتك':'أسطولك'} حاليًا</p><p className="mt-1 text-sm leading-6 text-amber-800">{rentalRequestEligibilityMessage(vehicles,r,role)}</p><p className="mt-2 text-xs text-amber-800">يمكنك مراجعة الطلب، وسيظل تقديم العرض غير متاح حتى تتوفر سيارة مستوفية للشروط.</p></div>}{offerRequest === r.id && canOffer && <form data-draft-key={`workspace:${user?.id}:${organization?.id}:${path}:offer:${r.id}`} onInput={persistWorkspaceDraft} onChange={persistWorkspaceDraft} onSubmit={(event) => void saveOffer(event,r.id)} className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2"><label className="text-sm font-bold">السعر الشهري بالجنيه *<input name="monthly_price_egp" type="number" min={0} step="0.01" required className={fieldClass}/></label><label className="text-sm font-bold">السعر السنوي (اختياري)<input name="yearly_price_egp" type="number" min={0} step="0.01" className={fieldClass}/></label><label className="text-sm font-bold">عدد السيارات التي تعرضها *<input name="vehicle_count" type="number" min={1} max={eligibleVehicles.length || 1} defaultValue={Math.min(r.quantity, eligibleVehicles.length || 1)} required className={fieldClass}/></label><label className="text-sm font-bold sm:col-span-2">رسالة توضيحية<textarea name="message" rows={2} maxLength={2000} className={fieldClass} placeholder="وضح تفاصيل العرض وشروطه"/></label><button disabled={saving} className={primaryClass+" sm:col-span-2"}>{saving ? 'جارٍ إرسال العرض...' : 'إرسال العرض'}</button></form>}</article>})}{requests.length===0 && <p className="rounded-2xl border bg-white p-6 text-slate-600">لا توجد طلبات مفتوحة حاليًا.</p>}</div></> : <><section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><span className="text-xs font-extrabold tracking-wide text-blue-700">{role === 'supplier' ? 'إدارة الأسطول' : 'إدارة سياراتك'}</span><div className="flex flex-wrap items-center gap-3"><h2 className="mt-1 text-xl font-black text-slate-950">سياراتك المسجلة</h2><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-extrabold text-blue-800">{vehicles.length.toLocaleString('ar-EG')} سيارة</span></div><p className="mt-2 text-sm leading-6 text-slate-500">{role === 'owner' ? 'راجع بيانات كل سيارة وحالة مراجعتها وتفعيلها، وتابع طلبات التحويل من نفس الصفحة.' : 'تابع سيارات أسطولك وحالات المراجعة والتفعيل، وأدر بيانات كل سيارة من مكان واحد.'}</p></div></div></section>{role === 'supplier' && <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5" aria-label="البحث وتصفية سيارات الأسطول">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-extrabold text-slate-600 lg:col-span-2">ابحث عن سيارة
          <input value={vehicleSearch} onChange={event => setVehicleSearch(event.target.value)} type="search" placeholder="الماركة أو الموديل أو السنة أو المحافظة..." className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"/>
        </label>
        <label className="text-xs font-extrabold text-slate-600">حالة السيارة
          <select value={vehicleStatusFilter} onChange={event => setVehicleStatusFilter(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
            <option value="all">كل الحالات</option><option value="active">معتمدة ونشطة</option><option value="review">قيد مراجعة الإدارة</option><option value="payment">بانتظار الدفع أو المراجعة</option><option value="rejected">تحتاج تعديلًا</option><option value="paused">متوقفة</option>
          </select>
        </label>
        <label className="text-xs font-extrabold text-slate-600">نوع السيارة
          <select value={vehicleTypeFilter} onChange={event => setVehicleTypeFilter(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
            <option value="all">كل الأنواع</option>{Array.from(new Set(vehicles.map(vehicle => vehicle.vehicle_type).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'ar')).map(type=><option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="text-xs font-extrabold text-slate-600">المحافظة
          <select value={vehicleGovernorateFilter} onChange={event => setVehicleGovernorateFilter(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
            <option value="all">كل المحافظات</option>{Array.from(new Set(vehicles.map(vehicle => vehicle.governorate).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'ar')).map(governorate=><option key={governorate} value={governorate}>{governorate}</option>)}
          </select>
        </label>
        <div className="flex items-end justify-between gap-3 sm:col-span-2 lg:col-span-3"><p className="pb-2 text-sm font-bold text-slate-600">نتائج البحث: <span className="text-blue-800">{displayedVehicles.length.toLocaleString('ar-EG')}</span> من {vehicles.length.toLocaleString('ar-EG')} سيارة</p><button type="button" onClick={() => { setVehicleSearch(''); setVehicleStatusFilter('all'); setVehicleTypeFilter('all'); setVehicleGovernorateFilter('all') }} className="min-h-10 rounded-xl border border-slate-200 px-4 text-xs font-extrabold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800">مسح الفلاتر</button></div>
      </div>
    </section>}
    {role === 'supplier' && <section className="mt-4" aria-label="مجموعات سيارات الأسطول حسب الحالة">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-black text-slate-900">حالة أسطولك في لمحة</h3><p className="mt-1 text-xs text-slate-500">اختر مجموعة للانتقال مباشرة إلى السيارات المرتبطة بها.</p></div><button type="button" onClick={() => { setVehicleSearch(''); setVehicleStatusFilter('action'); setVehicleTypeFilter('all'); setVehicleGovernorateFilter('all') }} disabled={supplierVehicleBuckets[0]?.count === 0} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50">⚡ مراجعة المطلوب إجراءه ({(supplierVehicleBuckets[0]?.count || 0).toLocaleString('ar-EG')})</button></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{supplierVehicleBuckets.map(bucket => <button key={bucket.key} type="button" onClick={() => setVehicleStatusFilter(bucket.key)} className={`rounded-2xl border p-4 text-right transition hover:-translate-y-0.5 hover:shadow-md ${bucket.tone} ${vehicleStatusFilter === bucket.key ? 'ring-2 ring-blue-500 ring-offset-2' : ''}`}><span className="flex items-center justify-between gap-2"><span className="text-sm font-black">{bucket.title}</span><span className="grid h-8 min-w-8 place-items-center rounded-lg bg-white/80 px-2 text-sm font-black tabular-nums">{bucket.count.toLocaleString('ar-EG')}</span></span><span className="mt-2 block text-xs leading-5 opacity-80">{bucket.description}</span><span className="mt-3 inline-flex text-xs font-extrabold underline underline-offset-4">عرض السيارات</span></button>)}</div>
    </section>}
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{displayedVehicles.map(v=><article key={v.id} className="group relative overflow-hidden rounded-[1.5rem] border border-orange-200/90 bg-white shadow-[0_12px_34px_rgba(15,40,90,0.10)] ring-1 ring-blue-100/80 transition duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-[0_20px_48px_rgba(15,40,90,0.16)]"><div className="h-1.5 w-full bg-gradient-to-l from-orange-400 via-orange-300 to-blue-700"/><div className="relative grid grid-cols-2 gap-1 border-b border-blue-100 bg-slate-100">{(v.images || []).slice(0,4).map((image,index)=><img key={image.url} src={image.url} alt={image.alt_text || (v.make+' '+v.model)} className={index===0 && (v.images?.length || 0)===1 ? 'col-span-2 h-44 w-full object-cover' : 'h-28 w-full object-cover'}/>)}{(!v.images || v.images.length===0) && <div className="col-span-2 grid h-32 place-items-center text-sm text-slate-400"><ImagePlus size={24}/><span>لا توجد صور متاحة</span></div>}</div><div className="p-4 sm:p-5"><h3 className="text-lg font-black tracking-tight text-slate-950">{v.make} {v.model} · {v.model_year}</h3><p className="mt-2 text-sm text-slate-600">{v.vehicle_type} · {v.governorate}</p><p className="mt-1 text-xs font-semibold text-slate-500">انتهاء الرخصة: {v.license_expiry_date ? new Date(v.license_expiry_date+'T00:00:00').toLocaleDateString('ar-EG') : 'غير مسجل'}</p><p className="mt-1 text-xs font-semibold text-slate-500">انتهاء تسجيل المنصة: {v.registration_expires_at ? new Date(v.registration_expires_at).toLocaleDateString('ar-EG') : 'بانتظار التفعيل'}</p><p className="mt-3 text-sm font-bold text-blue-800">{Number(v.monthly_price_egp).toLocaleString('ar-EG')} جنيه / شهر</p>{role === 'owner' && <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><span className="block text-[11px] font-semibold text-slate-500">محادثات الشركات</span><strong className="mt-1 block text-xl font-black text-blue-800">{(vehicleEngagement[v.id]?.conversations || 0).toLocaleString('ar-EG')}</strong></div><div className="rounded-xl border border-slate-100 bg-slate-50 p-3"><span className="block text-[11px] font-semibold text-slate-500">عروض مباشرة</span><strong className="mt-1 block text-xl font-black text-emerald-700">{(vehicleEngagement[v.id]?.directOffers || 0).toLocaleString('ar-EG')}</strong></div></div>}{(role === 'owner' || role === 'supplier') && <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">حالة الإعلان: {vehiclePromotionStats[v.id]?.active ? (vehiclePromotionStats[v.id].placementType === 'premium' ? 'إعلان مميز نشط' : 'إعلان عادي نشط') : vehiclePromotionStats[v.id] ? vehiclePromotionStats[v.id].status === 'pending' ? 'قيد المراجعة' : vehiclePromotionStats[v.id].status === 'expired' ? 'انتهت الباقة' : vehiclePromotionStats[v.id].status === 'rejected' ? 'مرفوض' : vehiclePromotionStats[v.id].status === 'cancelled' ? 'ملغي' : vehiclePromotionStats[v.id].status === 'approved' ? 'معتمد لكنه غير نشط حاليًا' : 'غير نشط' : 'لا يوجد إعلان نشط'}{vehiclePromotionStats[v.id]?.active && vehiclePromotionStats[v.id]?.planName && <span> · {vehiclePromotionStats[v.id].planName}</span>}{vehiclePromotionStats[v.id]?.active && vehiclePromotionStats[v.id]?.endsAt && <span className="block mt-1 text-emerald-700">تاريخ انتهاء الإعلان: {new Date(vehiclePromotionStats[v.id].endsAt ?? Date.now()).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}</span>}</div>}<p className="mt-3 text-xs text-slate-500">حالة السيارة: {v.review_status === 'pending_payment' ? 'بانتظار تأكيد الدفع' : v.review_status === 'pending_review' ? 'قيد مراجعة الإدارة' : v.review_status === 'approved' ? 'معتمدة' : v.review_status === 'rejected' ? 'تحتاج تعديلًا' : 'متوقفة'} · الدفع: {v.payment_status === 'verified' ? 'نشط' : v.payment_status === 'pending' ? 'معلّق' : v.payment_status}</p>{(role === 'owner' || role === 'supplier') && v.payment_status === 'verified' && <span className="mt-3 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">نشط</span>}{(role === 'owner' || role === 'supplier') && paymentSubmissions[v.id] === 'pending' && <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm font-bold text-sky-800">تم إرسال بيانات التحويل أو التجديد بنجاح، وحاليًا في انتظار مراجعة الإدارة.</p>}</div>{(role === 'owner' || role === 'supplier') && v.review_status === 'approved' && v.payment_status === 'verified' && (vehiclePromotionStats[v.id]?.active ? <button type="button" onClick={() => setActivePromotionNoticeVehicle(v)} className="mx-5 mb-4 flex min-h-12 w-[calc(100%-2.5rem)] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-gradient-to-l from-emerald-50 to-white px-4 text-sm font-extrabold text-emerald-800 shadow-sm transition hover:border-emerald-300 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-emerald-100"><CheckCircle2 size={18}/> الإعلان نشط حاليًا <span className="text-emerald-500">·</span> عرض التفاصيل</button> : <a href="/workspace/advertising-plans" style={{ background: 'linear-gradient(110deg, #082b50 0%, #075b91 58%, #0786b5 100%)', color: '#ffffff', borderColor: '#f59e0b', boxShadow: '0 10px 24px rgba(7, 91, 145, .28), inset 0 1px 0 rgba(255,255,255,.18)' }} className="mx-5 mb-4 flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-4 text-sm font-extrabold !text-white shadow-md transition hover:-translate-y-0.5 hover:brightness-110 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-orange-200"><Megaphone size={18} className="shrink-0 text-white"/> <span className="!text-white">{vehiclePromotionStats[v.id]?.endsAt && new Date(vehiclePromotionStats[v.id].endsAt as string).getTime() <= Date.now() ? 'ترويج السيارة مرة أخرى' : 'ترويج السيارة'}</span> <span className="text-blue-100">·</span> <span className="!text-white">استكشف باقات الإعلانات</span></a>)}{(role === 'supplier' || role === 'owner') && <div className="mx-5 mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3"><button type="button" onClick={() => setExpandedVehicleTimeline(expandedVehicleTimeline === v.id ? null : v.id)} className="flex min-h-10 w-full items-center justify-between gap-2 text-sm font-extrabold text-slate-800"><span className="inline-flex items-center gap-2"><Clock3 size={16}/> سجل مراجعة السيارة ({(vehicleReviewEvents[v.id] || []).length})</span><span>{expandedVehicleTimeline === v.id ? 'إخفاء السجل' : 'عرض السجل'}</span></button>{expandedVehicleTimeline === v.id && <ol className="mt-3 space-y-3 border-r-2 border-blue-200 pr-4">{(vehicleReviewEvents[v.id] || []).map(event => <li key={event.id} className="relative"><span className="absolute -right-[22px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-slate-50"/><p className="text-xs font-extrabold text-slate-800">{event.event_type === 'submitted' ? 'تسجيل وإرسال للمراجعة' : event.event_type === 'approved' ? 'اعتماد الإدارة' : event.event_type === 'rejected' ? 'رفض الإدارة' : event.event_type === 'resubmitted' ? 'إعادة الإرسال بعد التعديل' : event.event_type === 'updated' ? 'تحديث بيانات السيارة' : 'تغيير حالة المراجعة'}</p><p className="mt-1 text-xs leading-5 text-slate-600">{event.summary}</p><time className="mt-1 block text-[11px] text-slate-400">{new Date(event.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</time></li>)}{!(vehicleReviewEvents[v.id] || []).length && <li className="text-xs text-slate-500">لا توجد أحداث مسجلة لهذه السيارة حتى الآن.</li>}</ol>}</div>}{role === 'supplier' && v.review_status === 'rejected' && <div className="mx-5 mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3"><p className="text-sm font-extrabold text-orange-900">السيارة تحتاج إلى تصحيح قبل إعادة مراجعتها.</p>{v.review_note && <div className="mt-2 rounded-lg border border-orange-200/80 bg-white/80 p-3"><p className="text-[11px] font-black text-orange-700">سبب الرفض من الإدارة</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-800">{v.review_note}</p></div>}<button type="button" onClick={() => { setEditingVehicle(v); setEditPhotoFiles([]); setError('') }} className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-extrabold text-white transition hover:bg-orange-700"><Pencil size={16}/> تصحيح البيانات وإعادة الإرسال</button></div>}{role === 'supplier' && v.payment_status !== 'verified' && paymentSubmissions[v.id] !== 'pending' && <button type="button" onClick={() => { const returnTo = role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'; window.location.href = '/payment/checkout?purpose=vehicle_registration&entity_id=' + encodeURIComponent(v.id) + '&return_to=' + encodeURIComponent(returnTo) }} className="mx-5 mb-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-extrabold text-emerald-800 transition hover:bg-emerald-100">{paymentVehicle === v.id ? 'إغلاق استكمال الدفع' : 'استكمال الدفع وتأكيد التحويل'}</button>}{(role === 'owner' || role === 'supplier') && <div className="mx-5 mb-5 grid grid-cols-2 gap-3">
{v.review_status !== 'paused' && <button type="button" onClick={() => { setEditingVehicle(v); setEditPhotoFiles([]); setError('') }} style={{ background: 'linear-gradient(112deg, #082b50 0%, #075b91 58%, #0786b5 100%)', color: '#ffffff', borderColor: '#38bdf8', boxShadow: '0 10px 24px rgba(7, 91, 145, .28), inset 0 1px 0 rgba(255,255,255,.2)' }} className="group/edit relative inline-flex min-h-[54px] w-full min-w-0 items-center justify-center gap-2 overflow-hidden rounded-xl border-2 px-2.5 text-center text-sm font-black leading-tight tracking-normal transition duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-sky-200 active:translate-y-0 sm:min-h-[58px] sm:gap-2.5 sm:rounded-2xl sm:px-3 sm:text-base"><span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-1.5 bg-gradient-to-b from-cyan-200 to-sky-400"/><Pencil size={20} className="relative z-10 text-white"/><span className="relative z-10 !text-white">{role === 'supplier' && v.review_status === 'rejected' ? 'فتح نموذج تعديل السيارة' : 'تعديل بيانات السيارة'}</span><span aria-hidden="true" className="absolute inset-0 -translate-x-full bg-gradient-to-l from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover/edit:translate-x-full"/></button>}
{(v.payment_status !== 'verified' || (role === 'owner' && !!v.registration_expires_at && new Date(v.registration_expires_at).getTime() <= Date.now())) && paymentSubmissions[v.id] !== 'pending' && <button type="button" onClick={() => { const returnTo = role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles'; window.location.href = '/payment/checkout?purpose=vehicle_registration&entity_id=' + encodeURIComponent(v.id) + '&return_to=' + encodeURIComponent(returnTo) }} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-orange-300 bg-gradient-to-b from-orange-50 to-white px-3 text-center text-sm font-extrabold text-blue-900 shadow-sm transition hover:border-orange-400 hover:bg-orange-50 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-orange-100"><RefreshCw size={17}/>{paymentVehicle===v.id ? 'إغلاق نموذج التجديد' : role === 'owner' && v.payment_status === 'verified' ? 'تجديد تسجيل السيارة' : 'تأكيد دفع الرسوم'}</button>}
<button type="button" onClick={() => { setDeleteVehicleTarget(v); setDeleteVehicleReason('') }} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 text-center text-sm font-bold text-rose-700 shadow-sm transition hover:border-rose-300 hover:bg-rose-50 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-rose-100"><Trash2 size={17}/> حذف السيارة</button>
</div>}
{(role === 'owner' || role === 'supplier') && (v.payment_status !== 'verified' || (role === 'owner' && !!v.registration_expires_at && new Date(v.registration_expires_at).getTime() <= Date.now())) && paymentSubmissions[v.id] !== 'pending' && paymentVehicle===v.id && <form data-draft-key={`workspace:${user?.id}:${organization?.id}:${path}:payment:${v.id}`} onInput={persistWorkspaceDraft} onChange={persistWorkspaceDraft} onSubmit={(event)=>void submitTransfer(event,v)} className="mt-4 space-y-3 border-t pt-4"><div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-7"><h4 className="font-extrabold text-slate-900">{role === 'owner' && v.payment_status === 'verified' ? 'جدد تسجيل سيارتك لضمان استمرار ظهورها للشركات' : 'ادفع رسوم تسجيل السيارة الآن'}</h4><p className="mt-1 text-slate-700">رسوم التسجيل: {'150 جنيه شهريًا لكل سيارة.'}</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><div className="rounded-xl border border-white bg-white p-3"><p className="text-xs font-bold text-slate-500">Vodafone Cash</p><p dir="ltr" className="mt-1 text-lg font-black tracking-wide text-slate-900">{paymentDetails.vodafone_cash_number || 'جارٍ تحميل بيانات الدفع...'}</p></div><div className="rounded-xl border border-white bg-white p-3"><p className="text-xs font-bold text-slate-500">InstaPay</p><p dir="ltr" className="mt-1 text-lg font-black tracking-wide text-slate-900">{paymentDetails.instapay_number || 'جارٍ تحميل بيانات الدفع...'}</p></div></div><p className="mt-2 text-xs text-slate-600">حوّل المبلغ أولًا إلى إحدى الوسيلتين، ثم سجّل بيانات العملية لإرسالها إلى الإدارة للمراجعة. المنصة لا تنفّذ التحويل تلقائيًا.</p></div>{role === 'owner' && <label className="block text-sm font-bold">مدة الرسوم بالشهور *<select name="period_months" defaultValue="1" onChange={() => setDiscountPreview(null)} className={fieldClass}><option value="1">شهر واحد — 150 جنيه</option><option value="3">3 شهور — 450 جنيه</option><option value="6">6 شهور — 900 جنيه</option><option value="12">12 شهرًا — 1,800 جنيه</option></select></label>}
<label className="block text-sm font-bold">كود الخصم (اختياري)<div className="mt-2 flex gap-2"><input name="coupon_code" maxLength={60} autoCapitalize="characters" onChange={() => { setDiscountPreview(null); setDiscountFeedback(null) }} className="mt-0 min-h-12 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm uppercase outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" placeholder="أدخل البروموكود"/><button type="button" disabled={discountLoading} onClick={(event) => { const form = event.currentTarget.form; if (form) void previewVehicleDiscount(v, form) }} className="min-h-12 shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-extrabold text-blue-800 disabled:opacity-50">{discountLoading ? 'جارٍ التحقق...' : 'تطبيق'}</button></div></label>{discountFeedback && <p role="status" className={`-mt-2 text-sm font-bold leading-6 ${discountFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-700'}`}>{discountFeedback.text}</p>}
{discountPreview && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm"><p className="font-extrabold text-emerald-900">تم تطبيق كود {discountPreview.code} بنجاح</p><div className="mt-2 flex justify-between text-slate-600"><span>قبل الخصم</span><span>{discountPreview.original.toLocaleString('ar-EG')} جنيه</span></div><div className="mt-1 flex justify-between font-bold text-emerald-800"><span>قيمة الخصم</span><span>−{discountPreview.discount.toLocaleString('ar-EG')} جنيه</span></div><div className="mt-2 flex justify-between border-t border-emerald-200 pt-2 font-black text-slate-900"><span>المبلغ المطلوب تحويله</span><span>{discountPreview.final.toLocaleString('ar-EG')} جنيه</span></div></div>}<label className="block text-sm font-bold">طريقة التحويل *<select name="transfer_method" defaultValue={paymentDetails.instapay_number ? 'instapay' : 'vodafone_cash'} className={fieldClass}><option value="instapay" disabled={!paymentDetails.instapay_number}>InstaPay</option><option value="vodafone_cash" disabled={!paymentDetails.vodafone_cash_number}>Vodafone Cash</option></select></label><label className="block text-sm font-bold">رقم العملية *<input name="transfer_reference" required minLength={3} maxLength={100} className={fieldClass} placeholder="أدخل رقم العملية كما يظهر في تطبيق التحويل"/></label><label className="block text-sm font-bold">تاريخ التحويل *<input name="transfer_date" type="date" required max={new Date().toISOString().slice(0,10)} className={fieldClass}/></label><label className="block text-sm font-bold">إثبات التحويل (اختياري)<input name="payment_proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className={fieldClass}/><span className="mt-1 block text-xs font-normal text-slate-500">صورة أو PDF، بحد أقصى 5 ميجابايت. يُتاح الملف لصاحب الطلب ومسؤولي المنصة فقط.</span></label><label className="block text-sm font-bold">الملاحظات<textarea name="transfer_notes" rows={2} maxLength={1000} className={fieldClass} placeholder="ملاحظات إضافية (اختياري)"/></label><button disabled={saving||(!paymentDetails.instapay_number&&!paymentDetails.vodafone_cash_number)} className={primaryClass+" w-full"}>{saving ? 'جارٍ الإرسال...' : 'تسجيل السيارة'}</button></form>}</article>)}{displayedVehicles.length===0 && <p className="rounded-2xl border border-dashed bg-white p-6 text-center text-sm text-slate-600">{vehicles.length===0 ? "لم تسجل سيارات بعد. ابدأ بإضافة أول سيارة." : "لا توجد سيارات تطابق معايير البحث الحالية. جرّب تغيير الفلاتر أو مسحها."}</p>}</div></>}
    {activePromotionNoticeVehicle && (role === 'owner' || role === 'supplier') && (() => { const promotion = vehiclePromotionStats[activePromotionNoticeVehicle.id]; if (!promotion?.active) return null; const dateOptions: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }; const promotionType = promotion.planName || (promotion.placementType === 'premium' ? 'الإعلان المميز' : 'الإعلان العادي'); return <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setActivePromotionNoticeVehicle(null) }}><section role="dialog" aria-modal="true" aria-labelledby="active-promotion-title" className="w-full max-w-lg overflow-hidden rounded-[2rem] border border-emerald-100 bg-white shadow-[0_25px_90px_rgba(2,20,45,.35)]"><div className="relative overflow-hidden bg-gradient-to-l from-[#063b35] via-[#087b69] to-[#0c9b83] px-6 py-7 text-white"><div className="pointer-events-none absolute -left-10 -top-16 h-44 w-44 rounded-full border-[18px] border-white/10"/><div className="relative flex items-start justify-between gap-3"><div><span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-extrabold"><CheckCircle2 size={15}/> إعلان نشط</span><h2 id="active-promotion-title" className="mt-3 text-xl font-black sm:text-2xl">إعلان سيارتك يعمل حاليًا</h2><p className="mt-2 text-sm leading-6 text-emerald-50">سيارتك مستفيدة من الظهور الإعلاني، ولا تحتاج إلى شراء إعلان آخر الآن.</p></div><button type="button" onClick={() => setActivePromotionNoticeVehicle(null)} aria-label="إغلاق" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20"><X size={19}/></button></div></div><div className="space-y-4 p-5 sm:p-6"><div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">السيارة</p><p className="mt-1 text-base font-black text-slate-900">{activePromotionNoticeVehicle.make} {activePromotionNoticeVehicle.model} · {activePromotionNoticeVehicle.model_year}</p></div><div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4"><p className="text-xs font-bold text-emerald-800">نوع الإعلان / الباقة</p><p className="mt-1 text-lg font-black text-emerald-950">{promotionType}</p><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl border border-white bg-white p-3"><p className="text-[11px] font-bold text-slate-500">تاريخ بداية الإعلان</p><p className="mt-1 text-sm font-extrabold text-slate-900">{promotion.startsAt ? new Date(promotion.startsAt).toLocaleDateString('ar-EG', dateOptions) : 'غير متاح'}</p></div><div className="rounded-xl border border-white bg-white p-3"><p className="text-[11px] font-bold text-slate-500">تاريخ انتهاء الإعلان</p><p className="mt-1 text-sm font-extrabold text-emerald-800">{promotion.endsAt ? new Date(promotion.endsAt).toLocaleDateString('ar-EG', dateOptions) : 'مفتوح'}</p></div></div></div><div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-950"><p className="font-extrabold">التجديد متاح بعد انتهاء الإعلان الحالي</p><p className="mt-1 text-blue-800">يمكنك اختيار باقة جديدة أو تجديد الإعلان بعد انتهاء المدة الحالية، دون تداخل بين فترات الإعلانات.</p></div><button type="button" onClick={() => setActivePromotionNoticeVehicle(null)} className="min-h-12 w-full rounded-xl bg-slate-900 px-5 text-sm font-extrabold text-white transition hover:bg-slate-800">حسنًا، فهمت</button></div></section></div> })()}
    {editingVehicle && (role === 'owner' || role === 'supplier') && <div className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !saving) { setEditingVehicle(null); setEditPhotoFiles([]) } }}><section role="dialog" aria-modal="true" aria-labelledby="edit-vehicle-title" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"><div className="flex items-start justify-between gap-3"><div><span className="text-xs font-black text-blue-700">إدارة بيانات السيارة</span><h2 id="edit-vehicle-title" className="mt-1 text-xl font-black text-slate-950">تعديل {editingVehicle.make} {editingVehicle.model}</h2><p className="mt-2 text-sm leading-6 text-slate-500">عند تعديل سيارة معتمدة، ستُرسل التعديلات للمراجعة وتُخفى السيارة مؤقتًا من الكتالوج حتى اعتمادها.</p></div><button type="button" disabled={saving} onClick={() => { setEditingVehicle(null); setEditPhotoFiles([]) }} aria-label="إغلاق" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-500"><X size={18}/></button></div><form data-draft-key={`workspace:${user?.id}:${organization?.id}:${path}:edit:${editingVehicle.id}`} onInput={persistWorkspaceDraft} onChange={persistWorkspaceDraft} onSubmit={event => void saveVehicleEdits(event)} className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-sm font-bold">الماركة *<input name="make" required maxLength={80} defaultValue={editingVehicle.make} className={fieldClass}/></label><label className="text-sm font-bold">الموديل *<input name="model" required maxLength={100} defaultValue={editingVehicle.model} className={fieldClass}/></label><label className="text-sm font-bold">سنة الصنع *<input name="model_year" type="number" min={1990} max={2100} required defaultValue={editingVehicle.model_year} className={fieldClass}/></label><label className="text-sm font-bold">نوع السيارة *<select name="vehicle_type" required defaultValue={editingVehicle.vehicle_type} className={fieldClass}>{!vehicleTypes.includes(editingVehicle.vehicle_type) && <option value={editingVehicle.vehicle_type}>{editingVehicle.vehicle_type}</option>}{vehicleTypes.map(type=><option key={type} value={type}>{type}</option>)}</select></label><label className="text-sm font-bold">المحافظة *<select name="governorate" required defaultValue={editingVehicle.governorate} className={fieldClass}>{!governorates.includes(editingVehicle.governorate) && <option value={editingVehicle.governorate}>{editingVehicle.governorate}</option>}{governorates.map(gov=><option key={gov} value={gov}>{gov}</option>)}</select></label><label className="text-sm font-bold">العنوان التفصيلي *<input name="address" required maxLength={300} defaultValue={editingVehicle.address || ''} className={fieldClass}/></label><label className="text-sm font-bold">انتهاء الرخصة *<input name="license_expiry_date" type="date" required defaultValue={editingVehicle.license_expiry_date || ''} className={fieldClass}/></label><label className="text-sm font-bold">عدد المقاعد *<input name="seats" type="number" min={2} max={60} required defaultValue={editingVehicle.seats || 5} className={fieldClass}/></label><label className="text-sm font-bold">السعر الشهري (جنيه) *<input name="monthly_price_egp" type="number" min={0} step="0.01" required defaultValue={editingVehicle.monthly_price_egp} className={fieldClass}/></label><label className="text-sm font-bold">السعر السنوي (اختياري)<input name="yearly_price_egp" type="number" min={0} step="0.01" defaultValue={editingVehicle.yearly_price_egp ?? ''} className={fieldClass}/></label><label className="text-sm font-bold">ناقل الحركة<select name="transmission" defaultValue={editingVehicle.transmission || 'automatic'} className={fieldClass}><option value="automatic">أوتوماتيك</option><option value="manual">مانيوال</option></select></label><div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-3 text-sm"><label className="flex items-center gap-2"><input name="with_driver" type="checkbox" defaultChecked={!!editingVehicle.with_driver}/> بسائق</label><label className="flex items-center gap-2"><input name="has_gps" type="checkbox" defaultChecked={!!editingVehicle.has_gps}/> GPS</label></div><label className="text-sm font-bold sm:col-span-2">ملاحظات<textarea name="notes" rows={3} maxLength={2000} defaultValue={editingVehicle.notes || ''} className={fieldClass}/></label><label className="text-sm font-bold sm:col-span-2">إضافة صور جديدة (اختياري)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => setEditPhotoFiles(Array.from(event.target.files || []))} className={fieldClass}/><span className="mt-1 block text-xs font-normal text-slate-500">الصور الحالية ستظل محفوظة. يمكنك إضافة صور حتى إجمالي 8 صور. المختار الآن: {editPhotoFiles.length}</span></label><div className="flex flex-wrap gap-3 sm:col-span-2"><button type="submit" disabled={saving} className={primaryClass+" flex-1"}>{saving ? 'جارٍ حفظ التعديلات...' : 'حفظ التعديلات وإرسالها للمراجعة'}</button><button type="button" disabled={saving} onClick={() => { setEditingVehicle(null); setEditPhotoFiles([]) }} className="min-h-12 rounded-xl border border-slate-200 px-5 font-bold text-slate-700">إلغاء</button></div></form></section></div>}
    {deleteVehicleTarget && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !deletingVehicle) setDeleteVehicleTarget(null) }}><section role="dialog" aria-modal="true" aria-labelledby="delete-vehicle-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600"><Trash2 size={26}/></div><h2 id="delete-vehicle-title" className="mt-4 text-center text-xl font-black text-slate-900">حذف السيارة من حسابك</h2><p className="mt-2 text-center text-sm leading-6 text-slate-600">أخبرنا بسبب حذف <strong>{deleteVehicleTarget.make} {deleteVehicleTarget.model} · {deleteVehicleTarget.model_year}</strong>، ثم أكد العملية.</p><div className="mt-5 space-y-2">{[{value:'تم تأجير السيارة أو لم تعد متاحة',label:'تم تأجير السيارة أو لم تعد متاحة'},{value:'لم أعد أرغب في عرض السيارة على المنصة',label:'لم أعد أرغب في عرض السيارة على المنصة'},{value:'بيانات السيارة أو السعر غير صحيحة',label:'أحتاج إلى تعديل بيانات السيارة أو السعر'},{value:'سأستبدل السيارة بسيارة أخرى',label:'سأستبدل السيارة بسيارة أخرى'},{value:'تجربة المنصة فقط',label:'كانت السيارة مضافة بغرض التجربة'},{value:'سبب آخر',label:'سبب آخر'}].map(option=><label key={option.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm font-semibold transition ${deleteVehicleReason===option.value?'border-blue-500 bg-blue-50 text-blue-900':'border-slate-200 hover:border-slate-300'}`}><input type="radio" name="delete_vehicle_reason" value={option.value} checked={deleteVehicleReason===option.value} onChange={()=>setDeleteVehicleReason(option.value)} className="h-4 w-4 accent-blue-700"/><span>{option.label}</span></label>)}</div><div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">تنبيه: حذف السيارة سيزيلها من قائمة سياراتك، ويحذف الصور وبيانات الدفع المرتبطة بها. لا يمكن التراجع عن هذه العملية.</div><div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2"><button type="button" disabled={deletingVehicle} onClick={()=>setDeleteVehicleTarget(null)} className="min-h-12 rounded-xl border border-slate-200 px-4 font-bold text-slate-700 disabled:opacity-50">إلغاء</button><button type="button" disabled={!deleteVehicleReason||deletingVehicle} onClick={()=>void deleteVehicle()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50">{deletingVehicle?'جارٍ حذف السيارة...':<><Trash2 size={17}/> تأكيد الحذف النهائي</>}</button></div></section></div>}
    {showOwnerWelcome && role === 'owner' && <div className="fixed inset-0 z-[145] flex items-center justify-center overflow-y-auto bg-slate-950/75 px-3 py-4 backdrop-blur-md sm:p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowOwnerWelcome(false) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="owner-welcome-title" className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-sky-200/70 bg-white shadow-[0_20px_60px_rgba(2,12,38,0.38)] sm:rounded-3xl">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-orange-400 via-sky-500 to-blue-700"/>
        <button type="button" aria-label="إغلاق" onClick={() => setShowOwnerWelcome(false)} className="absolute left-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full border border-white/30 bg-white/95 text-slate-600 shadow-sm transition hover:bg-slate-100 sm:left-4 sm:top-4 sm:h-9 sm:w-9"><X size={18}/></button>
        <div className="bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 px-4 pb-4 pt-7 text-center text-white sm:px-7 sm:pb-5 sm:pt-8">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-white/20 bg-white/10 text-sky-200 shadow-lg shadow-blue-950/30"><CarFront size={24}/></div>
          <p className="mt-2 text-[10px] font-black tracking-[.18em] text-sky-200">MY CAR · عربيتي</p>
          <h2 id="owner-welcome-title" className="mt-1.5 text-lg font-black leading-snug sm:text-2xl">أهلًا بك في مجتمع ملاك السيارات</h2>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-blue-100 sm:text-sm sm:leading-6">حسابك هو بوابتك لعرض سيارتك أمام الشركات الباحثة عن حلول تأجير شهرية وسنوية، وإدارة فرصك من مكان واحد.</p>
        </div>
        <div className="px-4 py-4 sm:px-7 sm:py-5">
          <h3 className="text-sm font-black text-slate-900 sm:text-base">إزاي تستفيد من حسابك؟</h3>
          <div className="mt-3 grid gap-2 sm:mt-4 sm:grid-cols-2 sm:gap-3">
            {[
              'سجّل سياراتك ببيانات وصور وأسعار واضحة لزيادة فرص ظهورها',
              'اعرض سياراتك المعتمدة أمام الشركات وموردي الأساطيل',
              'استقبل عروض وطلبات التأجير وتابع الردود من حسابك',
              'عدّل بيانات السيارة وجدّد التسجيل وتابع حالة المراجعة',
              'تابع مشاهدات سياراتك واهتمام الجهات المختلفة بها',
              'تواصل بأمان مع الأطراف المهتمة من خلال مراسلات المنصة'
            ].map(item => <div key={item} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs font-bold leading-5 text-slate-700 sm:text-sm"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600"/><span>{item}</span></div>)}
          </div>
          <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2.5 text-[11px] leading-5 text-orange-950"><strong>مهم تعرف:</strong> ظهور السيارة واستقبال العروض لا يعني ضمان إتمام التأجير؛ الاتفاق والتعاقد يتمان مباشرة بين المالك والشركة، والمنصة تنظّم التواصل ولا تتولى مدفوعات الإيجار بين الطرفين.</div>
          <a href="/workspace/owner/vehicles/new" className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-sky-600 px-4 py-2.5 text-sm font-black text-white shadow-md shadow-blue-900/15 transition hover:shadow-lg">ابدأ بإضافة سيارتك <ArrowLeft size={18}/></a>
          <p className="mt-2 text-center text-[10px] text-slate-400">يمكنك إغلاق الرسالة في أي وقت.</p>
        </div>
      </section>
    </div>}
    {showSupplierWelcome && role === 'supplier' && <div className="fixed inset-0 z-[146] grid place-items-center overflow-y-auto bg-slate-950/75 p-3 backdrop-blur-md sm:p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowSupplierWelcome(false) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="supplier-welcome-title" className="relative my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-sky-200/70 bg-white shadow-[0_28px_90px_rgba(2,12,38,0.42)] sm:rounded-[2rem]">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-orange-400 via-sky-500 to-blue-700"/>
        <button type="button" aria-label="إغلاق" onClick={() => setShowSupplierWelcome(false)} className="absolute left-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/30 bg-white/95 text-slate-600 shadow-sm transition hover:bg-slate-100"><X size={18}/></button>
        <div className="bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 px-4 pb-4 pt-7 text-center text-white sm:px-9 sm:pb-7 sm:pt-9">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-white/20 bg-white/10 text-sky-200 shadow-lg shadow-blue-950/30 sm:h-16 sm:w-16 sm:rounded-2xl"><Building2 size={24} className="sm:hidden"/><Building2 size={31} className="hidden sm:block"/></div>
          <p className="mt-3 text-[10px] font-black tracking-[.18em] text-sky-200 sm:mt-4 sm:text-xs">MY CAR · عربيتي</p>
          <h2 id="supplier-welcome-title" className="mt-2 text-xl font-black leading-tight sm:text-3xl">أهلًا بك في مساحة مورد الأسطول</h2>
          <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-blue-100 sm:mt-3 sm:text-sm sm:leading-7">أدر أسطولك باحتراف، ووسّع فرص وصول سياراتك إلى الشركات الباحثة عن حلول تأجير طويلة الأجل.</p>
        </div>
        <div className="px-4 py-4 sm:px-9 sm:py-6">
          <h3 className="text-sm font-black text-slate-900 sm:text-base">مميزات حسابك على المنصة</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              'إضافة سيارات الأسطول وإدارة بياناتها وصورها وأسعارها من مكان واحد',
              'متابعة حالة مراجعة كل سيارة ومعرفة أسباب الرفض وإعادة إرسالها بعد التصحيح',
              'استقبال طلبات التأجير من الشركات والموظفين في مساحة موحدة',
              'تقديم عروضك ومتابعة حالتها والردود عليها بسهولة',
              'متابعة أداء الأسطول ومؤشرات المشاهدة والاهتمام بالسيارات',
              'عرض تقارير الأسطول وتصدير بيانات السيارات والعروض لمتابعة نشاطك'
            ].map(item => <div key={item} className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-bold leading-5 text-slate-700 sm:gap-2.5 sm:p-3 sm:text-sm sm:leading-6"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600 sm:hidden"/><CheckCircle2 size={18} className="mt-0.5 hidden shrink-0 text-emerald-600 sm:block"/><span>{item}</span></div>)}
          </div>
          <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2.5 text-[11px] leading-5 text-orange-950 sm:mt-4 sm:px-4 sm:py-3 sm:text-xs sm:leading-6"><strong>معلومة مهمة:</strong> المنصة تنظّم عرض السيارات والتواصل وتبادل العروض، ولا تضمن إتمام التأجير أو تتولى مدفوعات الإيجار بين المورد والشركة.</div>
          <a href="/workspace/supplier/vehicles" className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-sky-600 px-4 py-2 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl sm:mt-5 sm:min-h-13 sm:px-5 sm:text-base">ابدأ بإدارة أسطولك <ArrowLeft size={18}/></a>
          <p className="mt-2 text-center text-[10px] text-slate-400 sm:mt-3 sm:text-xs">ستغلق رسالة الترحيب تلقائيًا خلال 10 ثوانٍ.</p>
        </div>
      </section>
    </div>}
    {showCompanyFreeWelcome && role === 'company' && <div className="fixed inset-0 z-[140] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-md" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowCompanyFreeWelcome(false) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="company-free-welcome-title" className="relative w-full max-w-xl overflow-hidden rounded-[2rem] border border-sky-200/70 bg-white shadow-[0_28px_90px_rgba(2,12,38,0.38)]">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-orange-400 via-sky-500 to-blue-700"/>
        <button type="button" aria-label="إغلاق" onClick={() => setShowCompanyFreeWelcome(false)} className="absolute left-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100"><X size={18}/></button>
        <div className="bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 px-6 pb-7 pt-9 text-center text-white sm:px-9">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-white/20 bg-white/10 text-sky-200 shadow-lg shadow-blue-950/30"><Building2 size={31}/></div>
          <p className="mt-4 text-xs font-black tracking-[.18em] text-sky-200">MY CAR · عربيتي</p>
          <h2 id="company-free-welcome-title" className="mt-2 text-2xl font-black leading-tight sm:text-3xl">أهلًا بك في مساحة شركتك</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-blue-100">ابدأ رحلتك مع My Car مجانًا، واستكشف السيارات وتواصل مع مقدمي الخدمة واطلب احتياجات شركتك.</p>
        </div>
        <div className="px-6 py-6 sm:px-9">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-black text-slate-900">مميزات اشتراكك المجاني</h3>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700">مجاني</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              'تصفح كتالوج السيارات المعتمدة',
              'التواصل مع الملاك وموردي الأساطيل',
              'متابعة الطلبات والعروض والردود',
              'إنشاء 3 طلبات تأجير كل شهر'
            ].map(item => <div key={item} className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-bold leading-6 text-slate-700"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600"/><span>{item}</span></div>)}
          </div>
          <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm leading-6 text-orange-900"><strong>معلومة مهمة:</strong> الباقة المجانية تتيح حساب مالك الشركة فقط، وإضافة المديرين والموظفين متاحة مع الباقات المدفوعة.</div>
          <a href="/workspace/company/subscriptions" className="mt-5 inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-sky-600 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-900/20 transition hover:-translate-y-0.5 hover:shadow-xl">اشترك في باقة الآن <ArrowLeft size={18}/></a>
          <p className="mt-3 text-center text-xs text-slate-400">ستغلق هذه الرسالة تلقائيًا خلال 10 ثوانٍ.</p>
        </div>
      </section>
    </div>}
    {addressPickerOpen && <div className="fixed inset-0 z-[180] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !locationLookupLoading) setAddressPickerOpen(false) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="vehicle-address-title" className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="bg-gradient-to-l from-[#08284c] via-[#0d477d] to-[#087eae] p-5 text-white sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold text-cyan-100">خصوصية عنوانك أولًا</p><h2 id="vehicle-address-title" className="mt-1 text-xl font-black">حدد موقع السيارة</h2></div><button type="button" onClick={() => setAddressPickerOpen(false)} disabled={locationLookupLoading} className="grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-white/10" aria-label="إغلاق"><X size={18}/></button></div><p className="mt-3 text-sm leading-6 text-blue-100">سنحفظ المنطقة والمحافظة فقط، ولن نحفظ إحداثيات موقعك أو عنوانك الدقيق.</p></div>
        <div className="space-y-3 p-5 sm:p-6">
          {addressPickerStep === 'choice' ? <>
            <button type="button" disabled={locationLookupLoading} onClick={() => {
              setAddressPickerError('')
              if (!navigator.geolocation) { setAddressPickerError('ميزة تحديد الموقع غير مدعومة على هذا الجهاز. يمكنك كتابة العنوان يدويًا.'); return }
              setLocationLookupLoading(true)
              navigator.geolocation.getCurrentPosition(async position => {
                try {
                  const url = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=10&accept-language=ar&lat='+encodeURIComponent(String(position.coords.latitude))+'&lon='+encodeURIComponent(String(position.coords.longitude))
                  const response = await fetch(url, { headers: { Accept: 'application/json' } })
                  if (!response.ok) throw new Error('تعذر تحديد المنطقة حاليًا.')
                  const result = await response.json() as { address?: Record<string,string> }
                  const a = result.address || {}
                  const area = a.suburb || a.neighbourhood || a.city_district || a.town || a.village || a.city || a.county
                  const rawGovernorate = a.state || a.region
                  const aliases: Record<string, string> = { 'Alexandria Governorate': 'الإسكندرية', Alexandria: 'الإسكندرية', 'Cairo Governorate': 'القاهرة', Cairo: 'القاهرة', 'Giza Governorate': 'الجيزة', Giza: 'الجيزة', 'Dakahlia Governorate': 'الدقهلية', 'Red Sea Governorate': 'البحر الأحمر', 'Beheira Governorate': 'البحيرة', 'Faiyum Governorate': 'الفيوم', 'Gharbia Governorate': 'الغربية', 'Ismailia Governorate': 'الإسماعيلية', 'Monufia Governorate': 'المنوفية', 'Minya Governorate': 'المنيا', 'Qalyubia Governorate': 'القليوبية', 'New Valley Governorate': 'الوادي الجديد', 'Suez Governorate': 'السويس', 'Aswan Governorate': 'أسوان', 'Asyut Governorate': 'أسيوط', 'Beni Suef Governorate': 'بني سويف', 'Port Said Governorate': 'بورسعيد', 'Damietta Governorate': 'دمياط', 'Sharqia Governorate': 'الشرقية', 'South Sinai Governorate': 'جنوب سيناء', 'Kafr el-Sheikh Governorate': 'كفر الشيخ', 'Matrouh Governorate': 'مطروح', 'Luxor Governorate': 'الأقصر', 'Qena Governorate': 'قنا', 'North Sinai Governorate': 'شمال سيناء', 'Sohag Governorate': 'سوهاج' }
                  const governorate = aliases[rawGovernorate] || rawGovernorate
                  if (!area || !governorate) throw new Error('لم نتمكن من استخراج المنطقة والمحافظة. يمكنك إدخالهما يدويًا.')
                  const addressInput = document.querySelector<HTMLInputElement>('form input[name="address"]')
                  const governorateInput = document.querySelector<HTMLSelectElement>('form select[name="governorate"]')
                  if (addressInput) { addressInput.value = area; addressInput.dispatchEvent(new Event('input', { bubbles: true })) }
                  if (governorateInput) { const option = Array.from(governorateInput.options).find(item => item.value === governorate || item.textContent?.trim() === governorate); if (option) { governorateInput.value = option.value; governorateInput.dispatchEvent(new Event('change', { bubbles: true })) } }
                  setVehicleAddress(area); setAddressPickerOpen(false)
                } catch (caught) { setAddressPickerError(caught instanceof Error ? caught.message : 'تعذر تحديد موقعك. حاول مرة أخرى أو أدخل العنوان يدويًا.') }
                finally { setLocationLookupLoading(false) }
              }, error => {
                setLocationLookupLoading(false)
                setAddressPickerError(error.code === error.PERMISSION_DENIED ? 'لم تسمح بالوصول إلى الموقع. يمكنك تفعيل الإذن أو كتابة العنوان يدويًا.' : 'تعذر قراءة موقع الجهاز. حاول مرة أخرى أو أدخل العنوان يدويًا.')
              }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 })
            }} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-right transition hover:border-blue-400 hover:bg-blue-100 disabled:opacity-60"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-700 text-white"><MapPin size={22}/></span><span className="min-w-0 flex-1"><b className="block text-sm font-black text-blue-950">{locationLookupLoading ? 'جارٍ تحديد المنطقة والمحافظة...' : 'استخدام موقع الجهاز الحالي'}</b><span className="mt-1 block text-xs leading-5 text-blue-800">استخراج المنطقة والمحافظة فقط</span></span>{locationLookupLoading && <RefreshCw className="animate-spin text-blue-700" size={18}/>}</button>
            <button type="button" onClick={() => { setManualArea(''); setManualGovernorate(''); setAddressPickerStep('manual'); setAddressPickerError('') }} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-right transition hover:border-orange-300 hover:bg-orange-50"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-700"><Pencil size={21}/></span><span><b className="block text-sm font-black text-slate-900">كتابة العنوان يدويًا</b><span className="mt-1 block text-xs text-slate-500">اختر المحافظة واكتب المنطقة بنفسك</span></span></button>
          </> : <>
            <label className="block text-sm font-bold text-slate-700">المحافظة *<select value={manualGovernorate} onChange={event => setManualGovernorate(event.target.value)} className={fieldClass}><option value="">اختر المحافظة</option>{governorates.map(g=><option key={g} value={g}>{g}</option>)}</select></label>
            <label className="block text-sm font-bold text-slate-700">المنطقة *<input value={manualArea} onChange={event => setManualArea(event.target.value)} maxLength={140} className={fieldClass} placeholder="مثال: سموحة، مدينة نصر، الشيخ زايد"/></label>
            <div className="flex gap-2"><button type="button" onClick={() => setAddressPickerStep('choice')} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-600">رجوع</button><button type="button" disabled={!manualArea.trim() || !manualGovernorate} onClick={() => { const addressInput = document.querySelector<HTMLInputElement>('form input[name="address"]'); const governorateInput = document.querySelector<HTMLSelectElement>('form select[name="governorate"]'); if (addressInput) { addressInput.value = manualArea.trim(); addressInput.dispatchEvent(new Event('input', { bubbles: true })) } if (governorateInput) { governorateInput.value = manualGovernorate; governorateInput.dispatchEvent(new Event('change', { bubbles: true })) } setVehicleAddress(manualArea.trim()); setAddressPickerOpen(false) }} className="min-h-11 flex-1 rounded-xl bg-orange-500 px-4 text-sm font-black text-white hover:bg-orange-600 disabled:opacity-50">حفظ العنوان</button></div>
          </>}
          {addressPickerError && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold leading-6 text-amber-900">{addressPickerError}</p>}
          <p className="rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">عند اختيار الموقع الحالي، تُرسل الإحداثيات مؤقتًا إلى خدمة خرائط OpenStreetMap لتحويلها إلى اسم المنطقة والمحافظة فقط، ولا تُحفظ الإحداثيات داخل بيانات السيارة.</p>
        </div>
      </section>
    </div>}
    {showVehicleSuccess && <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-md" role="presentation"><section role="alertdialog" aria-modal="true" aria-labelledby="vehicle-success-title" className="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-100 bg-white text-center shadow-2xl"><div className="h-2 bg-gradient-to-l from-emerald-500 via-teal-500 to-blue-600"/><div className="px-6 py-9 sm:px-9"><div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/70"><CheckCircle2 size={42} strokeWidth={2.2}/></div><h2 id="vehicle-success-title" className="mt-6 text-xl font-black leading-8 text-slate-900 sm:text-2xl">تم استلام بيانات السيارة والتحويل بنجاح</h2><p className="mt-3 text-base font-bold leading-7 text-slate-700">طلبك الآن في انتظار مراجعة الإدارة</p><div className="mt-5 grid grid-cols-4 gap-2 text-[10px] font-bold"><div className="rounded-lg bg-emerald-50 p-2 text-emerald-800">✓ بيانات السيارة</div><div className="rounded-lg bg-emerald-50 p-2 text-emerald-800">✓ مراجعة البيانات</div><div className="rounded-lg bg-emerald-50 p-2 text-emerald-800">✓ بيانات الدفع</div><div className="rounded-lg bg-amber-50 p-2 text-amber-800">◷ مراجعة الإدارة</div></div><p className="mt-4 text-sm leading-6 text-slate-600">سيتم التحقق من بيانات السيارة والتحويل قبل اعتماد السيارة وإتاحتها للشركات. يمكنك متابعة حالة الطلب من صفحة سياراتي.</p><button type="button" onClick={()=>window.location.replace(role === 'supplier' ? '/workspace/supplier/vehicles' : '/workspace/owner/vehicles')} className="mt-6 min-h-12 w-full rounded-xl bg-blue-700 px-5 font-extrabold text-white shadow-lg hover:bg-blue-800">الانتقال إلى سياراتي ومتابعة الطلب</button><div className="mt-3 text-xs font-bold text-slate-400">سيتم الانتقال تلقائيًا خلال ثوانٍ...</div></div></section></div>}
    {isVehicleForm && saving && !paymentStageVehicle && <div className="fixed inset-0 z-[250] flex items-center justify-center bg-white/45 px-5 backdrop-blur-[3px]" role="status" aria-live="polite" aria-label="جاري عملية التسجيل، برجاء الانتظار">
      <div className="flex w-full flex-col items-center px-5 py-8 text-center">
        <div className="relative flex h-28 w-56 items-center justify-center">
          <span aria-hidden="true" className="absolute inset-5 rounded-full bg-cyan-300/30 blur-2xl"/>
          <img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="My Car عربيتي" className="relative z-10 max-h-24 w-52 object-contain animate-pulse"/>
        </div>
        <p className="mt-5 text-lg font-black leading-8 text-slate-950"><span className="text-slate-950">جاري عملية التسجيل</span><span className="mx-1 text-[#08aeca]">،</span><span className="text-[#08aeca]">برجاء الانتظار</span></p>
        <div aria-hidden="true" className="mt-6 h-1.5 w-32 overflow-hidden rounded-full bg-slate-200">
          <span className="block h-full w-1/2 rounded-full bg-gradient-to-l from-[#08aeca] to-orange-400 animate-[loading-glide_1.35s_ease-in-out_infinite]"/>
        </div>
      </div>
    </div>}
    <footer className="mt-8 flex flex-wrap gap-4 border-t py-5 text-sm text-slate-500">{role === 'company' && <><a href="/workspace/company/requests" className="hover:text-blue-700">طلبات التأجير</a><a href="/workspace/catalog" className="hover:text-blue-700">السيارات المتاحة</a></>}<span className="inline-flex items-center gap-2"><Building2 size={15}/> مساحة عمل آمنة</span><a href={'/workspace/'+role+'/messages'} className="inline-flex items-center gap-2 hover:text-blue-700"><MessageCircle size={15}/> المراسلات الداخلية</a><span><FileText size={15} className="inline"/> مع My Car، طريقك أسهل للوصول إلى فرص تأجير السيارات المناسبة لأعمالك.</span></footer>
  </div></div></main>
  </>
}
