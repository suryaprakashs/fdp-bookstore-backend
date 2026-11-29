# 02 — Domain Model
**Project:** Online eCommerce Bookstore  
**Version:** 1.0  **Date:** 2026-11-29

---

## 1. Bounded Context Map

```mermaid
flowchart TD
    subgraph Identity["Identity & Access (auth)"]
        U[User Aggregate]
    end
    subgraph Catalogue["Product Catalogue (catalogue)"]
        CAT[Category Aggregate]
        BOOK[Book Aggregate]
        PUB[Publisher Entity]
        AUTH[Author Entity]
    end
    subgraph Loyalty["Loyalty (loyalty)"]
        GP[GiftPointLedger Aggregate]
    end
    subgraph Cart["Cart (cart)"]
        C[Cart Aggregate]
    end
    subgraph Order["Order (order)"]
        O[Order Aggregate]
    end
    subgraph Payment["Payment (payment)"]
        PAY[Payment Aggregate]
    end
    subgraph Address["Address (address)"]
        ADDR[Address Aggregate]
    end
    subgraph Wishlist["Wishlist (wishlist)"]
        WL[Wishlist Aggregate]
    end
    subgraph Review["Review (review)"]
        REV[Review Aggregate]
    end
    subgraph Recommendation["Recommendation (recommendation)"]
        REC[RecommendationQuery]
    end

    Identity -->|User created / resolved| Cart
    Identity -->|User created / resolved| Order
    Identity -->|User created / resolved| Wishlist
    Identity -->|User created / resolved| Review
    Identity -->|User created / resolved| Loyalty
    Catalogue -->|Book snapshot| Cart
    Catalogue -->|Book snapshot| Order
    Catalogue -->|Book ref| Wishlist
    Catalogue -->|Book ref| Review
    Cart -->|CartCheckedOut event| Order
    Order -->|OrderPlaced event| Payment
    Order -->|OrderConfirmed event| Loyalty
    Order -->|OrderCancelled event| Loyalty
    Payment -->|PaymentSucceeded / Failed event| Order
    Order -->|OrderHistory| Recommendation
```

---

## 2. Bounded Contexts — Summary

| Context | Responsibility | Owns |
|---------|----------------|------|
| **auth** | Registration, login, JWT, roles | `User`, `RefreshToken` |
| **catalogue** | Book PIM, categories, publishers, authors | `Book`, `Category`, `Publisher`, `Author` |
| **cart** | Transient shopping basket | `Cart`, `CartItem` |
| **order** | Order lifecycle, cancellation, buy-again | `Order`, `OrderItem`, `OrderStatusHistory` |
| **payment** | Payment initiation, webhook, idempotency | `Payment` |
| **address** | User address book | `Address` |
| **loyalty** | Gift-point balance, ledger | `GiftPointLedger`, `GiftPointEntry` |
| **wishlist** | Saved-for-later books | `Wishlist`, `WishlistItem` |
| **review** | Book reviews, moderation, rating rollup | `Review` |
| **recommendation** | Co-purchase rule query | read-only cross-context |

---

## 3. Aggregates, Entities & Value Objects

### 3.1 auth Context

#### Aggregate: `User`
| Element | Type | Description |
|---------|------|-------------|
| `UserId` | Value Object (UUID) | Aggregate root identifier |
| `Email` | Value Object | Validated, unique email address |
| `PasswordHash` | Value Object | bcrypt hash, never exposed |
| `Role` | Value Object (enum) | `GUEST \| CUSTOMER \| ADMIN` |
| `GiftPointsBalance` | Value Object (int) | Denormalised; source of truth is ledger |
| `RefreshToken` | Entity | Rotatable token with expiry |

**Invariants**
- Email must be unique across all non-deleted users.
- Role may only be promoted by an `ADMIN`.
- Soft-delete sets `is_deleted = true`; email is suffixed with `#deleted_<timestamp>` to free the unique constraint.

---

### 3.2 catalogue Context

#### Aggregate: `Book`
| Element | Type | Description |
|---------|------|-------------|
| `BookId` | Value Object (UUID) | Aggregate root |
| `Isbn13` | Value Object | 13-digit, globally unique |
| `Title`, `Subtitle` | Value Object | Non-empty string |
| `Description` | Value Object | Long text |
| `Price` | Value Object (Money) | Amount + currency (INR) |
| `DiscountPrice` | Value Object (Money \| null) | Sale price |
| `CoverImageUrl` | Value Object | Validated URL |
| `DeliveryWindow` | Value Object | `{min: int, max: int}` days |
| `StockQuantity` | Value Object (int ≥ 0) | Managed optimistically |
| `AvgRating` | Value Object (decimal 0–5) | Denormalised |
| `ReviewCount` | Value Object (int) | Denormalised |
| `BestSellerRank` | Value Object (int \| null) | Category rank |
| `Publisher` | Entity (ref) | FK to publishers table |
| `Authors` | Entity list | M:N via book_authors |
| `PrimaryCategory` | Entity (ref) | FK to categories |
| `Tags` | Entity list | M:N secondary categories |
| `RelatedBooks` | Entity list | M:N via book_related (max 10) |

