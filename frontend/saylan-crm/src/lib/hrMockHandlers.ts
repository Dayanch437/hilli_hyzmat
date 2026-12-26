import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { dayLabel, MONTHS_TK } from "@/lib/dates";
import {
  AddHrAttendancePayload,
  CreateHrEmployeePayload,
  CreateHrLeaveOrderPayload,
  CreateHrVacancyPayload,
  HrAttendanceResponse,
  HrCandidate,
  HrDashboardResponse,
  HrEmployee,
  HrEmployeesResponse,
  HrLeaveDocumentsResponse,
  HrLeaveRequest,
  HrPayrollKpiResponse,
  HrProfileResponse,
  HrRecruitmentResponse,
  HrSettingsResponse,
  HrVacancy,
  UpdateHrEmployeePayload,
  UpdateHrProfilePayload,
} from "@/types/crm";
import { addDemoAwaitingEmployee } from "@/lib/bossManagementApi";

function parseBody<T>(raw: unknown): T {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return {} as T;
    }
  }
  return (raw || {}) as T;
}

function buildOk<T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 201 ? "Created" : "OK",
    headers: { "x-mock-fallback": "true" },
    config,
  };
}

let hrEmployees: HrEmployee[] = [
  {
    id: "hr-emp-1",
    code: "#SK-042",
    fullName: "Merdan Kakajanow",
    shortName: "Merdan K.",
    roleTitle: "Satyjy Senior",
    roleBadge: "Satyjy (Senior)",
    department: "sales",
    hiredDate: "15.03.2023",
    hiredDateLong: "15 Mart 2023",
    contractType: "Möhletsiz",
    contractNumber: "№ 042/2023 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 44-55-66",
    birthDate: "12.04.1997",
    passport: "I-AŞ 458291",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Zähmet depderçesi (Skan)",
    ],
    checkInTime: "08:55",
    checkOutTime: "--:--",
    workHours: "7.5 sag",
    attendanceMethod: "QR Skan",
    dailyStatus: "Işde",
    tabelStatus: "Wagtynda",
    baseSalaryTmt: 4500,
    kpiPct: 96,
    bonusTmt: 1200,
    advanceTmt: 1000,
    leaveRemainingDays: 21,
  },
  {
    id: "hr-emp-2",
    code: "#SYL-014",
    fullName: "Aýna Meredowa",
    shortName: "Aýna M.",
    roleTitle: "Kassir",
    roleBadge: "Kassir",
    department: "office",
    hiredDate: "14.03.2024",
    hiredDateLong: "14 Mart 2024",
    contractType: "Möhletsiz",
    contractNumber: "№ 014/2024 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 22-44-66",
    birthDate: "22.07.1996",
    passport: "I-AŞ 392114",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Zähmet depderçesi (Skan)",
    ],
    checkInTime: "08:50",
    checkOutTime: "--:--",
    workHours: "7.6 sag",
    attendanceMethod: "QR Skan",
    dailyStatus: "Işde",
    tabelStatus: "Wagtynda",
    baseSalaryTmt: 4000,
    kpiPct: 100,
    bonusTmt: 600,
    advanceTmt: 0,
    leaveRemainingDays: 24,
  },
  {
    id: "hr-emp-3",
    code: "#SK-055",
    fullName: "Serdar Nurmyradow",
    shortName: "Serdar N.",
    roleTitle: "Eltip beriji / Ussa",
    roleBadge: "Eltip beriji / Ussa",
    department: "delivery",
    hiredDate: "10.05.2022",
    hiredDateLong: "10 Maý 2022",
    contractType: "Möhletsiz",
    contractNumber: "№ 055/2022 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 44-66-88",
    birthDate: "05.11.1994",
    passport: "I-AŞ 274830",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Sürüjilik şahadatnamasy (PDF)",
    ],
    checkInTime: "08:45",
    checkOutTime: "--:--",
    workHours: "7.7 sag",
    attendanceMethod: "GPS / QR",
    dailyStatus: "Ýolda",
    tabelStatus: "Ýolda",
    baseSalaryTmt: 4200,
    kpiPct: 92,
    bonusTmt: 820,
    advanceTmt: 500,
    leaveRemainingDays: 14,
  },
  {
    id: "hr-emp-4",
    code: "#SK-003",
    fullName: "Aýjemal Gurbanowa",
    shortName: "Aýjemal G.",
    roleTitle: "Baş buhgalter",
    roleBadge: "Baş buhgalter",
    department: "office",
    hiredDate: "01.09.2020",
    hiredDateLong: "01 Sentýabr 2020",
    contractType: "Möhletsiz",
    contractNumber: "№ 003/2020 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 33-55-77",
    birthDate: "19.02.1989",
    passport: "I-AŞ 184520",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Ýokary bilim diplomy (PDF)",
    ],
    checkInTime: "09:00",
    checkOutTime: "--:--",
    workHours: "7.4 sag",
    attendanceMethod: "QR Skan",
    dailyStatus: "Işde",
    tabelStatus: "Wagtynda",
    baseSalaryTmt: 6500,
    kpiPct: 100,
    bonusTmt: 0,
    advanceTmt: 0,
    leaveRemainingDays: 18,
  },
  {
    id: "hr-emp-5",
    code: "#SK-018",
    fullName: "Batyr Kakajanow",
    shortName: "Batyr K.",
    roleTitle: "Satyjy",
    roleBadge: "Satyjy (Synag)",
    department: "sales",
    hiredDate: "01.10.2026",
    hiredDateLong: "01 Oktýabr 2026",
    contractType: "Synag 3 aý",
    contractNumber: "№ 018/2026 (Synag 3 aý)",
    docsComplete: true,
    status: "Synagda",
    phone: "+993 65 12-34-56",
    birthDate: "08.06.1999",
    passport: "I-AŞ 612093",
    documents: [
      "Pasport nusgasy (PDF)",
      "Synag şertnamasy (PDF)",
      "Işe kabul arza (Skan)",
    ],
    checkInTime: "09:20",
    checkOutTime: "--:--",
    workHours: "7.0 sag",
    attendanceMethod: "Foto +35m",
    dailyStatus: "Gijikdi",
    tabelStatus: "Gijikdi",
    lateMinutes: 35,
    baseSalaryTmt: 3800,
    kpiPct: 84,
    bonusTmt: 980,
    advanceTmt: 0,
    leaveRemainingDays: 23,
  },
  {
    id: "hr-emp-6",
    code: "#SK-031",
    fullName: "Myrat B.",
    shortName: "Myrat B.",
    roleTitle: "Skladçy",
    roleBadge: "Skladçy",
    department: "delivery",
    hiredDate: "20.01.2023",
    hiredDateLong: "20 Ýanwar 2023",
    contractType: "Möhletsiz",
    contractNumber: "№ 031/2023 (Möhletsiz)",
    docsComplete: true,
    status: "Rugsatda",
    phone: "+993 65 81-20-33",
    birthDate: "14.09.1992",
    passport: "I-AŞ 310945",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Rugsat buýrugy № 44 (PDF)",
    ],
    checkInTime: "--:--",
    checkOutTime: "--:--",
    workHours: "0 sag",
    attendanceMethod: "Rugsat",
    dailyStatus: "Rugsatda",
    tabelStatus: "Rugsatda",
    baseSalaryTmt: 3600,
    kpiPct: 94,
    bonusTmt: 400,
    advanceTmt: 0,
    leaveRemainingDays: 6,
  },
  {
    id: "hr-emp-7",
    code: "#SK-029",
    fullName: "Jemal S.",
    shortName: "Jemal S.",
    roleTitle: "Satyjy",
    roleBadge: "Satyjy",
    department: "sales",
    hiredDate: "12.06.2024",
    hiredDateLong: "12 Iýun 2024",
    contractType: "Möhletsiz",
    contractNumber: "№ 029/2024 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 91-44-22",
    birthDate: "03.03.1998",
    passport: "I-AŞ 519204",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Zähmet depderçesi (Skan)",
    ],
    checkInTime: "08:52",
    checkOutTime: "--:--",
    workHours: "7.5 sag",
    attendanceMethod: "QR Skan",
    dailyStatus: "Işde",
    tabelStatus: "Wagtynda",
    baseSalaryTmt: 3800,
    kpiPct: 94,
    bonusTmt: 900,
    advanceTmt: 800,
    leaveRemainingDays: 20,
  },
  {
    id: "hr-emp-8",
    code: "#HR-002",
    fullName: "Gözel Mämmedowa",
    shortName: "Gözel M.",
    roleTitle: "Baş kadrlar hünärmeni",
    roleBadge: "Otdel Kadr",
    department: "office",
    hiredDate: "15.04.2023",
    hiredDateLong: "15 Aprel 2023",
    contractType: "Möhletsiz",
    contractNumber: "№ HR-002/2023 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 77-88-99",
    birthDate: "18.11.1993",
    passport: "I-AŞ 591024",
    documents: [
      "Pasport nusgasy (Skan, PDF)",
      "Zähmet şertnamasy (PDF)",
      "Ýokary bilim hakynda diplom (PDF)",
    ],
    checkInTime: "08:50",
    checkOutTime: "--:--",
    workHours: "7.6 sag",
    attendanceMethod: "QR Skan",
    dailyStatus: "Işde",
    tabelStatus: "Wagtynda",
    baseSalaryTmt: 6500,
    kpiPct: 98,
    bonusTmt: 1500,
    advanceTmt: 0,
    leaveRemainingDays: 14,
  },
  {
    id: "hr-emp-9",
    code: "#SK-061",
    fullName: "Döwlet Amanow",
    shortName: "Döwlet A.",
    roleTitle: "Ussa / Gurnawçy",
    roleBadge: "Ussa / Gurnawçy",
    department: "delivery",
    hiredDate: "05.08.2023",
    hiredDateLong: "05 Awgust 2023",
    contractType: "Möhletsiz",
    contractNumber: "№ 061/2023 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 55-19-40",
    birthDate: "27.01.1995",
    passport: "I-AŞ 448102",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Zähmet depderçesi (Skan)",
    ],
    checkInTime: "08:48",
    checkOutTime: "--:--",
    workHours: "7.6 sag",
    attendanceMethod: "GPS / QR",
    dailyStatus: "Işde",
    tabelStatus: "Wagtynda",
    baseSalaryTmt: 4100,
    kpiPct: 95,
    bonusTmt: 1100,
    advanceTmt: 400,
    leaveRemainingDays: 16,
  },
  {
    id: "hr-emp-10",
    code: "#SK-009",
    fullName: "Merjen Saparowa",
    shortName: "Merjen S.",
    roleTitle: "Ofis menejeri",
    roleBadge: "Ofis menejeri",
    department: "office",
    hiredDate: "11.11.2022",
    hiredDateLong: "11 Noýabr 2022",
    contractType: "Möhletsiz",
    contractNumber: "№ 009/2022 (Möhletsiz)",
    docsComplete: true,
    status: "Aktiw",
    phone: "+993 65 62-30-15",
    birthDate: "30.05.1996",
    passport: "I-AŞ 372611",
    documents: [
      "Pasport nusgasy (PDF)",
      "Zähmet şertnamasy (PDF)",
      "Zähmet depderçesi (Skan)",
    ],
    checkInTime: "08:56",
    checkOutTime: "--:--",
    workHours: "7.5 sag",
    attendanceMethod: "QR Skan",
    dailyStatus: "Işde",
    tabelStatus: "Wagtynda",
    baseSalaryTmt: 4000,
    kpiPct: 94,
    bonusTmt: 900,
    advanceTmt: 0,
    leaveRemainingDays: 19,
  },
];

