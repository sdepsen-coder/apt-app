import * as Crypto from 'expo-crypto';

import { AppError, toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';
import { supabase } from '@/lib/supabase';
import {
  mapRequest,
  mapUpdate,
  type MaintenanceCategory,
  type MaintenancePriority,
  type MaintenanceRequest,
  type MaintenanceRequestRow,
  type MaintenanceStatus,
  type MaintenanceUpdate,
  type MaintenanceUpdateRow,
} from '@/types/maintenance';
import { removeFile, uploadFile } from './storage.service';

const REQUEST_SELECT = `
  *,
  unit:units!unit_id (block, door_no),
  creator:profiles!created_by (full_name),
  assignee:profiles!assigned_to (full_name)
`;

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

export async function listRequests(
  filter: { status?: MaintenanceStatus } = {},
): Promise<MaintenanceRequest[]> {
  let q = supabase
    .from('maintenance_requests')
    .select(REQUEST_SELECT)
    .order('created_at', { ascending: false });
  if (filter.status) q = q.eq('status', filter.status);
  const { data, error } = await q.returns<MaintenanceRequestRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapRequest);
}

export async function getRequest(id: string): Promise<MaintenanceRequest> {
  const { data, error } = await supabase
    .from('maintenance_requests')
    .select(REQUEST_SELECT)
    .eq('id', id)
    .maybeSingle<MaintenanceRequestRow>();
  if (error) fail(error);
  if (!data) throw new AppError('Arıza talebi bulunamadı.');
  return mapRequest(data);
}

export async function listUpdates(requestId: string): Promise<MaintenanceUpdate[]> {
  const { data, error } = await supabase
    .from('maintenance_updates')
    .select('*, author:profiles!user_id (full_name)')
    .eq('maintenance_request_id', requestId)
    .order('created_at', { ascending: true })
    .returns<MaintenanceUpdateRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapUpdate);
}

export async function createRequest(p: {
  buildingId: string;
  unitId: string | null;
  createdBy: string;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  file: PickedFile | null;
  onProgress?: (fraction: number) => void;
}): Promise<string> {
  const id = Crypto.randomUUID();
  const photoPath = p.file
    ? await uploadFile({
        bucket: 'maintenance-photos',
        recordId: id,
        fileId: Crypto.randomUUID(),
        file: p.file,
        onProgress: p.onProgress,
      })
    : null;
  const { error } = await supabase.from('maintenance_requests').insert({
    id,
    building_id: p.buildingId,
    unit_id: p.unitId,
    created_by: p.createdBy,
    title: p.title,
    description: p.description,
    category: p.category,
    priority: p.priority,
    photo_url: photoPath,
  });
  if (error) {
    if (photoPath) await removeFile('maintenance-photos', photoPath);
    fail(error);
  }
  return id;
}

export async function addComment(p: {
  requestId: string;
  userId: string;
  message: string | null;
  file: PickedFile | null;
  onProgress?: (fraction: number) => void;
}): Promise<void> {
  const photoPath = p.file
    ? await uploadFile({
        bucket: 'maintenance-photos',
        recordId: p.requestId,
        fileId: Crypto.randomUUID(),
        file: p.file,
        onProgress: p.onProgress,
      })
    : null;
  const { error } = await supabase.from('maintenance_updates').insert({
    maintenance_request_id: p.requestId,
    user_id: p.userId,
    message: p.message,
    photo_url: photoPath,
  });
  if (error) {
    if (photoPath) await removeFile('maintenance-photos', photoPath);
    fail(error);
  }
}

export async function assignRequest(requestId: string, vendorId: string): Promise<void> {
  const { error } = await supabase.rpc('assign_maintenance_request', {
    p_request_id: requestId,
    p_vendor_id: vendorId,
  });
  if (error) fail(error);
}

export async function updateStatus(p: {
  requestId: string;
  status: MaintenanceStatus;
  message: string | null;
  file: PickedFile | null;
  onProgress?: (fraction: number) => void;
}): Promise<void> {
  const photoPath = p.file
    ? await uploadFile({
        bucket: 'maintenance-photos',
        recordId: p.requestId,
        fileId: Crypto.randomUUID(),
        file: p.file,
        onProgress: p.onProgress,
      })
    : null;
  const { error } = await supabase.rpc('update_maintenance_status', {
    p_request_id: p.requestId,
    p_status: p.status,
    p_message: p.message,
    p_photo_url: photoPath,
  });
  if (error) {
    if (photoPath) await removeFile('maintenance-photos', photoPath);
    fail(error);
  }
}