**Invariants**
- `DiscountPrice < Price` when set.
- `StockQuantity ≥ 0`.
- At least one author.

#### Entity: `Category`
| Field | Type |
|-------|------|
| `CategoryId` | UUID |
| `Name` | string |
| `Slug` | unique string |
| `ParentCategoryId` | UUID \| null |

#### Entity: `Publisher`
| Field | Type |
|-------|------|
| `PublisherId` | UUID |
| `Name` | unique string |
| `Slug` | unique string |
| `Website` | URL \| null |

#### Entity: `Author`
| Field | Type |
|-------|------|
| `AuthorId` | UUID |
| `FullName` | string |
| `Slug` | unique string |
| `Bio` | text \| null |

---

### 3.3 cart Context

#### Aggregate: `Cart`
| Element | Type | Description |
|---------|------|-------------|
| `CartId` | UUID | Aggregate root |
| `UserId` | UUID | Owner |
| `Status` | enum | `ACTIVE \| CHECKED_OUT \| ABANDONED` |
| `Items` | `CartItem[]` | Child entities |

#### Entity: `CartItem`
| Field | Type |
|-------|------|
| `CartItemId` | UUID |
| `BookId` | UUID |
| `Quantity` | int ≥ 1 |
| `UnitPriceSnapshot` | Money |

**Invariants**
- One `ACTIVE` cart per user at a time.
- Quantity ≥ 1; delete row on 0.

---

### 3.4 order Context

#### Aggregate: `Order`
| Element | Type | Description |
|---------|------|-------------|
| `OrderId` | UUID | Aggregate root |
| `OrderNumber` | string | Human-readable, sequential |
| `UserId` | UUID | Buyer |
| `Status` | enum | See state machine below |
| `AddressSnapshot` | Value Object | Copied at placement |
| `Subtotal` | Money | Sum of items |
| `ShippingFee` | Money | Flat rule |
| `GiftPointsDiscount`| Money | Points redeemed |
| `TotalAmount` | Money | Subtotal + shipping − discount |
| `PointsEarned` | int | Credited on confirmation |
| `PlacedAt` | timestamp | For 48 h cancellation window |
| `Items` | `OrderItem[]` | Immutable after placement |
| `StatusHistory` | `OrderStatusHistory[]` | Audit trail |

#### Entity: `OrderItem`
| Field | Type |
|-------|------|
| `OrderItemId` | UUID |
| `BookId` | UUID (snapshot title stored too) |
| `Quantity` | int ≥ 1 |
| `UnitPrice` | Money |
| `Title` | string (snapshot) |

#### Entity: `OrderStatusHistory`
| Field | Type |
|-------|------|
| `Id` | UUID |
| `Status` | enum |
| `ChangedAt` | timestamp |
| `ChangedBy` | UUID (user) |
| `Note` | string \| null |

---

### 3.5 payment Context

#### Aggregate: `Payment`
| Element | Type | Description |
|---------|------|-------------|
| `PaymentId` | UUID | Aggregate root |
| `OrderId` | UUID | 1:1 relationship |
| `Method` | enum | `CREDIT_CARD \| DEBIT_CARD \| UPI \| WALLET` |
| `Status` | enum | `PENDING \| SUCCESS \| FAILED \| REFUNDED` |
| `Amount` | Money | Charged amount |
| `GatewayTxnId` | string (unique) | Idempotency key |
| `MaskedAccount` | string \| null | Last 4 digits / VPA masked |
| `InitiatedAt` | timestamp | |
| `ConfirmedAt` | timestamp \| null | |

**Invariants**
- `GatewayTxnId` must be unique (dedup webhook).
- Raw card/CVV data never stored.

---

### 3.6 address Context

#### Aggregate: `Address`
| Element | Type |
|---------|------|
| `AddressId` | UUID |
| `UserId` | UUID |
| `RecipientName` | string |
| `Line1`, `Line2` | string |
| `City`, `State` | string |
| `Country` | string (default "IN") |
| `PostalCode` | string |
| `Phone` | string |
| `IsDefault` | boolean |

**Invariants**
- Max 5 non-deleted addresses per user.
- Only one default per user.

---

### 3.7 loyalty Context

#### Aggregate: `GiftPointLedger`
| Element | Type | Description |
|---------|------|-------------|
| `EntryId` | UUID | Per-entry root |
| `UserId` | UUID | |
| `Delta` | int | +credit / -debit |
| `BalanceAfter` | int | Running total |
| `Reason` | enum | `ORDER_EARN \| ORDER_REDEEM \| CANCEL_REFUND \| ADMIN_ADJUST` |
| `OrderId` | UUID \| null | Reference |
| `CreatedAt` | timestamp | |

