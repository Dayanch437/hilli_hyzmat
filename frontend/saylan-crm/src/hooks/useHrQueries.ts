import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { dayLabel, labelToIso, monthLabel } from "@/lib/dates";
import {
  AddHrAttendancePayload,
  CreateHrEmployeePayload,
  CreateHrLeaveOrderPayload,
  CreateHrVacancyPayload,
  HrAttendanceResponse,
  HrDashboardResponse,
  HrEmployeesResponse,
  HrLeaveDocumentsResponse,
  HrPayrollKpiResponse,
  HrProfileResponse,
  HrRecruitmentResponse,
  HrSettingsResponse,
  UpdateHrEmployeePayload,
  UpdateHrProfilePayload,
} from "@/types/crm";

export function useHrDashboardQuery() {
  return useQuery({
    queryKey: ["hr-dashboard"],
    queryFn: async () =>
      (await apiClient.get<HrDashboardResponse>("/hr/dashboard")).data,
  });
}

export function useHrEmployeesQuery() {
  return useQuery({
    queryKey: ["hr-employees"],
    queryFn: async () =>
      (await apiClient.get<HrEmployeesResponse>("/hr/employees")).data,
  });
}

export function useHrEmployeeDetailQuery(id?: string) {
  return useQuery({
    queryKey: ["hr-employee-detail", id],
    queryFn: async () =>
      (
        await apiClient.get<HrEmployeesResponse["employees"][number]>(
          `/hr/employees/${encodeURIComponent(id || "")}`
        )
      ).data,
    enabled: Boolean(id),
  });
}

export function useCreateHrEmployeeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateHrEmployeePayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/hr/employees", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-quick-employees"] });
      queryClient.invalidateQueries({ queryKey: ["hr-employees"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["hr-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["hr-payroll-kpi"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useUpdateHrEmployeeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateHrEmployeePayload;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(`/hr/employees/${encodeURIComponent(id)}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-employees"] });
      queryClient.invalidateQueries({ queryKey: ["hr-employee-detail"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useHrAttendanceQuery(date = dayLabel()) {
  return useQuery({
    queryKey: ["hr-attendance", date],
    queryFn: async () =>
      (
        await apiClient.get<HrAttendanceResponse>(
          `/hr/attendance?date=${labelToIso(date)}`
        )
      ).data,
  });
}

export function useAddHrAttendanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AddHrAttendancePayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/hr/attendance/mark", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
    },
  });
}

export function useApproveHrAttendanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/hr/attendance/approve-monthly");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-attendance"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useNotifyLateHrEmployeesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        notifiedCount: number;
        message: string;
      }>("/hr/attendance/notify-late");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useUpdateHrScheduleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      workStartRange: string;
      gracePeriod: string;
      trackingMethod: string;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>("/hr/attendance/schedule", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-attendance"] });
    },
  });
}

export function useHrLeaveDocumentsQuery() {
  return useQuery({
    queryKey: ["hr-leave-documents"],
    queryFn: async () =>
      (await apiClient.get<HrLeaveDocumentsResponse>("/hr/leave-documents"))
        .data,
  });
}

export function useCreateHrLeaveOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateHrLeaveOrderPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/hr/leave-documents", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-leave-documents"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useActionHrLeaveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: "approve" | "reject";
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/hr/requests/${encodeURIComponent(id)}/${action}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-leave-documents"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useApproveHrLeaveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: "approve" | "reject";
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/hr/leaves/${encodeURIComponent(id)}/${action}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-leave-documents"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useUploadHrDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      title: string;
      employeeName?: string;
      employeeId?: string;
      kind?: "passport" | "contract" | "other";
      file?: File | null;
    }) => {
      if (payload.file) {
        const form = new FormData();
        form.append("file", payload.file);
        form.append("title", payload.title);
        if (payload.employeeId) form.append("employeeId", payload.employeeId);
        if (payload.kind) form.append("kind", payload.kind);
        const { data } = await apiClient.post<{
          success: boolean;
          fileName: string;
          message: string;
        }>("/hr/documents/upload", form, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        return data;
      }
      const { data } = await apiClient.post<{
        success: boolean;
        fileName: string;
        message: string;
      }>("/hr/documents/upload", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-leave-documents"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useExportHrTabelMutation() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.get<{
        success: boolean;
        fileName: string;
        format: string;
        message: string;
      }>("/hr/tabel/export");
      return data;
    },
  });
}

export function useHrRecruitmentQuery() {
  return useQuery({
    queryKey: ["hr-recruitment"],
    queryFn: async () =>
      (await apiClient.get<HrRecruitmentResponse>("/hr/recruitment")).data,
  });
}

export function useCreateHrVacancyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateHrVacancyPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/hr/vacancies", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-recruitment"] });
      queryClient.invalidateQueries({ queryKey: ["hr-employees"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useUpdateHrVacancyStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "Aktiw" | "Ýapyk";
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(`/hr/vacancies/${encodeURIComponent(id)}`, { status });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-recruitment"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
    },
  });
}

export function useCreateHrCandidateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      vacancyId: string;
      fullName: string;
      phone: string;
      experience?: string;
      city?: string;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/hr/candidates", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-recruitment"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
    },
  });
}

export function useActionHrCandidateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
      interviewAt,
    }: {
      id: string;
      action: "hire" | "interview" | "reject";
      interviewAt?: string;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
        temporaryPassword?: string | null;
      }>(`/hr/candidates/${encodeURIComponent(id)}/${action}`, {
        interviewAt,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-recruitment"] });
      queryClient.invalidateQueries({ queryKey: ["hr-employees"] });
      queryClient.invalidateQueries({ queryKey: ["hr-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useHrPayrollKpiQuery(month = monthLabel()) {
  return useQuery({
    queryKey: ["hr-payroll-kpi", month],
    queryFn: async () =>
      (
        await apiClient.get<HrPayrollKpiResponse>(
          `/hr/payroll-kpi?month=${labelToIso(month)}`
        )
      ).data,
  });
}

export function useSubmitHrPayrollMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/hr/payroll-kpi/send-to-accountant");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-payroll-kpi"] });
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}

export function useHrSettingsQuery() {
  return useQuery({
    queryKey: ["hr-settings"],
    queryFn: async () =>
      (await apiClient.get<HrSettingsResponse>("/hr/settings")).data,
  });
}

export function useUpdateHrSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<HrSettingsResponse>) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        settings: HrSettingsResponse;
        message: string;
      }>("/hr/settings", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-settings"] });
    },
  });
}

export function useChangeHrPasswordMutation() {
  return useMutation({
    mutationFn: async (payload: {
      currentPassword: string;
      newPassword: string;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/auth/change-password", payload);
      return data;
    },
  });
}

export function useHrProfileQuery() {
  return useQuery({
    queryKey: ["hr-profile"],
    queryFn: async () =>
      (await apiClient.get<HrProfileResponse>("/hr/profile")).data,
  });
}

export function useUpdateHrProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateHrProfilePayload) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        profile: HrProfileResponse;
        message: string;
      }>("/hr/profile", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hr-profile"] });
    },
  });
}
