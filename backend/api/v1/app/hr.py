"""
HR panel: employee files, documents, vacancies and the monthly KPI sheet. Salaries appear
only with the accountingPayroll switch. Attendance and leave are not built yet.
"""

import re
from datetime import date, datetime, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Count
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response

from api.v1.common.permissions import has_access
from api.v1.users.serializers import generate_temporary_password, validate_unique_phone
from crm.models import PayrollApproval
from hr.models import Candidate, EmployeeDocument, EmployeeFile, KpiSheet, Vacancy
from tiger.services import get_payroll
from users.enums import AccessKey, Panel, Roles
from users.models import Role, Staff
from users.phones import format_phone, normalize_phone

from .auth import PANEL_TITLES, display_name
from .bonuses import staff_bonuses
from .boss import employees
from .common import AlreadyDecided, AppView, PanelAccess, UnavailableView, money
from .directives import create_directive
from .seller import start_of_month
from .sellers import MONTHS, list_sellers, month_days, month_label, recent_months, short_name, this_month

File, Kind, State = EmployeeFile, EmployeeDocument.Kind, Candidate.State
SALES_PANELS = (Panel.SATYJY, Panel.KOMMERSIYA_DIR)
MAX_FILE = 10 * 1024 * 1024
SIGNATURES = {b"%PDF-": "pdf", b"\xff\xd8\xff": "jpg", b"\x89PNG\r\n": "png"}
# HR may open these panels for a new person; every other role is given by Baslyk
OPEN_ROLES = {
    "satyjy": Roles.SATYJY,
    "skladçy": Roles.SKLADCY,
    "skladcy": Roles.SKLADCY,
    "eltip beriji": Roles.SURUJI,
    "sürüji": Roles.SURUJI,
    "suruji": Roles.SURUJI,
    "ussa": Roles.YUKCI,
    "gurnawçy": Roles.YUKCI,
    "ýükçi": Roles.YUKCI,
    "eltip beriji / ussa": Roles.SURUJI,
}


def day(value: date | None) -> str:
    return value.strftime("%d.%m.%Y") if value else ""


def long_day(value: date | None) -> str:
    return f"{value.day} {MONTHS[value.month - 1]} {value.year}" if value else ""


class DayField(serializers.Field):
    """The app writes dates as 18.11.1993; an empty text means not known."""

    def to_internal_value(self, value):
        text = str(value or "").strip()
        if not text:
            return None
        for pattern in ("%d.%m.%Y", "%Y-%m-%d"):
            try:
                parsed = datetime.strptime(text, pattern).date()
            except ValueError:
                continue
            if 1900 <= parsed.year <= timezone.localdate().year:
                return parsed
        raise serializers.ValidationError("Senäni 18.11.1993 görnüşinde ýazyň.")

    def to_representation(self, value):
        return day(value)


class HrView(AppView):
    permission_classes = (PanelAccess,)
    panel = Panel.HR

    @property
    def sees_salary(self) -> bool:
        return has_access(self.request.user, AccessKey.ACCOUNTING_PAYROLL)

    @property
    def hidden(self) -> list[str]:
        """Attendance and leave do not exist yet, so their fields are empty for everyone."""
        return ["attendance", "leave"] + ([] if self.sees_salary else ["salary"])


# ---------------------------------------------------------------- employees


def roster():
    """Working people. Baslyk accounts are not shown, the same as on the management page."""
    return (
        employees()
        .filter(is_active=True)
        .select_related("hr_file")
        .prefetch_related("roles", "hr_documents")
    )


def file_of(staff: Staff) -> EmployeeFile:
    """The person's file, or an unsaved empty one."""
    return getattr(staff, "hr_file", None) or EmployeeFile(staff=staff)


def department_of(staff: Staff, file: EmployeeFile) -> str:
    if file.department:
        return file.department
    panels = staff.get_panels()
    if Panel.ELTIP_BERIJI in panels:
        return File.Department.DELIVERY
    return File.Department.SALES if any(p in SALES_PANELS for p in panels) else File.Department.OFFICE


def hired(staff: Staff, file: EmployeeFile) -> date:
    return file.hired_on or timezone.localtime(staff.date_joined).date()


def has_all_documents(staff: Staff) -> bool:
    return {Kind.PASSPORT, Kind.CONTRACT} <= {d.kind for d in staff.hr_documents.all()}


