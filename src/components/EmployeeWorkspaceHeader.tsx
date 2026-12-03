import { CarFront, MessageCircle, RefreshCw } from 'lucide-react'
import AccountNotifications from './AccountNotifications'

type ActivePage = 'home' | 'assistant' | 'requests' | 'messages' | 'account' | 'notifications'
const links = [
 {key:'home',href:'/workspace/employee',label:'الرئيسية'},
 {key:'assistant',href:'/assistant',label:'مساعد My Car'},
 {key:'requests',href:'/workspace/employee/requests',label:'طلباتي والعروض'},
 {key:'messages',href:'/workspace/employee/messages',label:'المراسلات'},
 {key:'account',href:'/workspace/employee/account',label:'بيانات الحساب'},
 {key:'notifications',href:'/workspace/notifications',label:'الإشعارات'}
] as const

export default function EmployeeWorkspaceHeader({active='home'}:{active?:ActivePage}){
 const currentPath = window.location.pathname
 const routeActive = [...links]
  .filter(link => currentPath === link.href || currentPath.startsWith(link.href + '/'))
  .sort((a, b) => b.href.length - a.href.length)[0]
 const resolvedActive = routeActive?.key || active
 return <header dir="rtl" className="mc-owner-persistent-bar mc-unified-platform-header">
  <a href="/workspace/employee" aria-label="My Car عربيتي - مساحة الموظف المستقل" className="mc-owner-bar-brand">
   <span className="mc-owner-bar-mark"><img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="My Car عربيتي" className="h-full w-full object-contain" /></span>
   <span><strong>My Car <span className="text-cyan-300">عربيتي</span></strong><small>مساحة الموظف المستقل</small></span>
  </a>
  <nav aria-label="التنقل داخل مساحة الموظف المستقل" className="mc-owner-main-links">
   {links.map(({key,href,label})=><a key={key} href={href} aria-current={resolvedActive===key?'page':undefined} className={`mc-owner-main-link ${resolvedActive===key?'is-active':''}`}>{label}</a>)}
   {resolvedActive==='home'&&<a href="#new-request" className="mc-owner-main-link mc-employee-nav-cta"><CarFront size={16}/> طلب سيارة</a>}
  </nav>
  <div className="mc-owner-bar-actions">
   <button type="button" aria-label="تحديث الصفحة" title="تحديث الصفحة" onClick={() => window.location.reload()} className="mc-owner-bar-action"><RefreshCw size={18}/><span>تحديث</span></button>
   <a href="/workspace/employee/messages" aria-label="المراسلات" title="المراسلات" className="mc-owner-bar-action"><MessageCircle size={18}/><span>المراسلات</span></a>
   <AccountNotifications/>
  </div>
 </header>
}
