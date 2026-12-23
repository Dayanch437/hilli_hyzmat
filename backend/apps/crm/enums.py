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


class Currency(models.TextChoices):
    TMT = "TMT", "TMT"
    USD = "USD", "USD"


class OrderStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PENDING_TIGER = "pending_tiger", "Pending Logo Tiger"
    ENTERED_IN_TIGER = "entered_in_tiger", "Entered in Logo Tiger"
    IN_DELIVERY = "in_delivery", "In Delivery"
    DELIVERED = "delivered", "Delivered"
    CANCELLED = "cancelled", "Cancelled"
