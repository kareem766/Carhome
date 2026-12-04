import { useEffect, useRef, useState } from 'react'
import { Bot, Building2, CarFront, ClipboardList, FileText, LogOut, MessageCircle, Plus, Search, UserRound, Users, Wrench, CreditCard, BellRing, Bell } from 'lucide-react'
import PlatformBrand from './PlatformBrand'
import { supabase } from '../lib/supabase'

type Section = 'overview' | 'assistant' | 'team' | 'insights' | 'managed-sourcing' | 'subscriptions' | 'alerts' | 'notifications' | 'requests' | 'new-request' | 'catalog' | 'services' | 'messages' | 'account'

const links = [
  { id: 'assistant', href: '/assistant', label: 'مساعد My Car', icon: Bot },
  { id: 'overview', href: '/workspace/company', label: 'الرئيسية', icon: Building2 },
  { id: 'team', href: '/workspace/company/team', label: 'إدارة موظفي الشركة', icon: Users },
  { id: 'subscriptions', href: '/workspace/company/subscriptions', label: 'اشتراك الشركة والباقات', icon: CreditCard },
  { id: 'alerts', href: '/workspace/company/alerts', label: 'التنبيهات الذكية', icon: BellRing },
  { id: 'insights', href: '/workspace/company/insights', label: 'المؤشرات والتقارير', icon: FileText },
  { id: 'requests', href: '/workspace/company/requests', label: 'طلبات التأجير', icon: ClipboardList },
  { id: 'new-request', href: '/workspace/company/requests/new', label: 'طلب جديد', icon: Plus },
  { id: 'managed-sourcing', href: '/workspace/company/managed-sourcing', label: 'فوّض My Car للبحث', icon: Search },
  { id: 'catalog', href: '/workspace/catalog', label: 'السيارات المتاحة', icon: CarFront },
  { id: 'services', href: '/services', label: 'خدمات السيارات', icon: Wrench },
  { id: 'messages', href: '/messages', label: 'المحادثات', icon: MessageCircle },
  { id: 'account', href: '/workspace/company/account', label: 'الحساب', icon: UserRound },
  { id: 'notifications', href: '/workspace/notifications', label: 'إعدادات الإشعارات', icon: Bell },
]

export default function CompanyPageSidebar({ active, employeeView = false }: { active: Section; employeeView?: boolean }) {
  const visibleLinks = employeeView ? links.filter(link => ['assistant', 'overview', 'requests', 'new-request', 'catalog', 'services', 'messages', 'notifications'].includes(link.id)) : links
  async function signOut() {
    if (!supabase) return
    await supabase.auth.signOut()
    window.location.assign('/')
  }

  const currentPath = window.location.pathname
  const exactMatch = visibleLinks.find(link => link.href === currentPath)
  const nestedMatch = visibleLinks
    .filter(link => link.id !== 'overview' && currentPath.startsWith(link.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]
  const activeRouteLink = exactMatch || nestedMatch
  const renderMobileLink = ({ id, href, label, icon: Icon }: typeof links[number]) => {
    const selected = activeRouteLink ? id === activeRouteLink.id : id === active
    return <a key={id} href={href} aria-current={selected ? 'page' : undefined} className={'mc-company-mobile-link ' + (selected ? 'is-active' : '')}>
      <Icon size={17} />
      <span>{label}</span>
    </a>
  }
  const primaryMobileLinks = visibleLinks.filter(link => ['overview', 'requests', 'new-request', 'catalog', 'messages'].includes(link.id))
  const secondaryMobileLinks = visibleLinks.filter(link => !['overview', 'requests', 'new-request', 'catalog', 'messages'].includes(link.id))
  const activeLinkId = activeRouteLink?.id || active
  const isSecondaryActive = secondaryMobileLinks.some(link => link.id === activeLinkId)
  const [moreOpen, setMoreOpen] = useState(isSecondaryActive)
  const moreMenuRef = useRef<HTMLDetailsElement | null>(null)

  useEffect(() => {
    if (isSecondaryActive) setMoreOpen(true)
  }, [isSecondaryActive])

  useEffect(() => {
    function closeMoreMenu(event: PointerEvent) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreOpen(false)
      }
    }
    function closeMoreMenuOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setMoreOpen(false)
    }
    document.addEventListener('pointerdown', closeMoreMenu)
    document.addEventListener('keydown', closeMoreMenuOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMoreMenu)
      document.removeEventListener('keydown', closeMoreMenuOnEscape)
    }
  }, [])
  return <>
    <aside dir="rtl" className="mc-workspace-sidebar mc-company-shared-sidebar" aria-label="قائمة مساحة العمل">
      <div className="mc-sidebar-brand">
        <PlatformBrand compact />
        <span className="mc-sidebar-tag">مساحة العمل</span>
      </div>
      <nav aria-label="التنقل داخل مساحة العمل" className="mc-sidebar-nav">
        {visibleLinks.map(({ id, href, label, icon: Icon }) => {
          const selected = activeRouteLink ? id === activeRouteLink.id : id === active
          return <a key={id} href={href} aria-current={selected ? 'page' : undefined} className={'mc-sidebar-link ' + (selected ? 'is-active' : '')}>
            <Icon size={19} />
            <span>{label}</span>
          </a>
        })}
        <div className="mc-sidebar-divider" />
        <button type="button" onClick={() => void signOut()} className="mc-sidebar-link mc-sidebar-logout">
          <LogOut size={19} />
          <span>تسجيل الخروج</span>
        </button>
      </nav>
      {!employeeView && <div className="mc-sidebar-promo">
        <CarFront size={27} />
        <strong>كل خدمات السيارات في مكان واحد</strong>
        <p>إدارة أسهل وفرص تشغيل أكثر مع My Car.</p>
        <a href="/workspace/catalog">استكشف الكتالوج ←</a>
      </div>}
    </aside>
    <nav dir="rtl" aria-label="التنقل داخل مساحة الشركة" className="mc-company-mobile-nav">
      {primaryMobileLinks.map(renderMobileLink)}
      <details ref={moreMenuRef} open={moreOpen} className="mc-company-mobile-more">
        <summary aria-label="المزيد من صفحات الشركة" onClick={event => { event.preventDefault(); setMoreOpen(value => !value) }}><span>المزيد</span></summary>
        <div className="mc-company-mobile-more-menu">
          {secondaryMobileLinks.map(renderMobileLink)}
        </div>
      </details>
    </nav>
  </>
}
