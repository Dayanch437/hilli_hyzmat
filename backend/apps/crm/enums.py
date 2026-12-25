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


class VisitKind(models.TextChoices):
    VISIT = "visit", "Visit"
    INQUIRY = "inquiry", "Price inquiry"


class OrderStatus(models.TextChoices):
    """The path of a sale made in the app: seller, cashier, warehouse, driver."""

    PENDING_PAYMENT = "pending_payment", "Waiting for payment"
    PAID = "paid", "Paid, waiting for warehouse"
    PREPARED = "prepared", "Being prepared"
    LOADED = "loaded", "Loaded"
    ON_WAY = "on_way", "On the way"
    INSTALLED = "installed", "Installed"
    COMPLETED = "completed", "Completed"
    REJECTED = "rejected", "Rejected by cashier"


class PaymentMethod(models.TextChoices):
    CASH = "cash", "Nagt"
    CARD_TERMINAL = "card_terminal", "Karta terminal"
    CARD_ONLINE = "card_online", "Karta (Onlaýn)"
    BANK_TRANSFER = "bank_transfer", "Bank geçirim"
    INSTALLMENT = "installment", "Garaşaryna"


class OrderSource(models.TextChoices):
    SELLER = "seller", "Seller"
    CASHIER = "cashier", "Entered by cashier"


class DecisionStatus(models.TextChoices):
    PENDING = "pending", "Waiting for a decision"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class CustomerKind(models.TextChoices):
    """The app's own names; Tiger does not tell these apart."""

    VIP = "VIP Müşderi", "VIP"
    CORPORATE = "Korporatiw", "Company"
    RETAIL = "Bölekleýin", "Retail"