def employee_payload(
    staff: Staff, sees_salary: bool, kpi: float = 0, advance=0, bonus: float = 0
) -> dict:
    file, panels = file_of(staff), staff.get_panels()
    position = file.position or (PANEL_TITLES[panels[0]] if panels else "")
    documents = list(staff.hr_documents.all())
    since = hired(staff, file)
    number = file.contract_number
    return {
        "id": str(staff.pk),
        "code": f"#{staff.pk}",
        "fullName": display_name(staff),
        "shortName": short_name(display_name(staff)),
        "roleTitle": position,
        "roleBadge": position,
        "department": department_of(staff, file),
        "hiredDate": day(since),
        "hiredDateLong": long_day(since),
        "contractType": file.contract_type,
        "contractNumber": f"№ {number} ({file.contract_type})" if number else "",
        "docsComplete": has_all_documents(staff),
        "status": file.state,
        "phone": format_phone(staff.phone_number),
        "birthDate": day(file.birth_date),
        "passport": file.passport,
        "documents": [d.title for d in documents],
        "documentFiles": [
            {"id": str(d.pk), "title": d.title, "kind": d.kind, "url": f"/hr/documents/{d.pk}/file"}
            for d in documents
        ],
        "checkInTime": "",
        "checkOutTime": "",
        "workHours": "",
        "attendanceMethod": "",
        "dailyStatus": "",
        "tabelStatus": "",
        "baseSalaryTmt": money(file.base_salary) if sees_salary else 0,
        "kpiPct": kpi,
        "bonusTmt": money(bonus) if sees_salary else 0,
        "advanceTmt": money(advance) if sees_salary else 0,
        "leaveRemainingDays": 0,
        "hasLogin": bool(panels),
    }


def staff_counts(rows: list[dict]) -> dict:
    trial = sum(row["contractType"] == File.Contract.TRIAL for row in rows)
    return {
        "totalEmployees": len(rows),
        "permanentCount": len(rows) - trial,
        "probationCount": trial,
    }


def save_file(file: EmployeeFile, author: Staff, **values) -> EmployeeFile:
    for field, value in values.items():
        setattr(file, field, value)
    file.updated_by = author
    file.save()
    return file


def login_phone(value: str) -> str:
    phone = validate_unique_phone(value)
    if not (phone.startswith("+993") and len(phone) == 12):
        raise serializers.ValidationError("Telefon belgisini dogry giriziň: +993 65 12-34-56")
    return phone


def create_employee(author: Staff, name: str, phone: str, position: str, **file) -> tuple[Staff, str]:
    """
    Returns the person and a temporary password. The password is empty when the position
    opens no panel: such a person cannot sign in until Baslyk gives a role.
    """
    username = phone.lstrip("+")
    if Staff.objects.filter(username=username).exists():
        raise serializers.ValidationError({"phone": "Bu telefon belgili işgär eýýäm bar."})
    role = Role.objects.filter(name=OPEN_ROLES.get(position.strip().casefold())).first()
    if role is not None and role.is_finance and not author.is_baslyk:
        role = None  # Baslyk may have added money switches to it
    password = generate_temporary_password() if role else ""
    first, _, last = name.strip().partition(" ")
    staff = Staff.objects.create_user(
        username=username,
        password=password or None,
        first_name=first[:150],
        last_name=last.strip()[:150],
        phone_number=phone,
        must_change_password=True,
    )
    if role:
        staff.roles.add(role)
    save_file(
        EmployeeFile(staff=staff), author, position=position.strip(),
        hired_on=timezone.localdate(), **file,
    )
    return staff, password


def created_message(name: str, password: str) -> str:
    if password:
        return f"{name} işe kabul edildi. Wagtlaýyn paroly ýazyp alyň: diňe bir gezek görkezilýär."
    return f"{name} işe kabul edildi. Programma girmek üçin roly Başlyk bermeli."


class HrEmployeeInput(serializers.Serializer):
    fullName = serializers.CharField(max_length=300)
    roleTitle = serializers.CharField(max_length=255)
    department = serializers.ChoiceField(choices=File.Department.values)
    phone = serializers.CharField(max_length=30)
    passport = serializers.CharField(max_length=64, required=False, allow_blank=True)
    birthDate = DayField(required=False, allow_null=True)
    contractType = serializers.ChoiceField(
        choices=File.Contract.values, default=File.Contract.TRIAL
    )
    baseSalaryTmt = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal(0), required=False
    )

    def validate_phone(self, value):
        return login_phone(value)