let hrLeaveRequests: HrLeaveRequest[] = [
  {
    id: "hr-req-1",
    employeeId: "hr-emp-5",
    employeeName: "Batyr Kakajanow",
    employeeCode: "#SK-018",
    requestType: "Zähmet rugsat (Arza)",
    durationLabel: "1 gün",
    periodLabel: "25 Dekabr",
    reason: "Şahsy sebäp (Öý hojalyk)",
    category: "pending",
    status: "Garaşýar",
    quickSummary: "Batyr K. (Satyjy) — 1 gün rugsat (25 Dek)",
  },
  {
    id: "hr-req-2",
    employeeId: "hr-emp-3",
    employeeName: "Serdar Nurmyradow",
    employeeCode: "#SK-055",
    requestType: "Zähmet rugsat arza",
    durationLabel: "14 gün",
    periodLabel: "05 Ýan – 19 Ýan",
    reason: "Nobatly zähmet rugsady",
    category: "pending",
    status: "Garaşýar",
    isDocumentRequest: true,
    quickSummary: "Serdar N. (Ussa) — Zähmet depderçesi nusgasy",
  },
  {
    id: "hr-req-3",
    employeeId: "hr-emp-2",
    employeeName: "Aýna Meredowa",
    employeeCode: "#SYL-014",
    requestType: "Zähmet depderçesi nusgasy",
    durationLabel: "1 nusga",
    periodLabel: "17 Dekabr",
    reason: "Döwlet edarasyna",
    category: "approved",
    status: "Tassyklanan",
  },
  {
    id: "hr-req-4",
    employeeId: "hr-emp-1",
    employeeName: "Merdan Kakajanow",
    employeeCode: "#SK-042",
    requestType: "Gysga rugsat arza",
    durationLabel: "1 gün",
    periodLabel: "12 Dekabr",
    reason: "Saglyk barlagy",
    category: "approved",
    status: "Tassyklanan",
  },
  {
    id: "hr-req-5",
    employeeId: "hr-emp-6",
    employeeName: "Myrat B.",
    employeeCode: "#SK-031",
    requestType: "Nobatly zähmet rugsady",
    durationLabel: "18 gün",
    periodLabel: "20 Dek – 07 Ýan",
    reason: "Ýyllyk zähmet rugsady",
    category: "order",
    status: "Rugsatda",
  },
  {
    id: "hr-req-6",
    employeeId: "hr-emp-7",
    employeeName: "Jemal S.",
    employeeCode: "#SK-029",
    requestType: "Kesel haty (Bolniçnyý)",
    durationLabel: "3 gün",
    periodLabel: "02 Dek – 05 Dek",
    reason: "Möwsümleýin sowuklama",
    category: "sick",
    status: "Tassyklanan",
  },
];

