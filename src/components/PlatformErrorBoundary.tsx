import React from 'react'

type Props = { children: React.ReactNode }
type State = { hasError: boolean; diagnosticMessage: string; componentStack: string }

export default class PlatformErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, diagnosticMessage: '', componentStack: '' }

  // Initialize every diagnostic field so the error state satisfies the complete State type.
  static getDerivedStateFromError(): State {
    return { hasError: true, diagnosticMessage: '', componentStack: '' }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Keep diagnostics useful without logging form values, credentials, or user records.
    const diagnosticMessage = String(error?.message || 'Unknown rendering error').slice(0, 600)
    const componentStack = String(info?.componentStack || '').slice(0, 2400)
    this.setState({ diagnosticMessage, componentStack })
    console.error('My Car interface rendering error', { message: diagnosticMessage, componentStack })
  }

  private recover = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <main dir="rtl" className="mc-error-recovery min-h-screen grid place-items-center px-4 py-10">
          <section role="alert" className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="h-1.5 bg-gradient-to-l from-blue-700 via-cyan-500 to-amber-400" />
            <div className="p-7 text-center sm:p-10">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-blue-50 text-blue-800">
                <span aria-hidden="true" className="text-3xl font-black">!</span>
              </span>
              <p className="mt-5 text-xs font-black tracking-wide text-blue-700">MY CAR · عربيتي</p>
              <h1 className="mt-2 text-2xl font-black text-slate-950">واجهتنا واجهت مشكلة غير متوقعة</h1>
              <p className="mt-3 text-sm leading-8 text-slate-600">
                لم يتم تحميل هذه الصفحة بالشكل الصحيح. يمكنك إعادة المحاولة، أو العودة إلى الصفحة الرئيسية ومتابعة استخدام المنصة.
              </p>
              <p className="mt-3 text-xs leading-6 text-slate-400">
                إذا كنت تكتب بيانات في نموذج، فقد تحتاج إلى مراجعتها قبل إعادة الإرسال.
              </p>
              {window.location.pathname.startsWith('/workspace/admin') && this.state.diagnosticMessage && (
                <details className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-right">
                  <summary className="cursor-pointer text-sm font-extrabold text-amber-900">تفاصيل تقنية لتشخيص مشكلة لوحة الإدارة</summary>
                  <p className="mt-3 break-words text-xs leading-6 text-amber-950">{this.state.diagnosticMessage}</p>
                  {this.state.componentStack && <pre dir="ltr" className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white/80 p-3 text-left text-[10px] leading-5 text-slate-700">{this.state.componentStack}</pre>}
                  <p className="mt-2 text-[10px] text-amber-800">لا تتضمن هذه التفاصيل بيانات النماذج أو كلمات المرور.</p>
                </details>
              )}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={this.recover} className="min-h-12 flex-1 rounded-xl bg-blue-800 px-5 font-extrabold text-white transition hover:bg-blue-700">
                  إعادة تحميل الصفحة
                </button>
                <a href="/" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-slate-200 px-5 font-extrabold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50">
                  العودة للرئيسية
                </a>
              </div>
              <a href="/support" className="mt-5 inline-flex text-sm font-bold text-blue-700 underline-offset-4 hover:underline">التواصل مع دعم My Car</a>
            </div>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}
