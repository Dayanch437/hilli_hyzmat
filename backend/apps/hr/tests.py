from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from hr.enums import Status
from hr.models import Task
from users.enums import Roles
from users.models import Role, Staff


class TaskApiTests(APITestCase):
    def setUp(self):
        self.baslyk_role, _ = Role.objects.get_or_create(name=Roles.BASLYK)
        self.baslyk = Staff.objects.create_user(username="boss_hr", password="Password123!")
        self.baslyk.roles.add(self.baslyk_role)

        self.worker_1 = Staff.objects.create_user(username="worker_1", password="Password123!")
        self.worker_2 = Staff.objects.create_user(username="worker_2", password="Password123!")

    def test_task_lifecycle_and_visibility(self):
        # Baslyk creates one private task for worker_1 and one public task
        self.client.force_authenticate(user=self.baslyk)
        priv_res = self.client.post(
            reverse("task-list"),
            {"title": "Private Task", "assigned_to_ids": [self.worker_1.id], "is_public": False},
            format="json",
        )
        self.assertEqual(priv_res.status_code, status.HTTP_201_CREATED)
        priv_id = priv_res.data["id"]

        pub_res = self.client.post(
            reverse("task-list"),
            {"title": "Unload Truck", "is_public": True},
            format="json",
        )
        self.assertEqual(pub_res.status_code, status.HTTP_201_CREATED)
        pub_id = pub_res.data["id"]

        # worker_2 sees only the public task, cannot view private task
        self.client.force_authenticate(user=self.worker_2)
        list_res = self.client.get(reverse("task-list"))
        self.assertEqual([t["id"] for t in list_res.data], [pub_id])
        self.assertEqual(
            self.client.get(reverse("task-detail", kwargs={"pk": priv_id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # worker_2 takes public task, then worker_1 joins, worker_2 leaves, worker_1 finishes
        take_res = self.client.post(reverse("task-take", kwargs={"pk": pub_id}))
        self.assertEqual(take_res.status_code, status.HTTP_200_OK)
        self.assertEqual(take_res.data["status"], Status.IN_PROGRESS)

        self.client.force_authenticate(user=self.worker_1)
        self.assertEqual(
            self.client.post(reverse("task-take", kwargs={"pk": pub_id})).status_code,
            status.HTTP_200_OK,
        )

        self.client.force_authenticate(user=self.worker_2)
        leave_res = self.client.post(reverse("task-leave", kwargs={"pk": pub_id}))
        self.assertEqual(leave_res.status_code, status.HTTP_200_OK)
        self.assertEqual([u["username"] for u in leave_res.data["assigned_to"]], ["worker_1"])

        self.client.force_authenticate(user=self.worker_1)
        finish_res = self.client.post(reverse("task-finish", kwargs={"pk": pub_id}))
        self.assertEqual(finish_res.status_code, status.HTTP_200_OK)
        self.assertEqual(finish_res.data["status"], Status.COMPLETED)
        self.assertIsNotNone(finish_res.data["finished_at"])

        # Soft delete by Baslyk
        self.client.force_authenticate(user=self.baslyk)
        self.assertEqual(
            self.client.delete(reverse("task-detail", kwargs={"pk": priv_id})).status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(Task.objects.filter(pk=priv_id).exists())
        self.assertTrue(Task.all_objects.filter(pk=priv_id, is_deleted=True).exists())

    def test_public_task_is_readable_but_not_editable_by_uninvolved_staff(self):
        task = Task.objects.create(title="Unload Truck", is_public=True, created_by=self.baslyk)
        url = reverse("task-detail", kwargs={"pk": task.pk})

        self.client.force_authenticate(user=self.worker_1)
        self.assertEqual(self.client.get(url).status_code, status.HTTP_200_OK)

        for res in (
            self.client.patch(url, {"title": "Hacked"}, format="json"),
            self.client.delete(url),
            self.client.post(reverse("task-finish", kwargs={"pk": task.pk})),
            self.client.post(reverse("task-leave", kwargs={"pk": task.pk})),
        ):
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        task.refresh_from_db()
        self.assertEqual((task.title, task.status), ("Unload Truck", Status.PENDING))