let hrVacancies: HrVacancy[] = [
  {
    id: "hr-vac-1",
    title: "Satyjy (Sergi zaly)",
    salaryLabel: "4 000 TMT + Bonus",
    candidatesCount: 3,
    status: "Aktiw",
  },
  {
    id: "hr-vac-2",
    title: "Ussa / Mebel Gurnawçy",
    salaryLabel: "4 200 TMT + Bonus",
    candidatesCount: 2,
    status: "Aktiw",
  },
];

let hrCandidates: HrCandidate[] = [
  {
    id: "hr-cand-1",
    fullName: "Kemal Orazow",
    phone: "+993 65 88-11-22",
    vacancyId: "hr-vac-1",
    vacancyTitle: "Satyjy (Sergi zaly)",
    experience: "3 ýyl",
    city: "Aşgabat",
    appliedDate: "17 Dek",
    status: "Söhbetdeşlik",
    interviewAt: "18 Dekabr, 14:00",
    resumeFile: "Kemal_Orazow_CV.pdf",
  },
  {
    id: "hr-cand-2",
    fullName: "Guwanç Berdiýew",
    phone: "+993 62 44-99-00",
    vacancyId: "hr-vac-2",
    vacancyTitle: "Ussa / Gurnawçy",
    experience: "5 ýyl",
    city: "Aşgabat",
    appliedDate: "16 Dek",
    status: "Söhbetdeşlik",
    interviewAt: "18 Dekabr, 16:00",
    resumeFile: "Guwanc_Berdiyew_CV.pdf",
  },
  {
    id: "hr-cand-3",
    fullName: "Selbi Ataýewa",
    phone: "+993 64 33-77-11",
    vacancyId: "hr-vac-1",
    vacancyTitle: "Satyjy (Sergi zaly)",
    experience: "2 ýyl",
    city: "Aşgabat",
    appliedDate: "17 Dek",
    status: "Täze",
    resumeFile: "Selbi_Atayewa_CV.pdf",
  },
  {
    id: "hr-cand-4",
    fullName: "Begenç Myratow",
    phone: "+993 61 55-22-88",
    vacancyId: "hr-vac-2",
    vacancyTitle: "Ussa / Gurnawçy",
    experience: "1 ýyl",
    city: "Änew",
    appliedDate: "15 Dek",
    status: "Täze",
    resumeFile: "Begenc_Myratow_CV.pdf",
  },
  {
    id: "hr-cand-5",
    fullName: "Batyr Kakajanow",
    phone: "+993 65 12-34-56",
    vacancyId: "hr-vac-1",
    vacancyTitle: "Satyjy (Sergi zaly)",
    experience: "2 ýyl",
    city: "Aşgabat",
    appliedDate: "01 Okt",
    status: "Kabul edildi",
    resumeFile: "Batyr_Kakajanow_CV.pdf",
  },
];

