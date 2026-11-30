import type { SupabaseClient } from '@supabase/supabase-js'

export type PaymentProofSource =
  | 'company-subscription'
  | 'vehicle-promotion'
  | 'managed-sourcing-request'
  | 'managed-sourcing-subscription'

export async function uploadPaymentProof(
  client: SupabaseClient,
  userId: string,
  source: PaymentProofSource,
  recordId: string,
  file: File
): Promise<{ path: string | null; error: string | null }> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  if (!allowedTypes.includes(file.type)) return { path: null, error: 'نوع الملف غير مدعوم. ارفع JPG أو PNG أو WEBP أو PDF.' }
  if (file.size > 5 * 1024 * 1024) return { path: null, error: 'حجم إثبات الدفع يتجاوز 5 ميجابايت.' }

  const extension = file.type === 'application/pdf' ? 'pdf'
    : file.type === 'image/png' ? 'png'
    : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${userId}/${source}/${recordId}/${crypto.randomUUID()}.${extension}`
  const { error } = await client.storage.from('payment-proofs').upload(path, file, {
    contentType: file.type,
    upsert: false
  })
  return error ? { path: null, error: error.message } : { path, error: null }
}
