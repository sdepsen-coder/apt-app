import * as Crypto from 'expo-crypto';

import { AppError, toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';
import { supabase } from '@/lib/supabase';
import { mapPayment, type Payment, type PaymentRow, type PaymentStatus } from '@/types/finance';
import { removeFile, uploadFile } from './storage.service';

const PAYMENT_SELECT = `
  *,
  unit:units!unit_id (block, door_no),
  reporter:profiles!reported_by (full_name),
  charge:dues_charges!dues_charge_id (description)
`;

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

export async function listPayments(
  filter: { status?: PaymentStatus; chargeId?: string } = {},
): Promise<Payment[]> {
  let query = supabase
    .from('payments')
    .select(PAYMENT_SELECT)
    .order('created_at', { ascending: false });
  if (filter.status) query = query.eq('status', filter.status);
  if (filter.chargeId) query = query.eq('dues_charge_id', filter.chargeId);
  const { data, error } = await query.returns<PaymentRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapPayment);
}

export async function getPayment(id: string): Promise<Payment> {
  const { data, error } = await supabase
    .from('payments')
    .select(PAYMENT_SELECT)
    .eq('id', id)
    .maybeSingle<PaymentRow>();
  if (error) fail(error);
  if (!data) throw new AppError('Ödeme kaydı bulunamadı.');
  return mapPayment(data);
}

/** Dekontu yükler, ardından ödeme bildirimini kaydeder. Kayıt başarısız olursa dosya silinir. */
export async function reportPayment(p: {
  unitId: string;
  chargeId: string;
  amount: number;
  paymentDate: string;
  description: string | null;
  file: PickedFile;
  onProgress?: (fraction: number) => void;
}): Promise<string> {
  const paymentId = Crypto.randomUUID();
  const proofPath = await uploadFile({
    bucket: 'payment-proofs',
    recordId: paymentId,
    fileId: Crypto.randomUUID(),
    file: p.file,
    onProgress: p.onProgress,
  });

  const { error } = await supabase.from('payments').insert({
    id: paymentId,
    unit_id: p.unitId,
    dues_charge_id: p.chargeId,
    amount: p.amount,
    payment_date: p.paymentDate,
    method: 'bank_transfer',
    description: p.description,
    proof_url: proofPath,
  });
  if (error) {
    await removeFile('payment-proofs', proofPath);
    fail(error);
  }
  return paymentId;
}

/** Yönetici: onayla / gerekçeyle reddet. Onayda isteğe bağlı makbuz dosyası eklenebilir. */
export async function reviewPayment(p: {
  paymentId: string;
  approve: boolean;
  note: string | null;
  receiptFile?: PickedFile | null;
  onProgress?: (fraction: number) => void;
}): Promise<void> {
  let receiptPath: string | null = null;
  if (p.approve && p.receiptFile) {
    receiptPath = await uploadFile({
      bucket: 'payment-receipts',
      recordId: p.paymentId,
      fileId: Crypto.randomUUID(),
      file: p.receiptFile,
      onProgress: p.onProgress,
    });
  }
  const { error } = await supabase.rpc('review_payment', {
    p_payment_id: p.paymentId,
    p_approve: p.approve,
    p_note: p.note,
    p_receipt_url: receiptPath,
  });
  if (error) {
    if (receiptPath) await removeFile('payment-receipts', receiptPath);
    fail(error);
  }
}
