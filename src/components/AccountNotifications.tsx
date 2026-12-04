import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { Bell, CircleUserRound, LogOut, MessageCircle, ChevronDown, X, ExternalLink, CarFront, ClipboardList, FileText, Megaphone, Headset } from 'lucide-react'
import { supabase } from '../lib/supabase'
import PlatformEntryBanner from './PlatformEntryBanner'
import NotificationOnboardingPrompt from './NotificationOnboardingPrompt'
import AssistantFloatingLauncher from './AssistantFloatingLauncher'

function AccountAvatar({ name, size = 'small' }: { name: string; size?: 'small' | 'large' }) {
  const initial = name.trim().charAt(0) || 'ح'
  const dimensions = size === 'large' ? 'h-11 w-11 text-base' : 'h-9 w-9 text-sm'
  return <div aria-label={`حساب ${name}`} className={`grid ${dimensions} shrink-0 place-items-center overflow-hidden rounded-full border-2 border-cyan-300 bg-[#103b67] font-black text-white shadow-[0_0_10px_rgba(34,211,238,.35)]`}>
    {initial}
  </div>
}

type PlatformNotification = {
  id: string
  title: string
  body: string | null
  notification_type: string
  action_url: string | null
  read_at: string | null
  created_at: string
}

export default function AccountNotifications() {
  const [open, setOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [identity, setIdentity] = useState({ name: 'الحساب', email: '', organization: '', role: 'مستخدم', avatarUrl: '' })
  const [notifications, setNotifications] = useState<PlatformNotification[]>([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const [incomingNotification, setIncomingNotification] = useState<PlatformNotification | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [showEntryBanner, setShowEntryBanner] = useState(true)
  const [platformAdmin, setPlatformAdmin] = useState(false)
  const accountButtonRef = useRef<HTMLButtonElement>(null)
  const notificationsButtonRef = useRef<HTMLButtonElement>(null)
  const notificationsPanelRef = useRef<HTMLDivElement>(null)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const [accountMenuPosition, setAccountMenuPosition] = useState({ top: 0, right: 16 })
  const [notificationsPanelPosition, setNotificationsPanelPosition] = useState({ top: 160, right: 16 })
  const unreadCount = notifications.filter(item => !item.read_at).length

  const loadNotifications = useCallback(async () => {
    if (!supabase) return
    setNotificationsLoading(true)
    setNotificationsError('')
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      setNotificationsError('سجّل الدخول لعرض إشعارات حسابك.')
      setNotificationsLoading(false)
      return
    }
    const { data, error } = await supabase
      .from('platform_notifications')
      .select('id,title,body,notification_type,action_url,read_at,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10)
    if (error) {
      setNotificationsError('تعذر تحميل الإشعارات حاليًا. حاول مرة أخرى.')
    } else {
      setNotifications((data || []) as PlatformNotification[])
    }
    setNotificationsLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    async function loadIdentity() {
      if (!supabase) { setAuthChecked(true); return }
      const { data: { user } } = await supabase.auth.getUser()
      if (!active) return
      if (!user) { setAuthenticated(false); setAuthChecked(true); return }
      setAuthenticated(true)
      const { data: adminRecord } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle()
      const isPlatformAdmin = Boolean(adminRecord)
      if (active) { setPlatformAdmin(isPlatformAdmin); setShowEntryBanner(!isPlatformAdmin) }
      const meta = user.user_metadata || {}
      const { data: membership } = await supabase.from('organization_memberships').select('organization_id').eq('user_id', user.id).limit(1).maybeSingle()
      let organization = '', role = meta.organization_type === 'employee' ? 'حساب موظف' : 'مستخدم'
      if (membership?.organization_id) {
        const { data: org } = await supabase.from('organizations').select('name,organization_type').eq('id', membership.organization_id).maybeSingle()
        organization = org?.name || ''
        const type = String(org?.organization_type || '')
        role = type === 'company' ? 'حساب شركة' : type === 'fleet_supplier' ? 'مورد أسطول' : type === 'individual_owner' ? 'مالك سيارة' : type === 'admin' ? 'مدير المنصة' : 'مستخدم'
      }
      if (active) {
        setIdentity({ name: String(meta.full_name || meta.name || user.email?.split('@')[0] || 'الحساب'), email: user.email || '', organization, role, avatarUrl: String(meta.avatar_url || meta.picture || meta.photo_url || '') })
        setAuthChecked(true)
      }
    }
    void loadIdentity()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (notificationsOpen) void loadNotifications()
  }, [notificationsOpen, loadNotifications])

  // The account menu is rendered in a portal, so close it when a pointer lands
  // anywhere outside both the trigger and the menu itself (all account roles).
  useEffect(() => {
    if (!open) return
    function closeAccountMenuOnOutsidePointer(event: PointerEvent) {
      const target = event.target
      if (!(target instanceof Node)) return
      if (accountButtonRef.current?.contains(target) || accountMenuRef.current?.contains(target)) return
      setOpen(false)
    }
    function closeAccountMenuOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeAccountMenuOnOutsidePointer)
    document.addEventListener('keydown', closeAccountMenuOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeAccountMenuOnOutsidePointer)
      document.removeEventListener('keydown', closeAccountMenuOnEscape)
    }
  }, [open])

  // Close the notifications popover whenever the user taps outside its trigger or panel.
  useEffect(() => {
    if (!notificationsOpen) return
    function closeNotificationsOnOutsidePointer(event: PointerEvent) {
      const target = event.target
      if (!(target instanceof Node)) return
      if (notificationsButtonRef.current?.contains(target) || notificationsPanelRef.current?.contains(target)) return
      setNotificationsOpen(false)
    }
    function closeNotificationsOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }
    document.addEventListener('pointerdown', closeNotificationsOnOutsidePointer)
    document.addEventListener('keydown', closeNotificationsOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeNotificationsOnOutsidePointer)
      document.removeEventListener('keydown', closeNotificationsOnEscape)
    }
  }, [notificationsOpen])

  // Load the unread count as soon as the account menu mounts and keep it in sync
  // with database-generated notifications while the user is signed in.
  useEffect(() => {
    if (!supabase) return
    let active = true
    let channel: RealtimeChannel | null = null

    async function connectNotifications() {
      const { data: { user } } = await supabase!.auth.getUser()
      if (!active || !user) return
      void loadNotifications()
      channel = supabase!
        .channel(`account-notifications-${user.id}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'platform_notifications',
          filter: `user_id=eq.${user.id}`
        }, payload => {
          if (!active) return
          const notification = payload.new as PlatformNotification
          setNotifications(items => [notification, ...items.filter(item => item.id !== notification.id)].slice(0, 10))
          setIncomingNotification(notification)
        })
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'platform_notifications',
          filter: `user_id=eq.${user.id}`
        }, payload => {
          if (!active) return
          const updated = payload.new as PlatformNotification
          setNotifications(items => items.map(item => item.id === updated.id ? updated : item))
        })
        .subscribe()
    }

    void connectNotifications()
    return () => {
      active = false
      if (channel) void supabase!.removeChannel(channel)
    }
  }, [loadNotifications])

  async function markAsRead(notification: PlatformNotification) {
    if (!supabase || notification.read_at) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const readAt = new Date().toISOString()
    const { error } = await supabase.from('platform_notifications').update({ read_at: readAt }).eq('id', notification.id).eq('user_id', user.id)
    if (!error) setNotifications(items => items.map(item => item.id === notification.id ? { ...item, read_at: readAt } : item))
  }

  async function openNotification(notification: PlatformNotification) {
    await markAsRead(notification)
    const offerStatusNotice = /تم تحديث حالة عرضك/.test([notification.title, notification.body || ''].join(' '))
    if (offerStatusNotice) {
      let offerId: string | null = null
      if (notification.action_url) {
        try { offerId = new URL(notification.action_url, window.location.origin).searchParams.get('offer') } catch { /* use the role-based fallback */ }
      }
      const offersPath = identity.role === 'مالك سيارة' ? '/workspace/owner/offers' : '/workspace/supplier/offers'
      window.location.href = offerId ? `${offersPath}?offer=${encodeURIComponent(offerId)}` : offersPath
      return
    }
    const notificationText = [notification.title, notification.body || ''].join(' ')
    const employeeApprovedRequestNotice = /تم اعتماد طلب السيارة|تم اعتماد طلبك|اعتماد طلب السيارة|تمت الموافقة على طلب السيارة|تم اعتماد الطلب/.test(notificationText)
      || /employee.*(rental_)?request.*approved|request.*approved/i.test(notification.notification_type)
    if (identity.role === 'حساب موظف' && employeeApprovedRequestNotice) {
      let requestId: string | null = null
      if (notification.action_url) {
        try {
          const target = new URL(notification.action_url, window.location.origin)
          requestId = target.searchParams.get('request') || target.searchParams.get('request_id') || target.searchParams.get('id')
          if (!requestId) {
            const pathId = target.pathname.match(/[0-9a-f]{8}-[0-9a-f-]{27,}/i)?.[0]
            if (pathId) requestId = pathId
          }
        } catch { /* inspect the notification text below */ }
      }
      if (!requestId) requestId = notificationText.match(/[0-9a-f]{8}-[0-9a-f-]{27,}/i)?.[0] || null
      window.location.href = requestId
        ? `/workspace/employee/requests?request=${encodeURIComponent(requestId)}`
        : '/workspace/employee/requests'
      return
    }
    const approvedVehicleNotice = /تم اعتماد سيارتك|اعتماد السيارة|تم اعتماد السيارة/.test([notification.title, notification.body || ''].join(' '))
    if (identity.role === 'مالك سيارة' && approvedVehicleNotice) {
      window.location.href = '/workspace/owner/vehicles'
      return
    }
    if (notification.action_url) window.location.href = notification.action_url
  }

  async function logout() {
    if (!supabase) return
    await supabase.auth.signOut()
    window.location.href = '/?login=1'
  }

  if (!authChecked || !authenticated) return null

  return <><AssistantFloatingLauncher/><NotificationOnboardingPrompt/><div className="relative flex items-center gap-2" dir="rtl">{showEntryBanner && <PlatformEntryBanner/>}
    <button ref={notificationsButtonRef} type="button" aria-label={unreadCount ? `الإشعارات، ${unreadCount} غير مقروءة` : 'فتح الإشعارات'} title="الإشعارات" aria-expanded={notificationsOpen} onClick={() => { const nextOpen = !notificationsOpen; if (nextOpen) { const rect = notificationsButtonRef.current?.getBoundingClientRect(); const panelWidth = Math.min(352, window.innerWidth - 24); const right = rect ? Math.max(12, Math.min(window.innerWidth - rect.right, window.innerWidth - panelWidth - 12)) : 12; const top = rect ? rect.bottom + 10 : 160; setNotificationsPanelPosition({ top, right }); } setNotificationsOpen(nextOpen); setOpen(false) }} className="relative grid h-11 w-11 place-items-center rounded-full border border-sky-200 bg-sky-50 text-sky-800 transition hover:bg-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-300">
      <Bell size={19} />
      {unreadCount > 0 && <span aria-label={`${unreadCount} إشعارات غير مقروءة`} className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-black text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}
    </button>
    {incomingNotification && <div role="status" style={{ backgroundColor: '#ffffff', color: '#0f172a', borderColor: '#bae6fd', colorScheme: 'light' }} className="fixed left-1/2 top-16 z-[120] w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border bg-white p-4 text-right shadow-2xl sm:left-auto sm:right-5 sm:translate-x-0"><div className="flex items-start justify-between gap-3"><div><p style={{ color: '#075985' }} className="text-sm font-black">{incomingNotification.title}</p>{incomingNotification.body && <p style={{ color: '#475569' }} className="mt-1 text-xs leading-6">{incomingNotification.body}</p>}</div><button type="button" aria-label="إغلاق التنبيه" onClick={() => setIncomingNotification(null)} style={{ color: '#64748b' }} className="rounded-lg p-1 hover:bg-slate-100"><X size={16}/></button></div><button type="button" onClick={() => { void openNotification(incomingNotification); setIncomingNotification(null); setNotificationsOpen(true) }} style={{ color: '#0369a1' }} className="mt-3 text-xs font-extrabold">عرض الإشعار</button></div>}
    <button ref={accountButtonRef} type="button" aria-expanded={open} aria-label="تفاصيل الحساب" onClick={() => { const rect = accountButtonRef.current?.getBoundingClientRect(); if (rect) { const mobile = window.innerWidth <= 760; setAccountMenuPosition({ top: Math.max(12, Math.min(mobile ? rect.bottom - 4 : rect.bottom + 8, window.innerHeight - 440)), right: Math.max(12, Math.min(window.innerWidth - rect.right, window.innerWidth - 344)) }); } setOpen(v => !v); setNotificationsOpen(false) }} className="flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-cyan-200 bg-[#071d35] p-0 text-white shadow-[0_0_16px_rgba(34,211,238,.18)] transition hover:border-cyan-300 sm:h-auto sm:w-auto sm:justify-start sm:px-3 sm:py-1.5">
      <AccountAvatar name={identity.name}/>
      <span className="hidden max-w-36 text-right sm:block"><span className="block truncate text-xs font-extrabold">{identity.name}</span><span className="block truncate text-[10px] text-cyan-100">{platformAdmin ? 'مدير المنصة' : identity.organization || identity.role}</span></span><ChevronDown size={14} className="hidden text-cyan-200 sm:block"/>
    </button>
    {notificationsOpen && createPortal(<div style={{ position: 'fixed', top: notificationsPanelPosition.top, right: notificationsPanelPosition.right, width: 'min(22rem, calc(100vw - 1.5rem))', zIndex: 20000 }}><span aria-hidden="true" className="absolute -top-[7px] right-[15px] h-3.5 w-3.5 rotate-45 rounded-[2px] border-l border-t border-slate-200 bg-white"/><div ref={notificationsPanelRef} style={{ maxHeight: 'min(72vh, 38rem)', color: '#0f172a' }} className="mc-notifications-panel relative overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-right !text-slate-800 shadow-[0_18px_48px_rgba(8,30,58,.3)] [&_h3]:!text-slate-900 [&_p]:!text-slate-700 [&_span]:!text-slate-700 [&_button]:!text-slate-800 [&_a]:!text-sky-800">
      <div className="flex items-center justify-between"><h3 className="font-black !text-slate-900">الإشعارات {unreadCount > 0 && <span className="mr-1 text-xs font-bold text-red-600">({unreadCount} جديدة)</span>}</h3><button type="button" aria-label="إغلاق الإشعارات" onClick={() => setNotificationsOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X size={17}/></button></div>
      {notificationsLoading ? <p role="status" className="py-6 text-center text-sm text-slate-500">جارٍ تحميل الإشعارات...</p> : notificationsError ? <div className="py-4"><p role="alert" className="text-sm leading-6 text-red-700">{notificationsError}</p><button type="button" onClick={() => void loadNotifications()} className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-bold">إعادة المحاولة</button></div> : notifications.length === 0 ? <p className="py-6 text-center text-sm leading-6 text-slate-500">لا توجد إشعارات جديدة لحسابك حاليًا.</p> : <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
        {notifications.map(notification => <button key={notification.id} type="button" onClick={() => void openNotification(notification)} className={notification.read_at ? "block w-full rounded-xl border border-slate-100 bg-white p-3 text-right transition hover:border-sky-200 hover:bg-sky-50" : "block w-full rounded-xl border border-sky-100 bg-sky-50/70 p-3 text-right transition hover:border-sky-200 hover:bg-sky-50"}>
          <span className="flex items-start justify-between gap-2"><span className="text-sm font-extrabold !text-slate-900">{notification.title}</span>{!notification.read_at && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="غير مقروء"/>}</span>
          {notification.body && <span className="mt-1 block text-xs leading-5 !text-slate-700">{notification.body}</span>}
          <span className="mt-2 flex items-center justify-between gap-2 text-[10px] !text-slate-500"><span>{new Date(notification.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</span>{notification.action_url && <ExternalLink size={13}/>}</span>
        </button>)}
      </div>}
      <a href="/messages" className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-sky-50 px-3 py-2.5 text-sm font-bold text-sky-800 hover:bg-sky-100"><MessageCircle size={16}/> الانتقال إلى المحادثات</a>
    </div></div>, document.body)}
    {open && createPortal(<div ref={accountMenuRef} style={{ position: 'fixed', top: accountMenuPosition.top, right: accountMenuPosition.right, width: 'min(20rem, calc(100vw - 1.5rem))', zIndex: 9999 }} className="mc-account-menu max-h-[min(80vh,34rem)] overflow-y-auto rounded-2xl border border-sky-200 bg-white text-right text-slate-800 shadow-[0_16px_44px_rgba(15,23,42,.24),0_0_0_1px_rgba(56,139,253,.14)]">
      <div className="mc-account-identity bg-gradient-to-l from-[#071d35] via-[#103b67] to-[#126a9c] p-4 text-white"><div className="flex items-center gap-3"><AccountAvatar name={identity.name} size="large"/><div className="min-w-0"><p className="!text-white truncate text-sm font-black">{identity.name}</p><p className="mt-1 !text-blue-50 truncate text-[11px]">{platformAdmin ? 'مدير المنصة' : identity.role}</p></div></div><p className="mt-3 !text-blue-50 break-all text-[11px]">{identity.email}</p>{identity.organization && <p className="mt-1 !text-cyan-50 truncate text-xs font-bold">{identity.organization}</p>}</div>
      <div className="grid gap-1 p-2">
        <a href={platformAdmin ? '/workspace/admin' : identity.role === 'حساب موظف' ? '/workspace/employee/account' : identity.role === 'مالك سيارة' ? '/workspace/owner/account' : identity.role === 'مورد أسطول' ? '/workspace/supplier/account' : identity.role === 'حساب شركة' ? '/workspace/company/account' : '/workspace'} onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><CircleUserRound size={17}/> {platformAdmin ? 'لوحة الإدارة' : 'بيانات الحساب'} {!platformAdmin && <span className="mr-auto text-xs text-slate-400">تعديل</span>}</a>
        {identity.role === 'مالك سيارة' && <><a href="/workspace/owner/vehicles" onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><CarFront size={17}/> سياراتي</a><a href="/workspace/owner/requests" onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><ClipboardList size={17}/> طلبات الشركات</a><a href="/workspace/owner/offers" onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><FileText size={17}/> متابعة العروض</a><a href="/workspace/advertising-plans" onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><Megaphone size={17}/> باقات الإعلانات</a></>}
        <a href="/workspace/notifications" onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><Bell size={17}/> إعدادات الإشعارات</a>
        <a href="/messages" onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><MessageCircle size={17}/> المحادثات</a>
        <a href={platformAdmin ? '/workspace/admin/support' : '/support'} onClick={()=>setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 hover:bg-sky-50 hover:text-blue-800"><Headset size={17}/> {platformAdmin ? 'إدارة الدعم والتذاكر' : 'مركز الدعم الفني'}</a>
      </div>
      <div className="border-t border-slate-100 p-2"><button onClick={() => void logout()} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-extrabold text-rose-700 hover:bg-rose-50"><LogOut size={17}/> تسجيل الخروج</button></div>
    </div>, document.body)}
  </div></>
}