class EmployeeChange(serializers.Serializer):
    fullName = serializers.CharField(max_length=300, required=False)
    roleTitle = serializers.CharField(max_length=255, required=False, allow_blank=True)
    department = serializers.ChoiceField(choices=File.Department.values, required=False)
    phone = serializers.CharField(max_length=30, required=False)
    passport = serializers.CharField(max_length=64, required=False, allow_blank=True)
    birthDate = DayField(required=False, allow_null=True)
    hiredDate = DayField(required=False, allow_null=True)
    contractType = serializers.ChoiceField(choices=File.Contract.values, required=False)
    contractNumber = serializers.CharField(max_length=64, required=False, allow_blank=True)
    status = serializers.ChoiceField(choices=File.State.values, required=False)
    baseSalaryTmt = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal(0), required=False
    )

    def validate_phone(self, value):
        staff = self.context["staff"]
        phone = validate_unique_phone(value, staff)
        if phone != normalize_phone(staff.phone_number):
            login_phone(value)
        return phone


def passport_text(value: str) -> str:
    """The form starts with "I-AŞ ", which is not a passport number yet."""
    return value.strip() if any(c.isdigit() for c in value) else ""


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class EmployeesView(HrView):
    """`hidden` names the fields this person may not see or that do not exist yet."""

    def get(self, request):
        people = list(roster())
        rows = [employee_payload(p, self.sees_salary) for p in people]
        trial = [r for r in rows if r["contractType"] == File.Contract.TRIAL]
        started = [hired(p, file_of(p)) for p in people]
        today = timezone.localdate()
        years = sum((today - d).days for d in started) / 365.25 / len(started) if started else 0
        return Response(
            {
                "kpi": {
                    **staff_counts(rows),
                    "completeDocsCount": sum(r["docsComplete"] for r in rows),
                    "probationHighlight": ", ".join(r["shortName"] for r in trial[:3]),
                    "avgTenureYears": f"{years:.1f} ýyl",
                    "oldestSince": f"Iň köne işgär: {day(min(started))}" if started else "",
                },
                "hidden": self.hidden,
                "employees": rows,
            }
        )

    @extend_schema(request=HrEmployeeInput, responses={201: OpenApiTypes.OBJECT})
    @transaction.atomic
    def post(self, request):
        data = self.read(HrEmployeeInput)
        trial = data["contractType"] == File.Contract.TRIAL
        facts = {
            "department": data["department"],
            "passport": passport_text(data.get("passport", "")),
            "birth_date": data.get("birthDate"),
            "contract_type": data["contractType"],
            "state": File.State.TRIAL if trial else File.State.ACTIVE,
        }
        if self.sees_salary:
            facts["base_salary"] = data.get("baseSalaryTmt")
        staff, password = create_employee(
            request.user, data["fullName"], data["phone"], data["roleTitle"], **facts
        )
        message = created_message(display_name(staff), password)
        if data.get("baseSalaryTmt") and not self.sees_salary:
            message += " Aýlyk ýazylmady: aýlyga rugsadyňyz ýok."
        return Response(
            {
                "success": True,
                "employee": employee_payload(roster().get(pk=staff.pk), self.sees_salary),
                "temporaryPassword": password or None,
                "message": message,
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class EmployeeView(HrView):
    @extend_schema(operation_id="app_hr_employee")
    def get(self, request, pk: int):
        return Response(employee_payload(get_object_or_404(roster(), pk=pk), self.sees_salary))

    @extend_schema(request=EmployeeChange)
    @transaction.atomic
    def patch(self, request, pk: int):
        staff = get_object_or_404(roster(), pk=pk)
        data = self.read(EmployeeChange, context={"staff": staff}, partial=True)
        if "baseSalaryTmt" in data and not self.sees_salary:
            self.permission_denied(request, message="Aýlygy üýtgetmäge rugsadyňyz ýok.")
        if "fullName" in data:
            first, _, last = data["fullName"].strip().partition(" ")
            staff.first_name, staff.last_name = first[:150], last.strip()[:150]
        if "phone" in data:
            staff.phone_number = data["phone"]
        staff.save(update_fields=["first_name", "last_name", "phone_number"])
        names = {
            "roleTitle": "position", "department": "department", "birthDate": "birth_date",
            "hiredDate": "hired_on", "contractType": "contract_type", "status": "state",
            "contractNumber": "contract_number", "baseSalaryTmt": "base_salary",
        }
        values = {field: data[key] for key, field in names.items() if key in data}
        if "passport" in data:
            values["passport"] = passport_text(data["passport"])
        save_file(file_of(staff), request.user, **values)
        return Response(
            {
                "success": True,
                "employee": employee_payload(roster().get(pk=pk), self.sees_salary),
                "message": "Şahsy iş maglumatlary täzelendi",
            }
        )


# ---------------------------------------------------------------- documents


def check_file(file):
    """PDF, JPG or PNG by content, whatever the name says."""
    if file.size > MAX_FILE:
        raise serializers.ValidationError("Faýl iň köp 10 MB bolmaly.")
    start = file.read(16)
    file.seek(0)
    kind = next((name for mark, name in SIGNATURES.items() if start.startswith(mark)), None)
    if kind is None:
        raise serializers.ValidationError("Diňe PDF, JPG ýa-da PNG faýly.")
    file.name = f"document.{kind}"
    return file


class DocumentInput(serializers.Serializer):
    title = serializers.CharField(max_length=255)
    employeeId = serializers.IntegerField(
        error_messages={"required": "Işgäri saýlaň (employeeId)."}
    )
    kind = serializers.ChoiceField(choices=Kind.values, required=False)
    file = serializers.FileField(
        error_messages={"required": "Faýl gelmedi. Programma faýlyň özüni ugratmaly."}
    )

    def validate_file(self, file):
        return check_file(file)


def guess_kind(title: str) -> str:
    text = title.casefold()
    if "pasport" in text:
        return Kind.PASSPORT
    return Kind.CONTRACT if "şertnama" in text else Kind.OTHER


@extend_schema(tags=["App: HR"], responses={201: OpenApiTypes.OBJECT})
class DocumentUploadView(HrView):
    """`multipart/form-data`: file, title, employeeId and kind (passport, contract, other)."""

    @extend_schema(request=DocumentInput)
    def post(self, request):
        data = self.read(DocumentInput)
        staff = get_object_or_404(roster(), pk=data["employeeId"])
        document = EmployeeDocument.objects.create(
            staff=staff,
            title=data["title"],
            kind=data.get("kind") or guess_kind(data["title"]),
            file=data["file"],
            uploaded_by=request.user,
        )
        return Response(
            {
                "success": True,
                "id": str(document.pk),
                "fileName": document.title,
                "message": f"{display_name(staff)}: \"{document.title}\" ýüklendi",
            },
            status=status.HTTP_201_CREATED,
        )


def private_file(file, name: str) -> FileResponse:
    if not file:
        raise Http404
    try:
        response = FileResponse(file.open("rb"), as_attachment=True, filename=name)
    except FileNotFoundError:
        raise Http404
    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"
    return response


def file_name(title: str, file) -> str:
    return f"{title}.{file.name.rsplit('.', 1)[-1]}" if file else title


class DocumentFileView(HrView):
    @extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.BINARY})
    def get(self, request, pk: int):
        document = get_object_or_404(EmployeeDocument, pk=pk, staff__in=employees())
        return private_file(document.file, file_name(document.title, document.file))


