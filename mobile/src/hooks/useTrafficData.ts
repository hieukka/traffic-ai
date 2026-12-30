import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { trafficApi } from '@/services/endpoints';
import type { CameraPayload, ViolationStatus } from '@/types';

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: trafficApi.getDashboard,
    refetchInterval: 30_000,
  });
}

export function useCameras() {
  return useQuery({
    queryKey: ['cameras'],
    queryFn: trafficApi.getCameras,
  });
}

export function useCreateCamera() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CameraPayload) => trafficApi.createCamera(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cameras'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateCamera() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<CameraPayload> }) =>
      trafficApi.updateCamera(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cameras'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeleteCamera() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => trafficApi.deleteCamera(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cameras'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useViolations(params?: {
  status?: string;
  type?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ['violations', params],
    queryFn: () => trafficApi.getViolations(params),
  });
}

export function useVerifyViolation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
      review_notes,
    }: {
      id: number;
      status: ViolationStatus;
      review_notes?: string;
    }) => trafficApi.verifyViolation(id, status, review_notes),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['violations'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
}

export function useAnalytics(days = 7) {
  return useQuery({
    queryKey: ['analytics', days],
    queryFn: () => trafficApi.getAnalytics(days),
  });
}
