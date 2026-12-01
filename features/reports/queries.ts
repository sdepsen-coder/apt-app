import { useQuery } from '@tanstack/react-query';

import * as service from '@/services/reports.service';

export const useCollectionReport = (period: string) =>
  useQuery({
    queryKey: ['reports', 'collection', period],
    queryFn: () => service.getCollectionReport(period),
  });
export const useUnpaidUnits = () =>
  useQuery({ queryKey: ['reports', 'unpaid'], queryFn: service.getUnpaidUnits });
export const useIncomeExpense = (year: number) =>
  useQuery({
    queryKey: ['reports', 'income-expense', year],
    queryFn: () => service.getIncomeExpense(year),
  });
export const useMaintenanceStatus = () =>
  useQuery({ queryKey: ['reports', 'maintenance'], queryFn: service.getMaintenanceStatus });