# ---------------------------------------------------------------- recruitment


def candidate_payload(row: Candidate) -> dict:
    payload = {
        "id": str(row.pk),
        "fullName": row.full_name,
        "phone": format_phone(row.phone),
        "vacancyId": str(row.vacancy_id),
        "vacancyTitle": row.vacancy.title,
        "experience": row.experience,
        "city": row.city,
        "appliedDate": day(timezone.localtime(row.created_at).date()),
        "status": row.state,
        "resumeFile": row.resume_name,
        "resumeUrl": f"/hr/candidates/{row.pk}/resume" if row.resume else None,
        "employeeId": str(row.staff_id) if row.staff_id else None,
    }
    if row.interview_at:
        payload["interviewAt"] = row.interview_at
    return payload


def vacancy_payload(row: Vacancy, count: int) -> dict:
    return {
        "id": str(row.pk),
        "title": row.title,
        "salaryLabel": row.salary_label,
        "candidatesCount": count,
        "status": "Aktiw" if row.is_open else "Ýapyk",
    }


class VacancyInput(serializers.Serializer):
    title = serializers.CharField(max_length=255)
    salaryLabel = serializers.CharField(max_length=100, required=False, allow_blank=True)


class VacancyChange(VacancyInput):
    status = serializers.ChoiceField(choices=("Aktiw", "Ýapyk"), required=False)