let hrAttendanceApproved = false;
let hrAttendanceSchedule = {
  workStartRange: "08:30 – 09:00",
  gracePeriod: "15 minut",
  trackingMethod: "QR Skan + GPS / Foto",
};

let hrPayrollStatus: "Garaşylýar" | "Buhgaltere ugradyldy" | "Tassyklanan" =
  "Garaşylýar";

let hrSettings: HrSettingsResponse = {
  kpi: {
    workHoursLabel: "08:30 – 19:00",
    workDaysSub: "Duşenbe – Şenbe • 6 gün",
    contractTypesLabel: "Möhletsiz & Synag",
    contractTypesSub: "2 esasy zähmet şertnamasy",
    notificationsLabel: "Aktiw (Ählisi)",
    notificationsSub: "WhatsApp we SMS arkaly",
    securityLabel: "Iki basgançakly",
    securitySub: "WhatsApp tassyklama kody",
  },
  workSchedule: {
    dailyHours: "08:30 – 19:00 (Duş – Şen)",
    lateGracePeriod: "15 minut (Sapak çäginde)",
    tabelApprovalDay: "Her aýyň 25-ne (Buhgalter üçin)",
  },
  contractsAndLeave: {
    annualLeaveDays: "24 iş güni (Hemişelik işgär)",
    probationPeriod: "3 aý (Satyjy & Ussa)",
    autoGenerateContract: true,
    autoNotifyBossOnLeave: true,
    autoWhatsappLateAlert: true,
  },
  security: {
    twoFactorEnabled: true,
    lastLogin: "Şu gün 08:50 • Ofis Wi-Fi",
  },
  notifications: {
    smsOnNewLeave: true,
    emailOnNewResume: true,
    soundOnDailyTabel: true,
  },
};

let hrProfile: HrProfileResponse = {
  fullName: "Gözel Mämmedowa",
  shortName: "Gözel M.",
  employeeCode: "#HR-002",
  roleBadge: "Otdel Kadr (Senior HR)",
  statusBadge: "Işde (Aktiw)",
  location: "Aşgabat, Turkmenistan",
  position: "Baş kadrlar hünärmeni (HR Manager)",
  positionShort: "Baş kadrlar hünärmeni",
  tenureLabel: "3 ýyl 8 aý",
  hiredDate: "15.04.2023",
  monthlyKpiPct: 98.6,
  remainingLeaveDays: 14,
  phone: "+993 65 77-88-99",
  email: "gozel.m@saylanmebel.com",
  birthDate: "18.11.1993",
  passport: "I-AŞ № 591024",
  contractNumber: "№ HR-002/2023 (Möhletsiz)",
  schedule: "08:30 – 19:00 (Duşenbe – Şenbe)",
  salaryLabel: "6 500 TMT + KPI Bonus",
  documents: [
    "Pasport nusgasy (Skan, PDF)",
    "Zähmet şertnamasy (PDF)",
    "Ýokary bilim hakynda diplom (PDF)",
  ],
  session: {
    currentSession: "Şu gün, 08:50 • Ofis Wi-Fi (Aşgabat)",
    device: "MacBook Air / Safari (Aktiw)",
    ipAddress: "95.85.112.42",
    twoFactorLabel: "Tassyklanan • WhatsApp",
  },
  recentActivities: [
    { id: "act-1", text: "Şu gün 16:45 — Kemal Orazowyň şahsy işini tassyklady" },
    { id: "act-2", text: "Şu gün 11:30 — Batyr K. rugsat arzasyny kabul etdi" },
    { id: "act-3", text: "Şu gün 09:15 — Dekabr aýynyň tabelini barlady" },
    { id: "act-4", text: "Düýn 17:00 — Täze wakansiýa döretdi (Ussa)" },
  ],
};

function pushHrActivity(text: string) {
  hrProfile = {
    ...hrProfile,
    recentActivities: [
      { id: `act-${Date.now()}`, text },
      ...hrProfile.recentActivities,
    ].slice(0, 8),
  };
}

