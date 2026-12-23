from django.db import models


class LeadSource(models.TextChoices):
    INSTAGRAM = "instagram", "Instagram"
    PHONE = "phone", "Phone"
    WALK_IN = "walk_in", "Walk-in"
    REFERRAL = "referral", "Referral"
    OTHER = "other", "Other"


class LeadStage(models.TextChoices):
    NEW = "new", "New"
    CONTACTED = "contacted", "Contacted"
    NEGOTIATION = "negotiation", "Negotiation"
    WON = "won", "Won"
    LOST = "lost", "Lost"


class DeliveryStatus(models.TextChoices):
    PENDING = "pending", "Pending Pickup"
    PICKED_UP = "picked_up", "Picked Up"
    IN_TRANSIT = "in_transit", "In Transit"
    DELIVERED = "delivered", "Delivered"
    CANCELLED = "cancelled", "Cancelled"
