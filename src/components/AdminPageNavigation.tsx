import { LayoutDashboard, Palette, CreditCard, Megaphone, BellRing, Wallet, UserPlus, ClipboardCheck, BarChart3, Activity, BriefcaseBusiness, Headset, TicketPercent, Sparkles, Send, Images } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import PlatformEntryBanner from './PlatformEntryBanner'

const groups = [
 { title:'الرئيسية', links:[{href:'/workspace/admin',label:'لوحة التحكم',icon:LayoutDashboard}] },
 { title:'إدارة المنصة', links:[
  {href:'/workspace/admin/vehicle-reviews',label:'مركز المراجعات الموحد',icon:ClipboardCheck},
  {href:'/workspace/admin/automation-review',label:'مركز المراجعة الذكية',icon:Sparkles},
  {href:'/workspace/admin/support',label:'مركز الدعم والتذاكر',icon:Headset},
  {href:'/workspace/admin/managed-sourcing',label:'خدمة البحث نيابة عن الشركات',icon:BriefcaseBusiness},
  {href:'/workspace/admin/managed-sourcing-center',label:'مركز تشغيل التفويضات والنتائج',icon:Send},
  {href:'/workspace/admin/managed-accounts',label:'حسابات المستخدمين',icon:UserPlus},
  {href:'/workspace/admin/communications',label:'الإشعارات والبانرات',icon:BellRing},
  {href:'/workspace/admin/promotional-slides',label:'شريط العروض الترويجية',icon:Images},
  {href:'/workspace/admin/homepage-banners',label:'بانرات الصفحة الرئيسية',icon:Images},
  {href:'/workspace/admin/analytics',label:'التقارير والتحليلات',icon:Activity},
  
 ]},
 { title:'الاشتراكات والإعدادات', links:[
  {href:'/workspace/admin/subscription-plans',label:'إدارة الباقات والأسعار',icon:CreditCard},
  {href:'/workspace/admin/discount-codes',label:'أكواد الخصم والبروموكود',icon:TicketPercent},
  {href:'/workspace/admin/advertising-plans',label:'باقات الإعلانات',icon:Megaphone},
  {href:'/workspace/admin/payment-information',label:'معلومات الدفع والتحويل',icon:Wallet},
  {href:'/workspace/admin/platform-settings',label:'هوية المنصة',icon:Palette}
 ]}
]
export default function AdminPageNavigation(){
 const path=window.location.pathname
 const activePath=(href:string) => {
  if (href === '/workspace/admin') return path === href
  if (href === '/workspace/admin/vehicle-reviews') return ['/workspace/admin/vehicle-reviews','/workspace/admin/employee-requests'].includes(path)
  return path === href || path.startsWith(href + '/')
 }
 const [open,setOpen]=useState(false)
 const sidebarRef=useRef<HTMLElement|null>(null)
 useEffect(()=>{
  function closeOnOutsidePointer(event:PointerEvent){
   if(sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) setOpen(false)
  }
  function closeOnEscape(event:KeyboardEvent){
   if(event.key==='Escape') setOpen(false)
  }
  document.addEventListener('pointerdown',closeOnOutsidePointer)
  document.addEventListener('keydown',closeOnEscape)
  return ()=>{
   document.removeEventListener('pointerdown',closeOnOutsidePointer)
   document.removeEventListener('keydown',closeOnEscape)
  }
 },[])
 return <>
  <PlatformEntryBanner/>
  <style>{`@media(min-width:1024px){body{padding-right:276px!important}} .mc-admin-sidebar{scrollbar-width:thin} @media(max-width:1023px){.mc-admin-sidebar{position:relative!important;width:100%!important;height:auto!important;top:auto!important;right:auto!important}.mc-admin-sidebar-inner{display:none}.mc-admin-sidebar[data-open="true"] .mc-admin-sidebar-inner{display:block}.mc-admin-sidebar .mc-admin-mobile-toggle{display:flex!important}} @media(min-width:1024px){.mc-admin-sidebar .mc-admin-mobile-toggle{display:none!important}}`}</style>
  <aside ref={sidebarRef} data-open={open?'true':'false'} className="mc-admin-sidebar fixed right-0 top-0 z-40 flex h-screen w-[256px] flex-col border-l border-slate-200 bg-[#102b47] p-4 text-white shadow-xl">
   <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4"><a href="/workspace/admin" className="flex items-center gap-2"><span className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl bg-white/10 p-1"><img src="https://bxmfykzckjoecvpoqlag.supabase.co/storage/v1/object/public/platform-assets/branding/logo-1792916619080.png" alt="My Car عربيتي" className="h-full w-full object-contain"/></span><span><b className="block text-lg font-black">My Car</b><small className="text-xs text-slate-300">مركز الإدارة</small></span></a><button type="button" className="mc-admin-mobile-toggle hidden rounded-lg border border-white/20 px-3 py-2 text-sm" aria-expanded={open} aria-controls="mc-admin-navigation-links" onClick={()=>setOpen(!open)}>{open?'إغلاق':'القائمة'}</button></div>
   <div id="mc-admin-navigation-links" className="mc-admin-sidebar-inner mt-5 flex-1 space-y-6 overflow-y-auto">{groups.map(group=><section key={group.title}><p className="mb-2 px-3 text-[11px] font-extrabold text-cyan-300">{group.title}</p><div className="space-y-1">{group.links.map(({href,label,icon:Icon})=><a key={href} href={href} aria-current={activePath(href)?'page':undefined} onClick={()=>setOpen(false)} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold transition ${activePath(href)?'bg-cyan-400 text-[#102b47] shadow':'text-slate-200 hover:bg-white/10 hover:text-white'}`}><Icon size={18}/>{label}</a>)}</div></section>)}</div>
   <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-6 text-slate-300"><BarChart3 size={16} className="mb-1 text-cyan-300"/>لوحة متابعة تشغيلية مبنية على بيانات المنصة الفعلية.</div>
  </aside> </>
}