function buildHrDashboard(): HrDashboardResponse {
  const totalEmployees = hrEmployees.length;
  const probationCount = hrEmployees.filter(
    (e) => e.contractType === "Synag 3 aý"
  ).length;
  const permanentCount = totalEmployees - probationCount;
  const lateCount = hrEmployees.filter((e) => e.dailyStatus === "Gijikdi").length;
  const onLeaveCount = hrEmployees.filter(
    (e) => e.dailyStatus === "Rugsatda"
  ).length;
  const presentToday = hrEmployees.filter(
    (e) => e.dailyStatus === "Işde" || e.dailyStatus === "Ýolda"
  ).length;
  const openVacancies = hrVacancies.filter((v) => v.status === "Aktiw").length;
  const docsDone = hrEmployees.filter((e) => e.docsComplete).length;

  return {
    kpi: {
      totalEmployees,
      permanentCount,
      probationCount,
      presentToday,
      lateCount,
      onLeaveCount,
      openVacancies,
      totalCandidates: hrCandidates.length,
      docsCompletionPct:
        totalEmployees > 0 ? Math.round((docsDone / totalEmployees) * 100) : 100,
    },
    employees: hrEmployees.map((e) => ({ ...e })),
    pendingRequests: hrLeaveRequests
      .filter((r) => r.category === "pending" && r.status === "Garaşýar")
      .map((r) => ({ ...r })),
  };
}

function buildHrEmployees(): HrEmployeesResponse {
  const totalEmployees = hrEmployees.length;
  const probationList = hrEmployees.filter(
    (e) => e.contractType === "Synag 3 aý"
  );
  const permanentCount = totalEmployees - probationList.length;
  const completeDocsCount = hrEmployees.filter((e) => e.docsComplete).length;

  return {
    kpi: {
      totalEmployees,
      permanentCount,
      probationCount: probationList.length,
      completeDocsCount,
      probationHighlight:
        probationList.length > 0
          ? `${probationList[0].shortName} • 15 gün galdy`
          : "Synagda işgär ýok",
      avgTenureYears: "2.4 ýyl",
      oldestSince: "Iň köne işgär: 2020-den bäri",
    },
    employees: hrEmployees.map((e) => ({ ...e })),
  };
}

function buildHrAttendance(): HrAttendanceResponse {
  const totalEmployees = hrEmployees.length;
  const onTimeCount = hrEmployees.filter(
    (e) => e.tabelStatus === "Wagtynda"
  ).length;
  const presentToday = hrEmployees.filter(
    (e) => e.tabelStatus === "Wagtynda" || e.tabelStatus === "Ýolda"
  ).length;
  const lateList = hrEmployees.filter((e) => e.tabelStatus === "Gijikdi");

  return {
    dateLabel: "17 Dekabr 2026",
    monthLabel: "Dekabr 2026",
    kpi: {
      presentToday,
      totalEmployees,
      attendancePct:
        totalEmployees > 0
          ? Math.round((presentToday / totalEmployees) * 100)
          : 0,
      onTimeCount,
      lateCount: lateList.length,
      lateHighlight:
        lateList.length > 0
          ? `${lateList[0].shortName} (+${lateList[0].lateMinutes ?? 35} min gijikdi)`
          : "Şu gün gijiken ýok",
      totalMonthlyHours: 1482,
      plannedMonthlyHours: 1600,
    },
    summary: {
      attendanceRatePct: 94.2,
      workDays: 22,
      totalLateEvents: 4,
      leaveOrSickDays: 2,
      approvedForAccountant: hrAttendanceApproved,
    },
    schedule: { ...hrAttendanceSchedule },
    records: hrEmployees.map((e) => ({ ...e })),
  };
}

function buildHrLeaveDocuments(): HrLeaveDocumentsResponse {
  const pending = hrLeaveRequests.filter(
    (r) => r.category === "pending" && r.status === "Garaşýar"
  );
  const approved = hrLeaveRequests.filter((r) => r.status === "Tassyklanan");
  const sick = hrLeaveRequests.filter((r) => r.category === "sick");
  const orders = hrLeaveRequests.filter((r) => r.category === "order");
  const onLeave = hrEmployees.filter((e) => e.status === "Rugsatda");

  return {
    kpi: {
      pendingCount: pending.length,
      onLeaveCount: onLeave.length,
      onLeaveDetail:
        onLeave.length > 0
          ? `${onLeave[0].shortName} • 20 Dek – 05 Ýan`
          : "Rugsatda işgär ýok",
      sickLeaveCount: 0,
      monthlyOrdersCount: Math.max(4, orders.length + 3),
    },
    tabCounts: {
      pending: pending.length,
      approved: Math.max(approved.length, 8),
      sick: Math.max(sick.length, 3),
      orders: Math.max(orders.length, 12),
    },
    requests: hrLeaveRequests.map((r) => ({ ...r })),
    balances: hrEmployees.slice(0, 5).map((e) => ({
      employeeId: e.id,
      employeeName: e.fullName,
      remainingDays: e.leaveRemainingDays,
    })),
    templates: [
      { id: "tpl-1", title: "Zähmet rugsady barada buýruk (Şablon)", format: "DOCX/PDF" },
      { id: "tpl-2", title: "Kesel haty hasaba alyş formasy", format: "PDF" },
      { id: "tpl-3", title: "Şahsy arza şablony (Rugsat)", format: "DOCX" },
    ],
  };
}

function buildHrRecruitment(): HrRecruitmentResponse {
  const openVacancies = hrVacancies.filter((v) => v.status === "Aktiw");
  const interviews = hrCandidates.filter((c) => c.status === "Söhbetdeşlik");
  const hired = hrCandidates.filter((c) => c.status === "Kabul edildi");

  return {
    kpi: {
      openVacancies: openVacancies.length,
      vacancySummary: "Satyjy, Ussa / Gurnawçy",
      totalCandidates: hrCandidates.length,
      newThisWeek: 3,
      interviewsThisWeek: interviews.length,
      interviewScheduleNote: "18 Dek • 14:00 we 16:00",
      hiredThisMonth: hired.length,
      hiredHighlight: "Batyr K. — Synag möhletinde",
    },
    candidates: hrCandidates.map((c) => ({ ...c })),
    vacancies: hrVacancies.map((v) => ({ ...v })),
  };
}

