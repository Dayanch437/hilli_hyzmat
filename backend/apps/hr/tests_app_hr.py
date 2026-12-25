"""Saýlan app step 7: HR. Attendance and leave are not built."""

import json
import tempfile
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone

from crm.models import PayrollApproval
from crm.tests_app_orders import OrderBase
from hr.models import Candidate, EmployeeDocument, EmployeeFile, KpiSheet, Task
from users.enums import Roles
from users.models import Role, Staff
from users.tests_app_api import API, make_staff

NEW = {"fullName": "Kemal Orazow", "roleTitle": "Satyjy", "department": "sales", "phone": "+993 61 00-00-01",
       "passport": "I-AŞ 700123", "birthDate": "18.11.1993", "contractType": "Synag 3 aý", "baseSalaryTmt": 4321}


def pdf(name="scan.pdf", data=b"%PDF-1.4 x"):
    return SimpleUploadedFile(name, data)


class HrBase(OrderBase):
    def setUp(self):
        super().setUp()
        self.hr = make_staff("gozel", Roles.ISGARLER_BOLUMI, first_name="Gözel", last_name="Mämmedowa")
        self.accountant = make_staff("maral", Roles.BASH_BUGALTER)
        Staff.objects.filter(pk=self.seller.pk).update(tiger_salesman_ref=5, tiger_account_code="335.5")
        for target, value in (
            ("api.v1.app.sellers.get_sales_by_seller", [{"ref": 5, "code": "M", "name": "M", "net_revenue": 9000.0, "invoice_count": 3}]),
            ("api.v1.app.hr.get_payroll", [{"account_code": "335.5", "name": "M", "accrued": 0.0, "paid": 777.0}]),
            ("api.v1.app.accountant.get_payroll", []),
        ):
            patcher = patch(target, return_value=value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def get(self, path, user=None, code=200):
        res = self.do(user or self.hr, "get", f"/hr/{path}")
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def send(self, method, path, data=None, user=None, code=200):
        res = self.do(user or self.hr, method, f"/hr/{path}", data or {})
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def upload(self, path, user=None, code=201, **data):
        self.client.force_authenticate(user or self.hr)
        res = self.client.post(f"{API}/hr/{path}", data, format="multipart")
        self.assertEqual(res.status_code, code, res.data)
        return res.data

    def allow_salary(self):
        role = Role.objects.get(name=Roles.ISGARLER_BOLUMI)
        role.access = {**role.access, "accountingPayroll": True}
        role.save()


class AccessTests(HrBase):
    def test_only_hr_and_baslyk(self):
        for page in ("dashboard", "employees", f"employees/{self.seller.pk}", "recruitment", "payroll-kpi", "settings", "profile"):
            self.get(page), self.get(page, self.boss)
            for user in (self.seller, self.cashier, self.accountant, self.driver):
                self.get(page, user, code=403)

    def test_salary_is_hidden_until_baslyk_allows(self):
        made = self.send("post", "employees", NEW, code=201)
        self.assertIn("Aýlyk ýazylmady", made["message"])
        file = EmployeeFile.objects.get(staff_id=made["employee"]["id"])
        self.assertIsNone(file.base_salary)
        EmployeeFile.objects.update(base_salary=4321)
        pages = json.dumps([self.get("employees"), self.get("dashboard"), self.get("payroll-kpi")], default=str)
        self.assertNotIn("4321", pages)
        self.assertNotIn("777", pages)
        self.assertIn("salary", self.get("employees")["hidden"])
        self.send("patch", f"employees/{file.staff_id}", {"baseSalaryTmt": 1}, code=403)
        self.allow_salary()
        page = self.get("payroll-kpi")
        self.assertEqual((page["kpi"]["totalBaseSalaryTmt"], page["hidden"]), (4321, ["attendance", "leave"]))
        self.assertEqual({r["fullName"]: r["advanceTmt"] for r in page["items"]}["Merdan K."], 777)
        self.send("patch", f"employees/{file.staff_id}", {"baseSalaryTmt": 5000})
        self.assertEqual(self.get(f"employees/{file.staff_id}")["baseSalaryTmt"], 5000)

    def test_baslyk_is_not_an_employee_here(self):
        self.assertNotIn("Döwran S.", [e["fullName"] for e in self.get("employees")["employees"]])
        self.get(f"employees/{self.boss.pk}", code=404)
        self.send("patch", f"employees/{self.boss.pk}", {"fullName": "X"}, code=404)

    def test_attendance_and_leave_say_not_available(self):
        for method, path in (("get", "attendance"), ("post", "attendance/mark"), ("post", "attendance/approve-monthly"),
                             ("patch", "attendance/schedule"), ("get", "leave-documents"), ("post", "leave-documents"),
                             ("post", "requests/1/approve"), ("get", "tabel/export")):
            self.assertEqual(self.send(method, path, code=409)["code"], "not_available")


class EmployeeTests(HrBase):
    def test_new_seller_can_sign_in(self):
        made = self.send("post", "employees", NEW, code=201)
        row = made["employee"]
        self.assertEqual((row["status"], row["birthDate"], row["department"], row["hasLogin"]), ("Synagda", "18.11.1993", "sales", True))
        self.client.force_authenticate(None)
        res = self.login("+993 61 00-00-01", made["temporaryPassword"])
        self.assertEqual((res.status_code, res.data["user"]["role"], res.data["user"]["mustChangePassword"]), (200, "SATYJY", True))
        self.send("post", "employees", NEW, code=400)  # the phone is taken

    def test_hr_cannot_hand_out_money_or_office_roles(self):
        for number, title in enumerate(("Kassir", "Buhgalter", "Başlyk", "Baslyk", "Kommersial Direktor", "Aşpez"), 2):
            made = self.send("post", "employees", {**NEW, "roleTitle": title, "phone": f"+993 61 00-00-0{number}"}, code=201)
            staff = Staff.objects.get(pk=made["employee"]["id"])
            self.assertEqual((staff.roles.count(), made["temporaryPassword"], staff.has_usable_password()), (0, None, False), title)
        Role.objects.filter(name=Roles.SATYJY).update(access={"accountingPayroll": True})
        self.assertIsNone(self.send("post", "employees", {**NEW, "phone": "+993 61 00-00-09"}, code=201)["temporaryPassword"])

    def test_edit(self):
        path = f"employees/{self.seller.pk}"
        body = {"fullName": "Merdan Kakajanow", "roleTitle": "Satyjy Senior", "phone": "+993 65 12-34-56",
                "passport": "I-AŞ ", "birthDate": "", "contractType": "Möhletsiz", "status": "Rugsatda"}
        row = self.send("patch", path, body)["employee"]
        self.assertEqual((row["shortName"], row["roleTitle"], row["passport"], row["status"]), ("Merdan K.", "Satyjy Senior", "", "Rugsatda"))
        self.assertEqual(self.get("dashboard")["kpi"]["onLeaveCount"], 1)
        self.send("patch", path, {"phone": "65446688"}, code=400)  # the driver's
        self.send("patch", path, {"phone": "1"}, code=400)
        self.send("patch", path, {"birthDate": "31.02.1990"}, code=400)
        self.assertEqual(self.get(path)["roleTitle"], "Satyjy Senior")
        self.assertEqual(Staff.objects.get(pk=self.seller.pk).get_panels(), ["SATYJY"])  # a title is not a role

    def test_documents_are_private(self):
        with tempfile.TemporaryDirectory() as folder, override_settings(PRIVATE_MEDIA_ROOT=folder):
            pk = self.seller.pk
            self.send("post", "documents/upload", {"title": "Pasport", "employeeId": pk}, code=400)
            self.upload("documents/upload", code=400, title="x", employeeId=pk, file=pdf(data=b"MZ evil"))
            self.upload("documents/upload", code=404, title="x", employeeId=self.boss.pk, file=pdf())
            self.upload("documents/upload", title="Pasport nusgasy", employeeId=pk, file=pdf())
            self.assertFalse(self.get(f"employees/{pk}")["docsComplete"])
            self.upload("documents/upload", title="Zähmet şertnamasy", employeeId=pk, file=pdf())
            row = self.get(f"employees/{pk}")
            self.assertEqual((row["docsComplete"], len(row["documents"])), (True, 2))
            url = row["documentFiles"][0]["url"]
            res = self.do(self.hr, "get", url)
            self.assertEqual(b"".join(res.streaming_content), b"%PDF-1.4 x")
            self.assertEqual(self.do(self.seller, "get", url).status_code, 403)
        self.assertEqual({d.kind for d in EmployeeDocument.objects.all()}, {"passport", "contract"})


class HiringTests(HrBase):
    def candidate(self, title="Satyjy", phone="+993 62 00-00-01") -> str:
        vacancy = self.send("post", "vacancies", {"title": title, "salaryLabel": "4 000 TMT"}, code=201)["vacancy"]
        return self.send("post", "candidates", {"vacancyId": vacancy["id"], "fullName": "Selbi A", "phone": phone}, code=201)["candidate"]["id"]

    def test_from_vacancy_to_employee(self):
        pk = self.candidate()
        self.send("post", f"candidates/{pk}/interview", {"interviewAt": "19 Dekabr, 15:00"})
        page = self.get("recruitment")
        self.assertEqual((page["kpi"]["interviewsThisWeek"], page["candidates"][0]["interviewAt"], page["vacancies"][0]["candidatesCount"]), (1, "19 Dekabr, 15:00", 1))
        done = self.send("post", f"candidates/{pk}/hire", {"interviewAt": None})
        self.assertTrue(done["temporaryPassword"])
        row = self.get(f"employees/{done['candidate']['employeeId']}")
        self.assertEqual((row["fullName"], row["roleTitle"], row["status"]), ("Selbi A", "Satyjy", "Synagda"))
        for action in ("hire", "reject", "interview"):
            self.send("post", f"candidates/{pk}/{action}", code=409)
        self.assertEqual(self.get("recruitment")["kpi"]["hiredThisMonth"], 1)
        self.assertIn("Selbi A", self.get("profile")["recentActivities"][0]["text"])

    def test_hiring_someone_with_a_taken_phone_changes_nothing(self):
        pk = self.candidate(phone="65123456")
        self.send("post", f"candidates/{pk}/hire", code=400)
        self.assertEqual(Candidate.objects.get().state, "Täze")
        self.send("post", f"candidates/{pk}/fire", code=404)
        self.send("post", f"candidates/{pk}/reject")

    def test_closed_vacancy_and_resume(self):
        pk = self.get("recruitment")["vacancies"] or self.candidate()
        vacancy = self.get("recruitment")["vacancies"][0]["id"]
        with tempfile.TemporaryDirectory() as folder, override_settings(PRIVATE_MEDIA_ROOT=folder):
            body = {"vacancyId": vacancy, "fullName": "Mekan", "phone": "61000009"}
            made = self.upload("candidates", **body, resume=pdf("Mekan CV.pdf"))["candidate"]
            self.assertEqual(made["resumeFile"], "Mekan CV.pdf")
            self.assertEqual(self.do(self.hr, "get", made["resumeUrl"]).status_code, 200)
            self.assertEqual(self.do(self.seller, "get", made["resumeUrl"]).status_code, 403)
        self.send("patch", f"vacancies/{vacancy}", {"status": "Ýapyk"})
        self.send("post", "candidates", body, code=400)
        self.assertEqual(self.get("dashboard")["kpi"]["openVacancies"], 0)
        self.assertTrue(pk)


class KpiTests(HrBase):
    def test_sheet_reaches_the_accountant(self):
        director = make_staff("aman", Roles.KOMMERSIAL_DIREKTOR)
        self.do(director, "patch", f"/commercial/sellers/{self.seller.pk}/target", {"planTmt": 10000})
        page = self.get("payroll-kpi")
        self.assertEqual((page["kpi"]["avgKpiPct"], page["settlement"]["approvalStatus"], page["settlement"]["kpiComplete"]), (90, "Garaşylýar", False))
        older = page["availableMonths"][1]
        self.assertEqual(self.get(f"payroll-kpi?month={older}")["monthLabel"], older)
        self.assertEqual(self.send("post", "payroll-kpi/send-to-accountant")["status"], "Buhgaltere ugradyldy")
        task = Task.objects.get()
        self.assertEqual([p.pk for p in task.assigned_to.all()], [self.accountant.pk])
        self.assertIn("Merdan K.: 90.0%", task.description)
        Role.objects.filter(name=Roles.BASH_BUGALTER).update(access={"cashRegister": True, "accountingPayroll": True, "createEdit": True})
        sheet = self.do(self.accountant, "get", "/accountant/payroll").data["hrSheet"]
        self.assertEqual({r["fullName"]: r["kpiPct"] for r in sheet["rows"]}["Merdan K."], 90)
        self.send("post", "payroll-kpi/send-to-accountant")
        self.assertEqual(KpiSheet.objects.count(), 1)
        PayrollApproval.objects.create(month=timezone.localdate().replace(day=1), approved_by=self.accountant)
        self.send("post", "payroll-kpi/send-to-accountant", code=409)

    def test_settings_and_profile(self):
        data = self.send("patch", "settings", {"workSchedule": {"dailyHours": "08:30"}, "contractsAndLeave": {"autoGenerateContract": True}, "security": {"twoFactorEnabled": True}})["settings"]
        self.assertEqual((data["workSchedule"]["dailyHours"], data["contractsAndLeave"]["autoGenerateContract"], data["security"]["twoFactorEnabled"]), ("08:30", False, False))
        profile = self.send("patch", "profile", {"fullName": "Gözel M", "phone": "+993 65 77-88-99", "email": "", "schedule": "08:30"})["profile"]
        self.assertEqual((profile["shortName"], profile["schedule"], profile["salaryLabel"]), ("Gözel M.", "08:30", ""))
