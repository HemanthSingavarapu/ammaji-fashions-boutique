from datetime import datetime
from typing import Optional, List, Any, Union
from pydantic import BaseModel, ConfigDict, Field, field_validator

# --- User Schemas ---
class UserBase(BaseModel):
    name: Optional[str] = None
    email: str
    mobile: Optional[str] = None
    role: str = "USER"
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None

class UserResponse(UserBase):
    id: int
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class AuthRequest(BaseModel):
    email: Optional[str] = None
    password: str
    device_info: Optional[str] = None
    force_logout: Optional[bool] = False

class RegisterRequest(BaseModel):
    name: Optional[str] = None
    email: str
    mobile: Optional[str] = None
    password: str
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None

class AuthResponse(BaseModel):
    token: str
    user: UserResponse

class ForgotPasswordVerifyRequest(BaseModel):
    email: str
    mobile: str

class ResetPasswordRequest(BaseModel):
    resetToken: str
    newPassword: str

class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None

# --- Category Schemas ---
class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = None
    image: Optional[str] = None
    active: bool = True

class CategoryCreate(CategoryBase):
    pass

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    image: Optional[str] = None
    active: Optional[bool] = None

class CategoryResponse(CategoryBase):
    id: int
    createdAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

# --- Design Schemas ---
class DesignBase(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    imageUrl: Optional[str] = None
    featured: bool = False
    active: bool = True
    categoryId: Optional[int] = None

class DesignCreate(DesignBase):
    pass

class DesignUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    imageUrl: Optional[str] = None
    featured: Optional[bool] = None
    active: Optional[bool] = None
    categoryId: Optional[int] = None
    category: Optional[CategoryResponse] = None

class DesignResponse(DesignBase):
    id: int
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None
    category: Optional[CategoryResponse] = None

    model_config = ConfigDict(from_attributes=True)

# --- Measurement Schemas ---
class MeasurementSchema(BaseModel):
    id: Optional[int] = None
    orderId: Optional[int] = None
    bust: Optional[float] = None
    waist: Optional[float] = None
    shoulder: Optional[float] = None
    blouseLength: Optional[float] = None
    sleeveLength: Optional[float] = None
    armhole: Optional[float] = None
    frontNeck: Optional[float] = None
    backNeck: Optional[float] = None
    otherMeasurements: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("bust", "waist", "shoulder", "blouseLength", "sleeveLength", "armhole", "frontNeck", "backNeck", mode="before")
    @classmethod
    def parse_float_or_empty(cls, v: Any) -> Optional[float]:
        if v is None or v == "":
            return None
        try:
            return float(v)
        except (ValueError, TypeError):
            return None

class UserMeasurementSchema(BaseModel):
    id: Optional[int] = None
    userId: Optional[int] = None
    bust: Optional[float] = None
    waist: Optional[float] = None
    shoulder: Optional[float] = None
    blouseLength: Optional[float] = None
    sleeveLength: Optional[float] = None
    armhole: Optional[float] = None
    frontNeck: Optional[float] = None
    backNeck: Optional[float] = None
    otherMeasurements: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("bust", "waist", "shoulder", "blouseLength", "sleeveLength", "armhole", "frontNeck", "backNeck", mode="before")
    @classmethod
    def parse_user_float_or_empty(cls, v: Any) -> Optional[float]:
        if v is None or v == "":
            return None
        try:
            return float(v)
        except (ValueError, TypeError):
            return None

# --- Order & History Schemas ---
class OrderStatusHistoryResponse(BaseModel):
    id: int
    orderId: Optional[int] = None
    status: str
    comment: Optional[str] = None
    updatedBy: Optional[str] = None
    createdAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class OrderRequest(BaseModel):
    designId: Optional[Union[int, str]] = None
    customDesignName: Optional[str] = None
    customDesignDetails: Optional[str] = None
    recipientName: Optional[str] = None
    recipientMobile: Optional[str] = None
    deliveryAddress: Optional[str] = None
    specialInstructions: Optional[str] = None
    measurementType: Optional[str] = "CUSTOM"
    sampleBlouseNotes: Optional[str] = None
    measurement: Optional[MeasurementSchema] = None
    courierOption: Optional[str] = None
    amount: Optional[float] = None
    paymentType: Optional[str] = None
    paidAmount: Optional[float] = None
    balanceAmount: Optional[float] = None
    transactionNumber: Optional[str] = None
    selectedAddonIds: Optional[List[str]] = None

    @field_validator("designId", mode="before")
    @classmethod
    def parse_design_id(cls, v: Any) -> Optional[int]:
        if v is None or v == "" or v == "custom":
            return None
        try:
            return int(v)
        except (ValueError, TypeError):
            return None

    @field_validator("amount", "paidAmount", "balanceAmount", mode="before")
    @classmethod
    def parse_amounts(cls, v: Any) -> Optional[float]:
        if v is None or v == "":
            return None
        try:
            return float(v)
        except (ValueError, TypeError):
            return None

class OrderResponse(BaseModel):
    id: int
    orderNumber: str
    userId: int
    designId: Optional[int] = None
    customDesignName: Optional[str] = None
    customDesignDetails: Optional[str] = None
    amount: float
    paidAmount: Optional[float] = None
    balanceAmount: Optional[float] = None
    courierOption: Optional[str] = None
    paymentType: Optional[str] = None
    transactionNumber: Optional[str] = None
    paymentStatus: str
    orderStatus: str
    recipientName: Optional[str] = None
    recipientMobile: Optional[str] = None
    deliveryAddress: Optional[str] = None
    specialInstructions: Optional[str] = None
    measurementType: Optional[str] = "CUSTOM"
    sampleBlouseNotes: Optional[str] = None
    refundStatus: Optional[str] = None
    refundInitiatedAt: Optional[datetime] = None
    alterationStatus: Optional[str] = None
    alterationIssue: Optional[str] = None
    alterationNote: Optional[str] = None
    alterationRequestedAt: Optional[datetime] = None
    balancePaymentStatus: Optional[str] = None
    balanceTransactionNumber: Optional[str] = None
    balancePaidAt: Optional[datetime] = None
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None
    user: Optional[UserResponse] = None
    design: Optional[DesignResponse] = None
    measurement: Optional[MeasurementSchema] = None
    statusHistory: Optional[List[OrderStatusHistoryResponse]] = []

    model_config = ConfigDict(from_attributes=True)

class UserAddressCreate(BaseModel):
    label: Optional[str] = "Home"
    name: str
    mobile: str
    houseNo: Optional[str] = ""
    street: Optional[str] = ""
    city: Optional[str] = ""
    state: Optional[str] = ""
    pincode: str
    isDefault: Optional[bool] = False

class UserAddressUpdate(BaseModel):
    label: Optional[str] = None
    name: Optional[str] = None
    mobile: Optional[str] = None
    houseNo: Optional[str] = None
    street: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    isDefault: Optional[bool] = None

class UserAddressResponse(BaseModel):
    id: int
    userId: int
    label: Optional[str] = "Home"
    name: str
    mobile: str
    houseNo: Optional[str] = ""
    street: Optional[str] = ""
    city: Optional[str] = ""
    state: Optional[str] = ""
    pincode: str
    isDefault: bool = False
    createdAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

# --- Payment Schemas ---
class UtrSubmitRequest(BaseModel):
    orderId: int
    utrNumber: str
    paymentType: Optional[str] = "ADVANCE_20"

class PaymentVerificationRequest(BaseModel):
    verified: bool
    rejectionReason: Optional[str] = None

class RazorpayCreateOrderRequest(BaseModel):
    orderId: int
    paymentType: Optional[str] = "ADVANCE_20"

class RazorpayVerifyRequest(BaseModel):
    orderId: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    paymentType: Optional[str] = "ADVANCE_20"

class PaymentResponse(BaseModel):
    id: int
    orderId: int
    paymentReference: str
    amount: float
    paymentMethod: str
    status: str
    verifiedBy: Optional[str] = None
    verifiedAt: Optional[datetime] = None
    rejectionReason: Optional[str] = None
    createdAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

# --- Carousel Slide Schemas ---
class CarouselSlideBase(BaseModel):
    eyebrow: Optional[str] = "AMMAJI ATELIER • VISAKHAPATNAM"
    title: str
    subtitle: Optional[str] = None
    ctaText: Optional[str] = "EXPLORE DESIGNS"
    ctaLink: Optional[str] = "/catalogue"
    imageUrl: str
    displayOrder: int = 0
    active: bool = True

class CarouselSlideCreate(CarouselSlideBase):
    pass

class CarouselSlideUpdate(BaseModel):
    eyebrow: Optional[str] = None
    title: Optional[str] = None
    subtitle: Optional[str] = None
    ctaText: Optional[str] = None
    ctaLink: Optional[str] = None
    imageUrl: Optional[str] = None
    displayOrder: Optional[int] = None
    active: Optional[bool] = None

class CarouselSlideResponse(CarouselSlideBase):
    id: int
    createdAt: Optional[datetime] = None
    updatedAt: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class UpiSettingsUpdate(BaseModel):
    upiVpa: str
    upiPayeeName: str
    lockAmountInQr: Optional[bool] = False

class UpiSettingsResponse(BaseModel):
    upiVpa: str
    upiPayeeName: str
    lockAmountInQr: bool = False
    upiConfigured: bool = False
    source: str = "env"

class StockApiKeyUpdate(BaseModel):
    apiKey: str

class AlterationRequestCreate(BaseModel):
    issue: str
    note: Optional[str] = ""

class AlterationStatusUpdate(BaseModel):
    status: str
    comment: Optional[str] = ""

class BalanceUtrSubmitRequest(BaseModel):
    utrNumber: str

class CheckoutAddonItem(BaseModel):
    id: str
    name: str
    price: float
    description: Optional[str] = ""
    previewStyle: Optional[str] = "custom"
    previewNote: Optional[str] = ""
    imageUrl: Optional[str] = ""
    active: bool = True

class CapacityNoticeConfig(BaseModel):
    enabled: bool = False
    title: Optional[str] = "Atelier Turnaround Notice"
    message: Optional[str] = ""

class StudioOptionItem(BaseModel):
    id: Optional[str] = None
    name: str
    label: str
    price: float = 0.0
    desc: Optional[str] = ""
    previewStyle: Optional[str] = ""
    active: bool = True

class StudioFabricItem(BaseModel):
    id: str
    label: str
    note: Optional[str] = ""
    color: Optional[str] = "#8B2635"
    price: float = 0.0
    active: bool = True

class StudioExtraRequirementItem(BaseModel):
    id: Optional[str] = None
    label: str
    price: float = 0.0
    desc: Optional[str] = ""
    active: bool = True

class StudioConfigSchema(BaseModel):
    basePrice: float = 1200.0
    paddingPrice: float = 250.0
    pipingPrice: float = 150.0
    frontNeckOptions: List[StudioOptionItem] = Field(default_factory=list)
    backDesignOptions: List[StudioOptionItem] = Field(default_factory=list)
    sleeveOptions: List[StudioOptionItem] = Field(default_factory=list)
    fabricOptions: List[StudioFabricItem] = Field(default_factory=list)
    extraRequirements: List[StudioExtraRequirementItem] = Field(default_factory=list)

class StorefrontConfigResponse(BaseModel):
    addons: List[CheckoutAddonItem]
    capacityNotice: CapacityNoticeConfig
    studioConfig: Optional[StudioConfigSchema] = None

class StorefrontConfigUpdate(BaseModel):
    addons: Optional[List[CheckoutAddonItem]] = None
    capacityNotice: Optional[CapacityNoticeConfig] = None
    studioConfig: Optional[StudioConfigSchema] = None