function buildHrPayrollKpi(): HrPayrollKpiResponse {
  const totalBaseSalaryTmt = hrEmployees.reduce(
    (sum, e) => sum + e.baseSalaryTmt,
    0
  );
  const totalBonusTmt = hrEmployees.reduce((sum, e) => sum + e.bonusTmt, 0);
  const avg = (list: HrEmployee[]) =>
    list.length > 0
      ? Number(
          (list.reduce((s, e) => s + e.kpiPct, 0) / list.length).toFixed(1)
        )
      : 0;

  return {
    monthLabel: "Dekabr 2026",
    kpi: {
      totalBaseSalaryTmt,
      employeeCount: hrEmployees.length,
      totalBonusTmt,
      avgKpiPct: 94.2,
      turnoverPct: 0,
    },
    departmentKpi: {
      salesPct: 91.3,
      officePct: 98.0,
      deliveryPct: 93.5,
    },
    settlement: {
      attendanceApproved: true,
      kpiComplete: true,
      advancesRecorded: true,
      approvalStatus: hrPayrollStatus,
    },
    items: hrEmployees.map((e) => ({ ...e })),
  };
}

export function resolveHrMockResponse(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  // Kernel 39: HR Dashboard
  if (method === "GET" && path === "/hr/dashboard") {
    return buildOk(config, buildHrDashboard());
  }

  // Kernel 40: HR Employees
  if (method === "GET" && path === "/hr/employees") {
    return buildOk(config, buildHrEmployees());
  }

  const getEmpMatch = path.match(/^\/hr\/employees\/([^/]+)$/);
  if (method === "GET" && getEmpMatch) {
    const id = decodeURIComponent(getEmpMatch[1]);
    const found = hrEmployees.find((emp) => emp.id === id);
    if (!found) {
      return buildOk(config, { success: false, message: "Işgär tapylmady" }, 404);
    }
    return buildOk(config, { ...found });
  }

  if (method === "POST" && path === "/hr/employees") {
    const body = parseBody<CreateHrEmployeePayload>(config.data);
    const nextNum = 62 + hrEmployees.length;
    const parts = (body.fullName || "Täze Işgär").trim().split(/\s+/);
    const shortName =
      parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
    const created: HrEmployee = {
      id: `hr-emp-${Date.now()}`,
      code: `#SK-0${nextNum}`,
      fullName: body.fullName.trim(),
      shortName,
      roleTitle: body.roleTitle.trim() || "Satyjy",
      roleBadge: body.roleTitle.trim() || "Satyjy",
      department: body.department || "sales",
      hiredDate: "17.12.2026",
      hiredDateLong: "17 Dekabr 2026",
      contractType: body.contractType || "Synag 3 aý",
      contractNumber: `№ 0${nextNum}/2026 (${body.contractType || "Synag 3 aý"})`,
      docsComplete: true,
      status: body.contractType === "Synag 3 aý" ? "Synagda" : "Aktiw",
      phone: body.phone.trim() || "+993 65 00-00-00",
      birthDate: body.birthDate?.trim() || "01.01.1996",
      passport: body.passport.trim() || "I-AŞ 700123",
      documents: [
        "Pasport nusgasy (PDF)",
        "Zähmet şertnamasy (PDF)",
        "Işe kabul arza (Skan)",
      ],
      checkInTime: "08:55",
      checkOutTime: "--:--",
      workHours: "7.5 sag",
      attendanceMethod: "QR Skan",
      dailyStatus: "Işde",
      tabelStatus: "Wagtynda",
      baseSalaryTmt: Number(body.baseSalaryTmt) || 4000,
      kpiPct: 90,
      bonusTmt: 0,
      advanceTmt: 0,
      leaveRemainingDays: 24,
    };
    hrEmployees = [created, ...hrEmployees];
    addDemoAwaitingEmployee(created.id, created.fullName, created.phone, created.roleTitle);
    pushHrActivity(`Şu gün — ${created.fullName} işe kabul edildi (${created.code})`);
    return buildOk(
      config,
      {
        success: true,
        employee: created,
        message: `${created.fullName} hasaba alyndy. Başlyk panel berenden soň ulgama girip biler.`,
      },
      201
    );
  }

  const updateEmpMatch = path.match(/^\/hr\/employees\/([^/]+)$/);
  if (method === "PATCH" && updateEmpMatch) {
    const id = decodeURIComponent(updateEmpMatch[1]);
    const body = parseBody<UpdateHrEmployeePayload>(config.data);
    let updated: HrEmployee | null = null;
    hrEmployees = hrEmployees.map((emp) => {
      if (emp.id !== id) return emp;
      updated = {
        ...emp,
        fullName: body.fullName || emp.fullName,
        roleTitle: body.roleTitle || emp.roleTitle,
        roleBadge: body.roleTitle || emp.roleBadge,
        phone: body.phone || emp.phone,
        passport: body.passport || emp.passport,
        birthDate: body.birthDate || emp.birthDate,
        contractType: body.contractType || emp.contractType,
        status: body.status || emp.status,
      };
      return updated;
    });
    if (!updated) {
      return buildOk(config, { success: false, message: "Işgär tapylmady" }, 404);
    }
    pushHrActivity(`Şu gün — ${body.fullName} şahsy işi täzelendi`);
    return buildOk(config, {
      success: true,
      employee: updated,
      message: "Şahsy iş maglumatlary täzelendi",
    });
  }

  // Kernel 41: HR Attendance & Tabel
  if (method === "GET" && path === "/hr/attendance") {
    const queryStr = (config.url || "").split("?")[1] || "";
    const params = new URLSearchParams(queryStr);
    const dateParam = params.get("date");
    const payload = buildHrAttendance();
    if (dateParam) {
      payload.dateLabel = dayLabel(new Date(`${dateParam}T00:00`));
    }
    return buildOk(config, payload);
  }

  if (method === "POST" && path === "/hr/attendance/mark") {
    const body = parseBody<AddHrAttendancePayload>(config.data);
    hrEmployees = hrEmployees.map((emp) => {
      if (emp.id !== body.employeeId) return emp;
      const dailyStatus =
        body.tabelStatus === "Wagtynda" ? "Işde" : body.tabelStatus;
      return {
        ...emp,
        checkInTime: body.checkInTime || emp.checkInTime,
        checkOutTime: body.checkOutTime || emp.checkOutTime,
        attendanceMethod: body.attendanceMethod || "HR El bilen",
        tabelStatus: body.tabelStatus,
        dailyStatus,
        workHours: body.tabelStatus === "Rugsatda" ? "0 sag" : "7.5 sag",
      };
    });
    return buildOk(config, {
      success: true,
      message: "Gatnaşyk bellik üstünlikli goşuldy",
    });
  }

  if (
    method === "POST" &&
    (path === "/hr/attendance/approve-monthly" ||
      path === "/hr/attendance/approve")
  ) {
    hrAttendanceApproved = true;
    pushHrActivity("Şu gün — Dekabr aýynyň tabeli Buhgaltere tassyklanyldy");
    return buildOk(config, {
      success: true,
      message: "Aýlyk tabel Buhgaltere üstünlikli tassyklanyp ugradyldy",
    });
  }

  if (method === "POST" && path === "/hr/attendance/notify-late") {
    const lateCount = hrEmployees.filter(
      (e) => e.tabelStatus === "Gijikdi"
    ).length;
    pushHrActivity(
      `Şu gün — Gijiken işgärlere (${lateCount}) WhatsApp duýduryşy ugradyldy`
    );
    return buildOk(config, {
      success: true,
      notifiedCount: lateCount,
      message: `Gijiken işgärlere (${lateCount}) WhatsApp duýduryşy ugradyldy`,
    });
  }

  if (method === "PATCH" && path === "/hr/attendance/schedule") {
    const body = parseBody<Partial<typeof hrAttendanceSchedule>>(config.data);
    hrAttendanceSchedule = { ...hrAttendanceSchedule, ...body };
    return buildOk(config, {
      success: true,
      schedule: hrAttendanceSchedule,
      message: "Iş tertibi we QR sazlamalary täzelendi",
    });
  }

  // Kernel 42: HR Leave & Documents
  if (method === "GET" && path === "/hr/leave-documents") {
    return buildOk(config, buildHrLeaveDocuments());
  }

  if (method === "POST" && path === "/hr/leave-documents") {
    const body = parseBody<CreateHrLeaveOrderPayload>(config.data);
    const emp = hrEmployees.find((e) => e.id === body.employeeId) || hrEmployees[0];
    const created: HrLeaveRequest = {
      id: `hr-req-${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.fullName,
      employeeCode: emp.code,
      requestType: body.requestType || "Zähmet rugsat (Arza)",
      durationLabel: body.durationLabel || "3 gün",
      periodLabel: body.periodLabel || "26 Dek – 28 Dek",
      reason: body.reason || "Şahsy arza",
      category: body.category || "pending",
      status: body.category === "order" ? "Tassyklanan" : "Garaşýar",
      quickSummary: `${emp.shortName} (${emp.roleTitle}) — ${body.durationLabel || "3 gün"} rugsat`,
    };
    hrLeaveRequests = [created, ...hrLeaveRequests];
    pushHrActivity(`Şu gün — ${emp.shortName} üçin ${created.requestType} döredildi`);
    return buildOk(
      config,
      {
        success: true,
        request: created,
        message: "Täze rugsat / buýruk üstünlikli döredildi",
      },
      201
    );
  }

  const leaveActionMatch = path.match(
    /^\/hr\/(?:leave-documents|requests|leaves)\/([^/]+)\/(approve|reject)$/
  );
  if (method === "POST" && leaveActionMatch) {
    const id = decodeURIComponent(leaveActionMatch[1]);
    const action = leaveActionMatch[2];
    hrLeaveRequests = hrLeaveRequests.map((req) => {
      if (req.id !== id) return req;
      return {
        ...req,
        category: action === "approve" ? "approved" : req.category,
        status: action === "approve" ? "Tassyklanan" : "Ret edilen",
      };
    });
    pushHrActivity(
      action === "approve"
        ? "Şu gün — Rugsat arzasy tassyklanyldy"
        : "Şu gün — Rugsat arzasy ret edildi"
    );
    return buildOk(config, {
      success: true,
      message:
        action === "approve"
          ? "Arza üstünlikli tassyklanyldy"
          : "Arza ret edildi",
    });
  }

  if (method === "POST" && path === "/hr/documents/upload") {
    const body = parseBody<{ title?: string; employeeName?: string }>(
      config.data
    );
    const docTitle = (body.title || "Skanerlenen resminama (PDF)").trim();
    pushHrActivity(`Şu gün — Resminama ýüklendi: ${docTitle}`);
    return buildOk(
      config,
      {
        success: true,
        fileName: docTitle,
        message: `“${docTitle}” üstünlikli ýüklendi we arhiwe goşuldy`,
      },
      201
    );
  }

  if (method === "GET" && path === "/hr/tabel/export") {
    return buildOk(config, {
      success: true,
      fileName: "Saylan_HR_Tabel_Dekabr_2026.xlsx",
      format: "Excel/PDF",
      message: "Dekabr 2026 aýlyk tabel hasabaty (Excel/PDF) taýýarlandy",
    });
  }

  // Kernel 43: HR Recruitment & Vacancies
  if (method === "GET" && path === "/hr/recruitment") {
    return buildOk(config, buildHrRecruitment());
  }

  if (method === "POST" && path === "/hr/vacancies") {
    const body = parseBody<CreateHrVacancyPayload>(config.data);
    const created: HrVacancy = {
      id: `hr-vac-${Date.now()}`,
      title: body.title.trim() || "Täze wezipe",
      salaryLabel: body.salaryLabel.trim() || "4 000 TMT + Bonus",
      candidatesCount: 0,
      status: "Aktiw",
    };
    hrVacancies = [created, ...hrVacancies];
    pushHrActivity(`Şu gün — Täze wakansiýa açyldy (${created.title})`);
    return buildOk(
      config,
      {
        success: true,
        vacancy: created,
        message: `“${created.title}” wakansiýasy açyldy`,
      },
      201
    );
  }

  const candActionMatch = path.match(
    /^\/hr\/candidates\/([^/]+)\/(hire|interview|reject)$/
  );
  if (method === "POST" && candActionMatch) {
    const id = decodeURIComponent(candActionMatch[1]);
    const action = candActionMatch[2];
    const body = parseBody<{ interviewAt?: string }>(config.data);
    let targetName = "";

    hrCandidates = hrCandidates.map((c) => {
      if (c.id !== id) return c;
      targetName = c.fullName;
      if (action === "hire") {
        return { ...c, status: "Kabul edildi" };
      }
      if (action === "interview") {
        return {
          ...c,
          status: "Söhbetdeşlik",
          interviewAt: body.interviewAt || "19 Dekabr, 15:00",
        };
      }
      return { ...c, status: "Ret edildi" };
    });

    const msg =
      action === "hire"
        ? `${targetName} işe kabul edildi we şahsy işi döredildi`
        : action === "interview"
        ? `${targetName} üçin söhbetdeşlik bellendi`
        : `${targetName} kandidaturasy ret edildi`;
    pushHrActivity(`Şu gün — ${msg}`);
    return buildOk(config, { success: true, message: msg });
  }

  // Kernel 44: HR Payroll & KPI
  if (method === "GET" && path === "/hr/payroll-kpi") {
    const queryStr = (config.url || "").split("?")[1] || "";
    const params = new URLSearchParams(queryStr);
    const monthParam = params.get("month");
    const payload = buildHrPayrollKpi();
    if (monthParam) {
      const [y, m] = monthParam.split("-");
      payload.monthLabel = `${MONTHS_TK[Number(m) - 1]} ${y}`;
    }
    return buildOk(config, payload);
  }

  if (
    method === "POST" &&
    (path === "/hr/payroll-kpi/send-to-accountant" ||
      path === "/hr/payroll-kpi/submit")
  ) {
    hrPayrollStatus = "Buhgaltere ugradyldy";
    pushHrActivity("Şu gün — Dekabr aýlyk we KPI hasabaty Buhgaltere ugradyldy");
    return buildOk(config, {
      success: true,
      status: hrPayrollStatus,
      message: "Aýlyk & KPI hasabaty Buhgaltere üstünlikli ugradyldy",
    });
  }

  // Kernel 45: HR Settings
  if (method === "GET" && path === "/hr/settings") {
    return buildOk(config, hrSettings);
  }

  if ((method === "PATCH" || method === "PUT") && path === "/hr/settings") {
    const body = parseBody<Partial<HrSettingsResponse>>(config.data);
    hrSettings = {
      ...hrSettings,
      workSchedule: {
        ...hrSettings.workSchedule,
        ...(body.workSchedule || {}),
      },
      contractsAndLeave: {
        ...hrSettings.contractsAndLeave,
        ...(body.contractsAndLeave || {}),
      },
      security: {
        ...hrSettings.security,
        ...(body.security || {}),
      },
      notifications: {
        ...hrSettings.notifications,
        ...(body.notifications || {}),
      },
    };
    return buildOk(config, {
      success: true,
      settings: hrSettings,
      message: "Kadrlar bölümi sazlamalary ýatda saklandy",
    });
  }

  // Kernel 46: HR Profile
  if (method === "GET" && path === "/hr/profile") {
    return buildOk(config, hrProfile);
  }

  if ((method === "PATCH" || method === "PUT") && path === "/hr/profile") {
    const body = parseBody<UpdateHrProfilePayload>(config.data);
    hrProfile = {
      ...hrProfile,
      fullName: body.fullName || hrProfile.fullName,
      phone: body.phone || hrProfile.phone,
      email: body.email || hrProfile.email,
      schedule: body.schedule || hrProfile.schedule,
    };
    return buildOk(config, {
      success: true,
      profile: hrProfile,
      message: "Şahsy profil maglumatlary täzelendi",
    });
  }

  return null;
}