class CandidateInput(serializers.Serializer):
    vacancyId = serializers.IntegerField()
    fullName = serializers.CharField(max_length=300)
    phone = serializers.CharField(max_length=30)
    experience = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    resume = serializers.FileField(required=False)

    def validate_phone(self, value):
        phone = normalize_phone(value)
        if not re.fullmatch(r"\+\d{10,15}", phone):
            raise serializers.ValidationError("Telefon belgisini dogry giriziň.")
        return phone

    def validate_resume(self, file):
        self.context["resume_name"] = file.name[:255]
        return check_file(file)


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class RecruitmentView(HrView):
    def get(self, request):
        people = list(Candidate.objects.select_related("vacancy")[:500])
        vacancies = list(Vacancy.objects.annotate(count=Count("candidates")))
        opened = [v for v in vacancies if v.is_open]
        talks = [c for c in people if c.state == State.INTERVIEW]
        month = Candidate.objects.filter(state=State.HIRED, decided_at__gte=start_of_month())
        names = list(month.order_by("-decided_at").values_list("full_name", flat=True))
        return Response(
            {
                "kpi": {
                    "openVacancies": len(opened),
                    "vacancySummary": ", ".join(v.title for v in opened[:3]),
                    "totalCandidates": Candidate.objects.count(),
                    "newThisWeek": Candidate.objects.filter(
                        created_at__gte=timezone.now() - timedelta(days=7)
                    ).count(),
                    # Interview times are free text, so these are all planned interviews
                    "interviewsThisWeek": len(talks),
                    "interviewScheduleNote": ", ".join(c.interview_at for c in talks[:2]),
                    "hiredThisMonth": len(names),
                    "hiredHighlight": short_name(names[0]) if names else "",
                },
                "candidates": [candidate_payload(c) for c in people],
                "vacancies": [vacancy_payload(v, v.count) for v in vacancies],
            }
        )


@extend_schema(tags=["App: HR"], responses={201: OpenApiTypes.OBJECT})
class VacancyListView(HrView):
    @extend_schema(request=VacancyInput)
    def post(self, request):
        data = self.read(VacancyInput)
        row = Vacancy.objects.create(
            title=data["title"], salary_label=data.get("salaryLabel", ""), created_by=request.user
        )
        return Response(
            {
                "success": True,
                "vacancy": vacancy_payload(row, 0),
                "message": f"\"{row.title}\" wakansiýasy açyldy",
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class VacancyView(HrView):
    """Not in the contract: closing a vacancy or correcting it."""

    @extend_schema(request=VacancyChange)
    def patch(self, request, pk: int):
        row = get_object_or_404(Vacancy, pk=pk)
        data = self.read(VacancyChange, partial=True)
        row.title = data.get("title", row.title)
        row.salary_label = data.get("salaryLabel", row.salary_label)
        if "status" in data:
            row.is_open = data["status"] == "Aktiw"
        row.save()
        return Response(
            {
                "success": True,
                "vacancy": vacancy_payload(row, row.candidates.count()),
                "message": f"\"{row.title}\" täzelendi",
            }
        )


@extend_schema(tags=["App: HR"], responses={201: OpenApiTypes.OBJECT})
class CandidateListView(HrView):
    """Not in the contract: without it no candidate could ever appear."""

    @extend_schema(request=CandidateInput)
    def post(self, request):
        context = {}
        data = self.read(CandidateInput, context=context)
        vacancy = Vacancy.objects.filter(pk=data["vacancyId"], is_open=True).first()
        if vacancy is None:
            raise serializers.ValidationError({"vacancyId": "Beýle açyk wakansiýa ýok."})
        row = Candidate.objects.create(
            vacancy=vacancy,
            full_name=data["fullName"],
            phone=data["phone"],
            experience=data.get("experience", ""),
            city=data.get("city", ""),
            resume=data.get("resume") or "",
            resume_name=context.get("resume_name", ""),
            created_by=request.user,
        )
        return Response(
            {
                "success": True,
                "candidate": candidate_payload(row),
                "message": f"{row.full_name} kandidat hökmünde goşuldy",
            },
            status=status.HTTP_201_CREATED,
        )


class CandidateResumeView(HrView):
    @extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.BINARY})
    def get(self, request, pk: int):
        row = get_object_or_404(Candidate, pk=pk)
        return private_file(row.resume, file_name(f"{row.full_name} CV", row.resume))


