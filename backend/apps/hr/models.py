from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from users.enums import Panel
from utils.files import private_storage
from utils.models import BaseModel
from .enums import Status


class Task(BaseModel):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )

    taken_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    deadline = models.DateTimeField(null=True, blank=True)

    assigned_to = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="tasks",
    )
    is_public = models.BooleanField(default=False, db_index=True)
    is_urgent = models.BooleanField(default=False)
    # Directives are tasks from management; every recipient has a TaskProgress row.
    is_directive = models.BooleanField(default=False, db_index=True)
    audience = models.CharField(max_length=255, blank=True)
    audience_role = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def clean(self):
        super().clean()
        if self.taken_at and self.finished_at and self.finished_at < self.taken_at:
            raise ValidationError(
                {"finished_at": "Finished time cannot be earlier than taken time."}
            )

    def take(self, staff):
        self.assigned_to.add(staff)
        update_fields = []
        if self.status == Status.PENDING:
            self.status = Status.IN_PROGRESS
            update_fields.append("status")
        if self.taken_at is None:
            self.taken_at = timezone.now()
            update_fields.append("taken_at")
        if update_fields:
            update_fields.append("updated_at")
            self.save(update_fields=update_fields)

    def leave(self, staff):
        self.assigned_to.remove(staff)

    def finish(self):
        self.status = Status.COMPLETED
        self.finished_at = timezone.now()
        self.save(update_fields=["status", "finished_at", "updated_at"])

    @property
    def is_overdue(self) -> bool:
        return bool(
            self.deadline
            and self.deadline < timezone.now()
            and self.status not in (Status.COMPLETED, Status.CANCELLED)
        )

    def __str__(self):
        return self.title


class TaskProgress(models.Model):
    """How far one recipient of a directive is; the task closes when all are done."""

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="progress")
    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="task_progress"
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    seen_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    report_note = models.TextField(blank=True)
    photo_name = models.CharField(max_length=255, blank=True)
    sub_steps = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["task", "staff"], name="unique_progress_per_task_staff")
        ]

    def start(self):
        if self.status != Status.PENDING:
            return
        self.status = Status.IN_PROGRESS
        self.save(update_fields=["status"])
        if self.task.status == Status.PENDING:
            self.task.status = Status.IN_PROGRESS
            self.task.taken_at = timezone.now()
            self.task.save(update_fields=["status", "taken_at", "updated_at"])

    def complete(self):
        if self.status != Status.COMPLETED:
            self.status = Status.COMPLETED
            self.finished_at = timezone.now()
        self.save()
        if not self.task.progress.exclude(status=Status.COMPLETED).exists():
            self.task.finish()
        elif self.task.status == Status.PENDING:
            self.task.status = Status.IN_PROGRESS
            self.task.save(update_fields=["status", "updated_at"])

    def __str__(self):
        return f"{self.task} - {self.staff} ({self.status})"


class ChecklistTemplate(models.Model):
    """A daily duty of everyone in a panel. Baslyk edits these in the admin site."""

    class Phase(models.TextChoices):
        MORNING = "morning", "Morning"
        MIDDAY = "midday", "Midday"
        CLOSING = "closing", "Closing"

    panel = models.CharField(max_length=20, choices=Panel.choices, db_index=True)
    title = models.CharField(max_length=255)
    goal = models.CharField(max_length=500, blank=True)
    category = models.CharField(max_length=50, blank=True)
    department = models.CharField(max_length=100, blank=True)
    phase = models.CharField(max_length=10, choices=Phase.choices, default=Phase.MORNING)
    deadline = models.TimeField(null=True, blank=True)
    steps = models.TextField(blank=True, help_text="One step per line")
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.panel}: {self.title}"


class ChecklistEntry(models.Model):
    """One person's copy of a duty for one day."""

    template = models.ForeignKey(ChecklistTemplate, on_delete=models.CASCADE, related_name="entries")
    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="checklist_entries"
    )
    date = models.DateField(db_index=True)
    steps = models.JSONField(default=list)
    completed_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True)
    photo_name = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["template__order", "template_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["template", "staff", "date"], name="unique_checklist_entry_per_day"
            )
        ]


class EmployeeFile(models.Model):
    """What the HR department keeps about a person; the login account is the Staff itself."""

    class Department(models.TextChoices):
        SALES = "sales", "Sales"
        OFFICE = "office", "Office"
        DELIVERY = "delivery", "Delivery"

    class Contract(models.TextChoices):
        PERMANENT = "Möhletsiz", "Permanent"
        TRIAL = "Synag 3 aý", "Three months of probation"

    class State(models.TextChoices):
        ACTIVE = "Aktiw", "Active"
        TRIAL = "Synagda", "On probation"
        AWAY = "Rugsatda", "On leave"

    staff = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="hr_file"
    )
    department = models.CharField(max_length=10, choices=Department.choices, blank=True)
    position = models.CharField(max_length=255, blank=True)
    contract_type = models.CharField(
        max_length=20, choices=Contract.choices, default=Contract.PERMANENT
    )
    contract_number = models.CharField(max_length=64, blank=True)
    state = models.CharField(max_length=10, choices=State.choices, default=State.ACTIVE)
    hired_on = models.DateField(null=True, blank=True)
    birth_date = models.DateField(null=True, blank=True)
    passport = models.CharField(max_length=64, blank=True)
    base_salary = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.staff}: {self.position}"


class EmployeeDocument(models.Model):
    """A scan in private storage: only HR and Baslyk can open it."""

    class Kind(models.TextChoices):
        PASSPORT = "passport", "Passport"
        CONTRACT = "contract", "Contract"
        OTHER = "other", "Other"

    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="hr_documents"
    )
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.OTHER)
    title = models.CharField(max_length=255)
    file = models.FileField(upload_to="hr/%Y/%m/", storage=private_storage)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at", "-id"]


class Vacancy(models.Model):
    title = models.CharField(max_length=255)
    salary_label = models.CharField(max_length=100, blank=True)
    is_open = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_open", "-created_at", "-id"]
        verbose_name_plural = "vacancies"

    def __str__(self):
        return self.title


class Candidate(models.Model):
    class State(models.TextChoices):
        NEW = "Täze", "New"
        INTERVIEW = "Söhbetdeşlik", "Interview"
        HIRED = "Kabul edildi", "Hired"
        REJECTED = "Ret edildi", "Rejected"

    vacancy = models.ForeignKey(Vacancy, on_delete=models.PROTECT, related_name="candidates")
    full_name = models.CharField(max_length=300)
    phone = models.CharField(max_length=20, blank=True)
    experience = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100, blank=True)
    resume = models.FileField(upload_to="hr/%Y/%m/", storage=private_storage, blank=True)
    resume_name = models.CharField(max_length=255, blank=True)
    state = models.CharField(max_length=20, choices=State.choices, default=State.NEW)
    interview_at = models.CharField(max_length=100, blank=True)  # free text in the app
    # The account made when the candidate was hired
    staff = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.full_name


class KpiSheet(models.Model):
    """The month's results as HR sent them to the accountant; later changes do not alter it."""

    month = models.DateField(unique=True)
    rows = models.JSONField(default=list)
    sent_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    sent_at = models.DateTimeField()
