import type { ReactNode } from 'react'
import { CarFront, MessageCircle, RefreshCw } from 'lucide-react'
import AccountNotifications from './AccountNotifications'
import SupplierNavigation from './SupplierNavigation'

export default function SupplierPageShell({ children }: { children: ReactNode }) {
  return <div dir="rtl" className="mc-supplier-page-shell">
    <div className="mc-supplier-sticky-chrome">
      <header dir="rtl" className="mc-owner-persistent-bar mc-unified-platform-header">
        <a href="/workspace/supplier/vehicles" aria-label="العودة إلى أسطولي - My Car عربيتي" className="mc-owner-bar-brand">
          <span className="mc-owner-bar-mark"><img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="My Car عربيتي" className="h-full w-full object-contain" /></span>
          <span><strong>My Car <span className="text-cyan-300">عربيتي</span></strong><small>مساحة مورد الأسطول</small></span>
        </a>
        <SupplierNavigation/>
        <div className="mc-owner-bar-actions">
          <button type="button" aria-label="تحديث الصفحة" title="تحديث الصفحة" onClick={() => window.location.reload()} className="mc-owner-bar-action"><RefreshCw size={18}/><span>تحديث</span></button>
          <a href="/messages" aria-label="المراسلات" title="المراسلات" className="mc-owner-bar-action"><MessageCircle size={18}/><span>المراسلات</span></a>
          <AccountNotifications/>
        </div>
      </header>
    </div>
    <div className="mc-supplier-page-content">{children}</div>
  </div>
}