---

### 3.8 wishlist Context

#### Aggregate: `Wishlist`
| Element | Type |
|---------|------|
| `WishlistId` | UUID |
| `UserId` | UUID |
| `Name` | string |

#### Entity: `WishlistItem`
| Field | Type |
|-------|------|
| `WishlistItemId` | UUID |
| `BookId` | UUID |
| `AddedAt` | timestamp |

---

### 3.9 review Context

#### Aggregate: `Review`
| Element | Type | Description |
|---------|------|-------------|
| `ReviewId` | UUID | |
| `BookId` | UUID | |
| `UserId` | UUID | |
| `OrderId` | UUID | Proof of purchase |
| `Rating` | int 1–5 | |
| `Title` | string \| null | |
| `Body` | text \| null | |
| `Status` | enum | `PENDING \| APPROVED \| REJECTED` |

**Invariants**
- One review per user per book.
- Reviewer must have purchased the book.

---

## 4. Domain Events

| Event | Emitted By | Consumed By |
|-------|-----------|-------------|
| `UserRegistered` | auth | — |
| `UserLoggedIn` | auth | — |
| `BookAdded` | catalogue | — |
| `StockUpdated` | catalogue | — |
| `CartCheckedOut` | cart | order |
| `OrderPlaced` | order | payment, loyalty (pending) |
| `PaymentInitiated` | payment | — |
| `PaymentSucceeded` | payment | order |
| `PaymentFailed` | payment | order |
| `OrderConfirmed` | order | loyalty, notification (v2) |
| `OrderShipped` | order | notification (v2) |
| `OrderDelivered` | order | — |
| `OrderCancelled` | order | loyalty, payment (refund v2) |
| `GiftPointsEarned` | loyalty | — |
| `GiftPointsRedeemed`| loyalty | — |
| `ReviewSubmitted` | review | — |
| `ReviewApproved` | review | catalogue (rollup) |

---

## 5. Commands

| Command | Handler Module |
|---------|---------------|
| `RegisterUser` | auth |
| `LoginUser` | auth |
| `RefreshToken` | auth |
| `AddBookToCart` | cart |
| `UpdateCartItemQty` | cart |
| `RemoveCartItem` | cart |
| `PlaceOrder` | order |
| `CancelOrder` | order |
| `BuyAgain` | order → cart |
| `InitiatePayment` | payment |
| `HandlePaymentCallback` | payment |
| `AddAddress` | address |
| `SetDefaultAddress` | address |
| `RedeemGiftPoints` | loyalty |
| `AddToWishlist` | wishlist |
| `RemoveFromWishlist` | wishlist |
| `MoveWishlistItemToCart` | wishlist → cart |
| `SubmitReview` | review |
| `ModerateReview` | review |

---

## 6. Order Status State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT : PlaceOrder
    PENDING_PAYMENT --> CONFIRMED : PaymentSucceeded
    PENDING_PAYMENT --> PAYMENT_FAILED : PaymentFailed
    PAYMENT_FAILED --> PENDING_PAYMENT : RetryPayment
    CONFIRMED --> PROCESSING : AdminPicksOrder
    CONFIRMED --> CANCELLED : CancelOrder (≤48 h, by customer)
    PROCESSING --> SHIPPED : AdminShipsOrder
    PROCESSING --> CANCELLED : CancelOrder (by admin)
    SHIPPED --> DELIVERED : DeliveryConfirmed
    CANCELLED --> [*]
    DELIVERED --> [*]
```

---

## 7. Payment Status State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING : InitiatePayment
    PENDING --> SUCCESS : PaymentSucceeded webhook
    PENDING --> FAILED : PaymentFailed webhook / timeout
    SUCCESS --> REFUNDED : CancelOrder (auto-refund v2)
    FAILED --> [*]
    SUCCESS --> [*]
    REFUNDED --> [*]
```

---

## 8. Order Lifecycle Sequence (Happy Path)

```mermaid
sequenceDiagram
    actor C as Customer
    participant Cart
    participant Order
    participant Payment
    participant Loyalty
    participant Stock

    C->>Cart: AddBookToCart
    C->>Cart: CheckoutCart
    Cart->>Order: PlaceOrder(cartSnapshot, addressId, pointsToRedeem)
    Order->>Loyalty: RedeemPoints(pointsToRedeem)
    Order->>Payment: InitiatePayment(amount, method)
    Payment-->>C: clientToken / redirect URL
    C->>Payment: CompletePayment (gateway)
    Payment->>Order: PaymentSucceeded(txnId)
    Order->>Stock: DecrementStock(items)
    Order->>Loyalty: EarnPoints(pointsEarned)
    Order-->>C: OrderConfirmed(orderNumber)
```
