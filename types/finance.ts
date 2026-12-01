export type ChargeStatus = 'pending' | 'payment_reported' | 'approved' | 'overdue';
export type ChargeType = 'dues' | 'extra' | 'late_fee';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type PaymentMethod = 'bank_transfer' | 'cash' | 'other';
export type PeriodStatus = 'draft' | 'open' | 'closed';
export type ExpenseCategory =
  | 'electricity'
  | 'water'
  | 'natural_gas'
  | 'elevator'
  | 'cleaning'
  | 'security'
  | 'staff'
  | 'maintenance'
  | 'other';
export type IncomeCategory = 'dues_collection' | 'penalty' | 'rent' | 'other';

export const CHARGE_STATUS_LABELS: Record<ChargeStatus, string> = {
  pending: 'Bekliyor',
  payment_reported: 'Ödeme Bildirildi',
  approved: 'Onaylandı',
  overdue: 'Gecikti',
};
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Onay bekliyor',
  approved: 'Onaylandı',
  rejected: 'Reddedildi',
};
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: 'Havale / EFT',
  cash: 'Nakit',
  other: 'Diğer',
};
export const CHARGE_TYPE_LABELS: Record<ChargeType, string> = {
  dues: 'Aidat',
  extra: 'Ek borç',
  late_fee: 'Gecikme faizi',
};
export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  electricity: 'Elektrik',
  water: 'Su',
  natural_gas: 'Doğalgaz',
  elevator: 'Asansör',
  cleaning: 'Temizlik',
  security: 'Güvenlik',
  staff: 'Personel',
  maintenance: 'Bakım',
  other: 'Diğer',
};
export const INCOME_CATEGORY_LABELS: Record<IncomeCategory, string> = {
  dues_collection: 'Aidat tahsilatı',
  penalty: 'Ceza',
  rent: 'Kira',
  other: 'Diğer gelir',
};

export interface Charge {
  id: string;
  periodId: string | null;
  unitId: string;
  expenseId: string | null;
  chargeType: ChargeType;
  description: string | null;
  amount: number;
  paidAmount: number;
  lateFee: number;
  totalDue: number;
  remaining: number;
  dueDate: string;
  status: ChargeStatus;
  displayStatus: ChargeStatus;
}

export interface DuesPeriod {
  id: string;
  buildingId: string;
  period: string;
  dueDate: string;
  status: PeriodStatus;
}

export interface Payment {
  id: string;
  unitId: string;
  chargeId: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  description: string | null;
  proofPath: string | null;
  status: PaymentStatus;
  reportedBy: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  receiptNo: string | null;
  receiptPath: string | null;
  createdAt: string;
  unit: { block: string | null; doorNo: string } | null;
  reporterName: string | null;
  chargeDescription: string | null;
}

export interface Expense {
  id: string;
  buildingId: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  description: string | null;
  receiptPath: string | null;
  distributedAt: string | null;
}

export interface Income {
  id: string;
  buildingId: string;
  category: IncomeCategory;
  amount: number;
  incomeDate: string;
  description: string | null;
  relatedPaymentId: string | null;
}

// ---- Satır tipleri ve mapper'lar ----------------------------------------------------------

type Num = number | string;

export interface ChargeRow {
  id: string;
  dues_period_id: string | null;
  unit_id: string;
  expense_id: string | null;
  charge_type: ChargeType;
  description: string | null;
  amount: Num;
  paid_amount: Num;
  late_fee: Num;
  total_due: Num;
  remaining_amount: Num;
  due_date: string;
  status: ChargeStatus;
  display_status: ChargeStatus;
}

export interface PeriodRow {
  id: string;
  building_id: string;
  period: string;
  due_date: string;
  status: PeriodStatus;
}

export interface PaymentRow {
  id: string;
  unit_id: string;
  dues_charge_id: string;
  amount: Num;
  payment_date: string;
  method: PaymentMethod;
  description: string | null;
  proof_url: string | null;
  status: PaymentStatus;
  reported_by: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  receipt_no: string | null;
  receipt_url: string | null;
  created_at: string;
  unit?: { block: string | null; door_no: string } | null;
  reporter?: { full_name: string } | null;
  charge?: { description: string | null } | null;
}

export interface ExpenseRow {
  id: string;
  building_id: string;
  category: ExpenseCategory;
  amount: Num;
  expense_date: string;
  description: string | null;
  receipt_url: string | null;
  distributed_at: string | null;
}

export interface IncomeRow {
  id: string;
  building_id: string;
  category: IncomeCategory;
  amount: Num;
  income_date: string;
  description: string | null;
  related_payment_id: string | null;
}

export function mapCharge(r: ChargeRow): Charge {
  return {
    id: r.id,
    periodId: r.dues_period_id,
    unitId: r.unit_id,
    expenseId: r.expense_id,
    chargeType: r.charge_type,
    description: r.description,
    amount: Number(r.amount),
    paidAmount: Number(r.paid_amount),
    lateFee: Number(r.late_fee),
    totalDue: Number(r.total_due),
    remaining: Number(r.remaining_amount),
    dueDate: r.due_date,
    status: r.status,
    displayStatus: r.display_status,
  };
}

export function mapPeriod(r: PeriodRow): DuesPeriod {
  return {
    id: r.id,
    buildingId: r.building_id,
    period: r.period,
    dueDate: r.due_date,
    status: r.status,
  };
}

export function mapPayment(r: PaymentRow): Payment {
  return {
    id: r.id,
    unitId: r.unit_id,
    chargeId: r.dues_charge_id,
    amount: Number(r.amount),
    paymentDate: r.payment_date,
    method: r.method,
    description: r.description,
    proofPath: r.proof_url,
    status: r.status,
    reportedBy: r.reported_by,
    reviewNote: r.review_note,
    reviewedAt: r.reviewed_at,
    receiptNo: r.receipt_no,
    receiptPath: r.receipt_url,
    createdAt: r.created_at,
    unit: r.unit ? { block: r.unit.block, doorNo: r.unit.door_no } : null,
    reporterName: r.reporter?.full_name ?? null,
    chargeDescription: r.charge?.description ?? null,
  };
}

export function mapExpense(r: ExpenseRow): Expense {
  return {
    id: r.id,
    buildingId: r.building_id,
    category: r.category,
    amount: Number(r.amount),
    expenseDate: r.expense_date,
    description: r.description,
    receiptPath: r.receipt_url,
    distributedAt: r.distributed_at,
  };
}

export function mapIncome(r: IncomeRow): Income {
  return {
    id: r.id,
    buildingId: r.building_id,
    category: r.category,
    amount: Number(r.amount),
    incomeDate: r.income_date,
    description: r.description,
    relatedPaymentId: r.related_payment_id,
  };
}