class CandidateActionInput(serializers.Serializer):
    interviewAt = serializers.CharField(
        max_length=100, required=False, allow_blank=True, allow_null=True
    )


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class CandidateActionView(HrView):
    """`interview`, `hire` or `reject`. Hiring opens the person's employee file."""

    @extend_schema(request=CandidateActionInput, operation_id="app_hr_candidate_action")
    @transaction.atomic
    def post(self, request, pk: int, action: str):
        if action not in ("interview", "hire", "reject"):
            raise Http404
        data = self.read(CandidateActionInput)
        # Lock the row first and read the vacancy after it
        row = get_object_or_404(Candidate.objects.select_for_update(), pk=pk)
        if row.state in (State.HIRED, State.REJECTED):
            raise AlreadyDecided(f"{row.full_name}: {row.state}.")
        password = ""
        if action == "interview":
            row.state, row.interview_at = State.INTERVIEW, data.get("interviewAt") or ""
            message = f"{row.full_name} üçin söhbetdeşlik bellendi"
        elif action == "reject":
            row.state, row.decided_at = State.REJECTED, timezone.now()
            message = f"{row.full_name} kandidaturasy ret edildi"
        else:
            try:
                phone = login_phone(row.phone)
            except serializers.ValidationError as error:
                raise serializers.ValidationError({"phone": error.detail})
            row.staff, password = create_employee(
                request.user, row.full_name, phone, row.vacancy.title,
                contract_type=File.Contract.TRIAL, state=File.State.TRIAL,
            )
            row.state, row.decided_at = State.HIRED, timezone.now()
            message = created_message(row.full_name, password)
        row.save()
        return Response(
            {
                "success": True,
                "message": message,
                "candidate": candidate_payload(row),
                "temporaryPassword": password or None,
            }
        )


# ---------------------------------------------------------------- KPI and payroll


def read_payroll_month(text: str | None) -> date:
    """The app sends the label itself: "Dekabr 2026". 2026-12 works too."""
    text = (text or "").strip()
    return next(
        (m for m in recent_months() if text in (month_label(m), f"{m:%Y-%m}")), this_month()
    )


def average(values: list[float]) -> float:
    return round(sum(values) / len(values), 1) if values else 0


def month_kpi(sellers) -> dict[int, float]:
    """Plan completion of sellers who have a plan; nothing else is measured yet."""
    return {s.staff.pk: s.percent for s in sellers if s.staff and s.plan}


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class PayrollKpiView(HrView):
    @extend_schema(parameters=[OpenApiParameter("month", OpenApiTypes.STR)])
    def get(self, request):
        month = read_payroll_month(request.query_params.get("month"))
        people, sellers = list(roster()), list_sellers(month)
        kpi = month_kpi(sellers)
        bonuses = staff_bonuses(month, sellers) if self.sees_salary else {}
        paid = (
            {row["account_code"]: row["paid"] for row in get_payroll(*month_days(month))}
            if self.sees_salary
            else {}
        )
        rows = [
            employee_payload(
                p, self.sees_salary, kpi.get(p.pk, 0),
                paid.get(p.tiger_account_code, 0) if p.tiger_account_code else 0,
                bonuses.get(p.pk, 0),
            )
            for p in people
        ]
        selling = [p for p in people if Panel.SATYJY in p.get_panels()]
        return Response(
            {
                "monthLabel": month_label(month),
                "availableMonths": [month_label(m) for m in recent_months()],
                "hidden": self.hidden,
                "kpi": {
                    "totalBaseSalaryTmt": money(sum(r["baseSalaryTmt"] for r in rows)),
                    "employeeCount": len(rows),
                    "totalBonusTmt": money(sum(r["bonusTmt"] for r in rows)),
                    "avgKpiPct": average(list(kpi.values())),
                    "turnoverPct": 0,
                },
                "departmentKpi": {
                    "salesPct": average(list(kpi.values())), "officePct": 0, "deliveryPct": 0,
                },
                "settlement": {
                    "attendanceApproved": False,
                    "kpiComplete": bool(selling) and all(p.pk in kpi for p in selling),
                    "advancesRecorded": False,
                    "approvalStatus": sheet_status(month),
                },
                "items": rows,
            }
        )


