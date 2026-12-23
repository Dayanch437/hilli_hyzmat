from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import Staff


class ChatApiTests(APITestCase):
    def setUp(self):
        self.alice = Staff.objects.create_user(username="alice_chat", password="Password123!")
        self.bob = Staff.objects.create_user(username="bob_chat", password="Password123!")
        self.outsider = Staff.objects.create_user(username="outsider_chat", password="Password123!")

    def test_dm_reuse_messages_read_and_isolation(self):
        self.client.force_authenticate(user=self.alice)
        r1 = self.client.post(
            reverse("chat-room-list"),
            {"is_group": False, "participant_ids": [self.bob.id]},
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        room_id = r1.data["id"]

        # Creating same 1-on-1 DM again reuses the existing room
        r2 = self.client.post(
            reverse("chat-room-list"),
            {"is_group": False, "participant_ids": [self.bob.id]},
            format="json",
        )
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(r2.data["id"], room_id)

        # Alice sends a message
        msg_res = self.client.post(
            reverse("chat-room-messages", kwargs={"pk": room_id}),
            {"text": "Salam Bob!"},
            format="json",
        )
        self.assertEqual(msg_res.status_code, status.HTTP_201_CREATED)

        # Outsider cannot see room or messages
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(len(self.client.get(reverse("chat-room-list")).data), 0)
        self.assertEqual(
            self.client.get(reverse("chat-room-messages", kwargs={"pk": room_id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Bob sees 1 unread message, then marks read -> 0 unread
        self.client.force_authenticate(user=self.bob)
        bob_rooms = self.client.get(reverse("chat-room-list")).data
        self.assertEqual(len(bob_rooms), 1)
        self.assertEqual(bob_rooms[0]["unread_count"], 1)

        read_res = self.client.post(reverse("chat-room-mark-read", kwargs={"pk": room_id}))
        self.assertEqual(read_res.status_code, status.HTTP_200_OK)
        self.assertEqual(read_res.data["marked_read"], 1)

        bob_rooms_after = self.client.get(reverse("chat-room-list")).data
        self.assertEqual(bob_rooms_after[0]["unread_count"], 0)
