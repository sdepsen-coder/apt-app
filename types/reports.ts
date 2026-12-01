import type { MaintenanceStatus } from './maintenance';

type Num = number | string;

export interface CollectionReport {
  periodId: string | null;
  periodStart: string;
  totalCharged: number;
  totalCollected: number;
  /** Anapara üzerinden tahsilat oranı, yüzde (0–100). */
  rate: number;
  unitsTotal: number;
  unitsPaid: number;
  unitsReported: number;
  unitsOverdue: number;
  unitsPending: number;
}
export interface CollectionRow {
  period_id: string | null;
  period_start: string;
  total_charged: Num;
  total_collected: Num;
  collection_rate: Num;
  units_total: number;
  units_paid: number;
  units_reported: number;
  units_overdue: number;
  units_pending: number;
}
export const mapCollection = (r: CollectionRow): CollectionReport => ({
  periodId: r.period_id,
  periodStart: r.period_start,
  totalCharged: Number(r.total_charged),
  totalCollected: Number(r.total_collected),
  rate: Number(r.collection_rate),
  unitsTotal: r.units_total,
  unitsPaid: r.units_paid,
  unitsReported: r.units_reported,
  unitsOverdue: r.units_overdue,
  unitsPending: r.units_pending,
});

export interface UnpaidUnit {
  unitId: string;
  openCount: number;
  remainingTotal: number;
  overdueTotal: number;
  oldestDueDate: string;
}
export interface UnpaidRow {
  unit_id: string;
  open_count: number;
  remaining_total: Num;
  overdue_total: Num;
  oldest_due_date: string;
}
export const mapUnpaid = (r: UnpaidRow): UnpaidUnit => ({
  unitId: r.unit_id,
  openCount: r.open_count,
  remainingTotal: Number(r.remaining_total),
  overdueTotal: Number(r.overdue_total),
  oldestDueDate: r.oldest_due_date,
});

export interface MonthlyIncomeExpense {
  month: number;
  income: number;
  expense: number;
}
export interface IncomeExpenseRow {
  month_no: number;
  income: Num;
  expense: Num;
}
export const mapIncomeExpense = (r: IncomeExpenseRow): MonthlyIncomeExpense => ({
  month: r.month_no,
  income: Number(r.income),
  expense: Number(r.expense),
});

export interface MaintenanceCount {
  status: MaintenanceStatus;
  total: number;
}

export function sumYear(rows: MonthlyIncomeExpense[]) {
  const income = Math.round(rows.reduce((s, r) => s + r.income, 0) * 100) / 100;
  const expense = Math.round(rows.reduce((s, r) => s + r.expense, 0) * 100) / 100;
  return { income, expense, net: Math.round((income - expense) * 100) / 100 };
}

export const MONTH_SHORT = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
];