def sheet_status(month: date) -> str:
    if PayrollApproval.objects.filter(month=month).exists():
        return "Tassyklanan"
    sent = KpiSheet.objects.filter(month=month).exists()
    return "Buhgaltere ugradyldy" if sent else "Garaşylýar"


class MonthInput(serializers.Serializer):
    month = serializers.CharField(max_length=30, required=False, allow_blank=True)


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class PayrollSendView(HrView):
    """
    Freezes the month's results for the accountant and gives them a task. Salaries are not
    in it. It can be sent again until the accountant approves the month.
    """

    @extend_schema(request=MonthInput)
    @transaction.atomic
    def post(self, request):
        month = read_payroll_month(self.read(MonthInput).get("month"))
        if PayrollApproval.objects.filter(month=month).exists():
            raise AlreadyDecided(f"{month_label(month)} aýlygyny buhgalter eýýäm tassyklady.")
        kpi, people = month_kpi(list_sellers(month)), list(roster())
        rows = [
            {
                "staffId": p.pk,
                "accountCode": p.tiger_account_code,
                "fullName": display_name(p),
                "position": file_of(p).position or ", ".join(r.name for r in p.roles.all()),
                "status": file_of(p).state,
                "kpiPct": kpi.get(p.pk),
            }
            for p in people
        ]
        KpiSheet.objects.update_or_create(
            month=month,
            defaults={"rows": rows, "sent_by": request.user, "sent_at": timezone.now()},
        )
        accountants = [
            p for p in people if Panel.BUHGALTER in p.get_panels() and p.pk != request.user.pk
        ]
        if accountants:
            results = [f"• {r['fullName']}: {r['kpiPct']}%" for r in rows if r["kpiPct"] is not None]
            create_directive(
                request.user, accountants, "Buhgalter", PANEL_TITLES[Panel.BUHGALTER],
                "\n".join([f"{month_label(month)} KPI hasabaty taýýar: {len(rows)} işgär.", *results]),
            )
        return Response(
            {
                "success": True,
                "status": sheet_status(month),
                "message": f"{month_label(month)} KPI hasabaty buhgaltere iberildi"
                if accountants
                else f"{month_label(month)} KPI hasabaty ýatda saklandy. Işjeň buhgalter ýok.",
            }
        )


# ---------------------------------------------------------------- home


@extend_schema(tags=["App: HR"], responses={200: OpenApiTypes.OBJECT})
class DashboardView(HrView):
    def get(self, request):
        rows = [employee_payload(p, self.sees_salary) for p in roster()]
        complete = sum(r["docsComplete"] for r in rows)
        return Response(
            {
                "kpi": {
                    **staff_counts(rows),
                    "presentToday": 0,
                    "lateCount": 0,
                    "onLeaveCount": sum(r["status"] == File.State.AWAY for r in rows),
                    "openVacancies": Vacancy.objects.filter(is_open=True).count(),
                    "totalCandidates": Candidate.objects.count(),
                    "docsCompletionPct": round(100 * complete / len(rows)) if rows else 0,
                },
                "hidden": self.hidden,
                "employees": rows,
                "pendingRequests": [],
            }
        )


@extend_schema(exclude=True)
class LaterView(UnavailableView):
    """Attendance and leave: Dayanch decided to build them later."""

    panel = Panel.HR
    reason = "Gatnaşyk we rugsat bölümi heniz taýýar däl."

    def get(self, request, *args, **kwargs):
        return self.refuse(request)

    def post(self, request, *args, **kwargs):
        return self.refuse(request)

    def patch(self, request, *args, **kwargs):
        return self.refuse(request)
