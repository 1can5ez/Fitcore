# 🏋️ FitCore — Hệ Thống Quản Lý Phòng Gym

<p align="center">
  <strong>Website quản lý phòng gym toàn diện theo hướng vận hành thực tế</strong><br>
  <em>Đồ án môn Nhập môn Công nghệ Phần mềm — SE104.Q28</em>
</p>

---

## 📌 Giới thiệu

**FitCore** là hệ thống quản lý phòng gym được xây dựng theo hướng **vận hành thực tế**, không phải demo CRUD đơn giản. Hệ thống mô phỏng đầy đủ các quy trình nghiệp vụ thật của một phòng gym từ khâu bán gói dịch vụ, check-in hội viên, quản lý lịch tập, đến đối soát ca tiền mặt và chăm sóc khách hàng.

Hệ thống phục vụ **4 vai trò người dùng** với giao diện và quyền hạn riêng biệt, đảm bảo phân quyền chặt chẽ (RBAC) cả ở backend lẫn frontend.

### Tại sao chọn FitCore?

| Đặc điểm | Mô tả |
|-----------|-------|
| 🎯 **Vận hành thực tế** | Luồng nghiệp vụ sâu, không phải CRUD đơn giản |
| 🔐 **Phân quyền 4 vai trò** | Manager, Lễ tân, PT, Hội viên — RBAC ở cả backend và frontend |
| 📱 **QR Check-in bảo mật** | Token SHA-256, single-use, hết hạn sau 60 giây |
| 📊 **Sổ cái append-only** | Quyền lợi được theo dõi bằng UsageLedger không thể sửa ngược |
| 💰 **Đối soát ca tiền mặt** | Lễ tân đóng ca → Manager duyệt chênh lệch |
| 🩺 **Chăm sóc hội viên** | Quét rủi ro churn tự động, ticket chăm sóc đa kênh |
| 📈 **Dashboard & Reports** | Báo cáo doanh thu, điểm danh, hiệu suất nhân viên từ dữ liệu thật |

---

## 🏗️ Kiến trúc hệ thống

```
┌──────────────────────────────────────────────────────────┐
│                    FRONTEND (Client)                     │
│         React 19 + TypeScript + Vite + Tailwind          │
│                                                          │
│  ┌──────────┐ ┌──────────┐ ┌────────┐ ┌──────────────┐  │
│  │ Manager  │ │  Lễ tân  │ │   PT   │ │  Hội viên    │  │
│  │  Portal  │ │  Portal  │ │ Portal │ │   Portal     │  │
│  └────┬─────┘ └────┬─────┘ └───┬────┘ └──────┬───────┘  │
│       └─────────────┴───────────┴─────────────┘          │
│                         │ REST API                       │
└─────────────────────────┼────────────────────────────────┘
                          │
┌─────────────────────────┼────────────────────────────────┐
│                    BACKEND (Server)                      │
│            Django + Django REST Framework                 │
│                                                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │ identity │ │  sales   │ │ bookings │ │ attendance │  │
│  │ (Auth)   │ │ (Core)   │ │(Schedule)│ │ (Check-in) │  │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘  │
│  ┌──────────────┐ ┌──────────┐ ┌─────────────────────┐  │
│  │ entitlements │ │  shifts  │ │  fitcore (Config)   │  │
│  │  (Ledger)    │ │  (Cash)  │ │  Permissions/Roles  │  │
│  └──────────────┘ └──────────┘ └─────────────────────┘  │
│                         │                                │
│                    ┌────┴─────┐                          │
│                    │  SQLite  │                          │
│                    │    DB    │                          │
│                    └──────────┘                          │
└──────────────────────────────────────────────────────────┘
```

### Công nghệ sử dụng

| Layer | Công nghệ |
|-------|-----------|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, Framer Motion, Lucide Icons |
| **Backend** | Python, Django 5, Django REST Framework |
| **Database** | SQLite (development), Relational Schema với Foreign Keys |
| **Auth** | Token-based Authentication (DRF TokenAuth) |
| **Others** | QR Code generation, SHA-256 hashing, CSV export |

---

## 👥 Vai trò người dùng

### 🏢 Quản lý (Manager)

Vai trò quản trị tổng thể, giám sát toàn bộ hoạt động phòng gym.

**Chức năng chính:**
- 📊 **Dashboard tổng quan** — KPIs: doanh thu, hội viên active, lượt check-in, nợ xấu
- 👔 **Quản lý nhân sự** — Thêm/sửa nhân viên, khóa/mở khóa tài khoản, reset mật khẩu
- 👥 **Quản lý hội viên** — CRUD, hồ sơ 360°, lưu trữ, duyệt đóng băng gói
- 📦 **Quản lý gói dịch vụ** — Tạo/sửa/lưu trữ gói, cấu hình giá và quyền lợi
- 💰 **Quản lý tài chính** — Theo dõi hóa đơn, thanh toán, công nợ
- 📅 **Quản lý lịch tập** — PT booking, lớp nhóm, waitlist, xác nhận/hủy
- 🎫 **Quản lý quyền lợi** — Cấp thêm, điều chỉnh, xem sổ cái sử dụng
- ✅ **Duyệt đối soát ca** — Xem chênh lệch tiền mặt, duyệt/từ chối
- 🩺 **Chăm sóc hội viên** — Tạo ticket, gán nhân viên, quét rủi ro churn
- 📈 **Báo cáo & thống kê** — Doanh thu, điểm danh, hiệu suất, xu hướng
- 📝 **Audit Logs** — Lịch sử thao tác toàn hệ thống
- 💬 **Quản lý phản hồi** — Xem và phản hồi ý kiến hội viên

---

### 🎫 Lễ tân (Receptionist)

Vai trò vận hành hàng ngày tại quầy lễ tân phòng gym.

**Chức năng chính:**
- 🖥️ **Quầy lễ tân** — Màn hình làm việc chính: check-in, KPIs ca, cảnh báo, hàng đợi
- 📱 **Check-in hội viên** — Quét QR / nhập mã hội viên / số điện thoại
- 💳 **Bán gói dịch vụ** — Chọn hội viên → chọn gói → thanh toán (tiền mặt/chuyển khoản/thẻ)
- 👥 **Quản lý hội viên** — Thêm/sửa, xem 360°, tạo yêu cầu đóng băng, thu nợ
- 📅 **Đặt lịch** — Đặt buổi PT 1-1 và lớp nhóm cho hội viên
- 🧾 **Xem hóa đơn** — Tra cứu chi tiết hóa đơn và thanh toán
- 🩺 **Chăm sóc hội viên** — Xử lý ticket, ghi nhận liên hệ, đóng ticket
- 💵 **Mở / Đóng ca** — Quản lý ca làm việc, đối soát tiền mặt cuối ca

---

### 🏋️ PT (Personal Trainer)

Vai trò huấn luyện viên cá nhân, quản lý học viên và giáo án.

**Chức năng chính:**
- 📋 **Tổng quan** — KPIs: buổi dạy hôm nay, học viên, giáo án cần cập nhật
- 📅 **Lịch dạy** — Xem lịch hàng ngày, ghi nhận buổi tập (Hoàn thành / Vắng mặt)
- 👥 **Học viên phụ trách** — Danh sách học viên được gán, theo dõi tiến độ
- 📝 **Giáo án tập luyện** — Tạo workout plan chi tiết (bài tập, sets, reps, weight, rest)
- 📏 **Chỉ số cơ thể** — Đo và theo dõi: cân nặng, chiều cao, BMI, body fat, vòng eo/ngực/hông

---

### 👤 Hội viên (Member)

Vai trò khách hàng sử dụng dịch vụ phòng gym.

**Chức năng chính:**
- 🏠 **Trang chủ** — Thống kê tổng quan, QR check-in (token 60 giây, đếm ngược)
- 👤 **Hồ sơ cá nhân** — Xem/sửa thông tin, đổi mật khẩu
- 📦 **Gói & Quyền lợi** — Xem gói đang sử dụng, quyền lợi còn lại, lịch sử sử dụng
- ✅ **Lịch sử check-in** — Tra cứu, lọc theo ngày/trạng thái, xuất CSV
- 💳 **Thanh toán** — Xem lịch sử hóa đơn và thanh toán
- 📅 **Lịch tập** — Xem buổi PT và lớp nhóm sắp tới
- 📝 **Giáo án** — Xem giáo án do PT lập, chi tiết từng bài tập
- 💬 **Phản hồi** — Gửi ý kiến (7 danh mục, 3 mức độ), xem phản hồi từ Manager

---

## 🔄 Luồng nghiệp vụ chính

### 1. Bán gói & Kích hoạt

```
Lễ tân chọn Hội viên → Chọn Gói → Chọn hình thức thanh toán
    │
    ├── Trả đủ (FULL) ──→ Invoice PAID ──→ Package ACTIVE ──→ Cấp Entitlements
    ├── Trả 1 phần (PARTIAL) ──→ Invoice PARTIAL ──→ Package PENDING
    └── Ghi nợ (DEBT) ──→ Invoice UNPAID ──→ Package PENDING
                                                │
                                    Thu nợ (trả hết) ──→ Package ACTIVE ──→ Cấp Entitlements
```

**Quy tắc nghiệp vụ:**
- Không bán gói cho hội viên đã lưu trữ (ARCHIVED)
- Phải trả hết nợ cũ trước khi mua gói mới
- Thanh toán tiền mặt (CASH) bắt buộc phải có ca đang mở
- Thu nợ phân bổ vào hóa đơn cũ nhất trước (FIFO)

### 2. QR Check-in

```
Hội viên bấm "Lấy mã QR" → Server tạo token (SHA-256, TTL 60s)
    │
    ↓
Lễ tân quét QR / nhập mã / SĐT → Pipeline xác thực 8 bước:
    │
    ├── ❌ Hội viên không tồn tại (NOT_FOUND)
    ├── ❌ Đã lưu trữ (ARCHIVED)
    ├── ❌ Không có gói active (EXPIRED)
    ├── ❌ Gói bị đóng băng (FROZEN)
    ├── ❌ Còn nợ (DEBT)
    ├── ❌ QR hết hạn / đã dùng (QR_EXPIRED)
    ├── ❌ Check-in trùng trong 4 giờ (DUPLICATE)
    └── ✅ Hợp lệ → Ghi AttendanceLog
```

### 3. Đặt lịch & Booking

```
Lễ tân/Manager tạo booking:
    │
    ├── Đặt PT 1-1 → Chọn trainer + thời gian + phòng → Trừ entitlement PT_SESSION
    └── Đặt lớp nhóm → Chọn class session
            │
            ├── Còn chỗ → Đặt thành công → Trừ entitlement GROUP_CLASS
            └── Hết chỗ → Vào Waitlist → Auto promote khi có chỗ trống
                                          │
                            Hủy booking → Hoàn +1 entitlement
```

### 4. Đối soát ca tiền mặt

```
Lễ tân mở ca (nhập số tiền đầu ca)
    │
    ↓ [Giao dịch trong ca]
    │
Lễ tân đóng ca (đếm tiền thực tế)
    │
    ├── Chênh lệch = 0 → ✅ Auto đóng ca (CLOSED)
    └── Chênh lệch ≠ 0 → ⏳ Chờ Manager duyệt (PENDING_APPROVAL)
            │
            ├── Manager Approve → ✅ CLOSED
            └── Manager Reject (ghi chú lý do) → ❌ Vẫn PENDING
```

### 5. Chăm sóc hội viên & Chống churn

```
Hệ thống quét rủi ro (Risk Scan):
    │
    ├── Không check-in 7+ ngày
    ├── Gói sắp hết hạn
    ├── Còn nợ quá hạn
    ├── Điểm danh thấp
    └── Khiếu nại gần đây
            │
            ↓
    Tạo CareTicket (13 lý do) → Gán nhân viên phụ trách
            │
            ↓
    Liên hệ (Call/Zalo/SMS/Gặp trực tiếp) → Ghi nhật ký
            │
            ├── Thành công → Đóng ticket (SUCCESS)
            └── Thất bại → Đóng ticket (FAILED)
```

### 6. Đóng băng gói (Freeze)

```
Lễ tân tạo yêu cầu đóng băng → PENDING
    │
    ├── Manager Approve → Kéo dài end_date gói + entitlements
    │       │
    │       └── Hội viên muốn hủy sớm → Lễ tân tạo Freeze End Request
    │               │
    │               ├── Manager Approve → Điều chỉnh ngày, Package ACTIVE
    │               └── Manager Reject (cần lý do)
    │
    └── Manager Reject → REJECTED
```

---

## 📊 Mô hình dữ liệu

### Các entity chính

| Entity | Mô tả | Số lượng fields |
|--------|--------|-----------------|
| **Member** | Hội viên phòng gym | 15+ fields (mã, tên, SĐT, email, trạng thái, PT, nợ...) |
| **Plan** | Gói dịch vụ | Tên, giá, thời hạn, loại (Membership/PT/Class/Addon) |
| **PlanBenefit** | Quyền lợi của gói | Loại (Gym/PT/Class/Metrics), số lượng |
| **MemberPackage** | Gói đã mua | Member + Plan + Invoice + ngày + trạng thái |
| **Invoice** | Hóa đơn | Mã, tổng tiền, đã trả, còn nợ, trạng thái |
| **Payment** | Thanh toán | Mã, số tiền, phương thức (Cash/Transfer/Card) |
| **Entitlement** | Quyền lợi | Loại, tổng/đã dùng/còn lại, trạng thái |
| **UsageLedger** | Sổ cái (append-only) | Entitlement + action + delta + balance |
| **AttendanceLog** | Log check-in | Input, trạng thái (Valid/Rejected), lý do |
| **QrCheckinToken** | Token QR | Hash SHA-256, issued_at, expires_at, used_at |
| **PTSessionBooking** | Booking PT | Member + Trainer + thời gian + phòng + trạng thái |
| **GroupClass** | Lớp nhóm | Tên, cấp độ, sức chứa, thời lượng |
| **ClassBooking** | Booking lớp | Session + Member + trạng thái |
| **WaitlistEntry** | Hàng đợi | Session + Member + vị trí + trạng thái |
| **Shift** | Ca làm việc | Người mở, thời gian, tiền đầu ca |
| **ShiftClose** | Đóng ca | Tiền kỳ vọng, tiền đếm, chênh lệch, duyệt |
| **CareTicket** | Ticket chăm sóc | Member + lý do + mức độ + trạng thái + gán cho |
| **WorkoutPlan** | Giáo án | Member + Trainer + bài tập chi tiết |
| **BodyMetric** | Chỉ số cơ thể | Cân nặng, chiều cao, BMI, body fat, vòng đo |
| **MemberFeedback** | Phản hồi | Tiêu đề, nội dung, danh mục, mức độ, trạng thái |
| **AuditLog** | Lịch sử thao tác | Actor + action + đối tượng + before/after |
| **StaffProfile** | Hồ sơ nhân viên | Mã, tên, vai trò, trạng thái |

---

## 🔑 Quy tắc nghiệp vụ quan trọng

| # | Quy tắc | Chi tiết |
|---|---------|----------|
| 1 | **Nợ chặn mọi thứ** | Hội viên còn nợ → không check-in, không mua gói mới |
| 2 | **Cash cần ca mở** | Thanh toán tiền mặt bắt buộc có shift OPEN |
| 3 | **Sổ cái append-only** | `remaining_qty` chỉ thay đổi qua `_apply_ledger()` |
| 4 | **Freeze kéo dài mọi thứ** | Duyệt freeze → kéo dài `end_date` gói VÀ entitlements |
| 5 | **Kích hoạt theo thanh toán** | Package PENDING → ACTIVE chỉ khi Invoice PAID |
| 6 | **QR single-use, 60s** | Token SHA-256, dùng 1 lần, hủy token cũ khi tạo mới |
| 7 | **Chống check-in trùng** | Cùng member không check-in lại trong 4 giờ |
| 8 | **Chênh lệch ca → duyệt** | Tiền mặt chênh lệch ≠ 0 → Manager phải approve/reject |
| 9 | **Archived = khóa hoàn toàn** | Member ARCHIVED → không bán gói, không check-in |
| 10 | **PT scoped** | PT chỉ xem/sửa học viên được gán (`assert_assigned_pt`) |

---

## 🚀 Hướng dẫn cài đặt & chạy

### Yêu cầu hệ thống

- **Python** 3.10+
- **Node.js** 18+
- **npm** 9+

### Cài đặt Backend

```bash
cd backend

# Tạo virtual environment
python -m venv .venv

# Kích hoạt (Windows PowerShell)
.venv\Scripts\Activate.ps1

# Cài đặt dependencies
pip install -r requirements.txt

# Chạy migration
python manage.py migrate

# Seed dữ liệu mẫu thực tế (80 hội viên, 2 tháng dữ liệu)
python manage.py seed_fitcore_realistic --reset --members 80 --months 2

# Kiểm tra tính toàn vẹn
python manage.py check_fitcore_integrity
python manage.py check_fitcore_rbac

# Chạy server
python manage.py runserver
```

Backend chạy tại: `http://127.0.0.1:8000`

Khóa ký Django được đọc từ biến môi trường `DJANGO_SECRET_KEY`; nếu chưa đặt, backend dùng khóa mẫu dành cho chạy demo local.

### Cài đặt Frontend

```bash
cd frontend/fitcore-web

# Cài đặt dependencies
npm install

# Chạy development server
npm run dev
```

Frontend chạy tại: `http://localhost:3034`

### Tài khoản demo

| Vai trò | Username | Mật khẩu | Mô tả |
|---------|----------|-----------|-------|
| 🏢 Quản lý | `manager01` | `123456` | Truy cập toàn bộ hệ thống |
| 🎫 Lễ tân | `letan01` | `123456` | Quầy lễ tân, bán gói, check-in |
| 🏋️ PT | `pt01` | `123456` | Lịch dạy, học viên, giáo án |
| 👤 Hội viên | `member01` | `123456` | Cổng hội viên self-service |

---

## 🧪 Kiểm tra chất lượng

### Backend checks

```bash
cd backend

# Django system check
python manage.py check

# Kiểm tra tính toàn vẹn nghiệp vụ
python manage.py check_fitcore_integrity

# Kiểm tra RBAC
python manage.py check_fitcore_rbac

# Kiểm tra chất lượng dữ liệu
python manage.py check_fitcore_database_quality --min-members 50 --min-ledgers 100
```

### Automated business tests

```bash
cd backend
python manage.py test sales.tests_business_core --noinput
```

Bộ test tự động bao gồm:
- ✅ Bán gói & thanh toán (3 mode: Full/Partial/Debt)
- ✅ Quy tắc ca làm việc & tiền mặt
- ✅ QR Check-in & 8 trường hợp từ chối
- ✅ Đặt lịch PT & trừ quyền lợi
- ✅ Lớp nhóm & Waitlist auto-promote
- ✅ Ticket chăm sóc & đồng bộ
- ✅ Phân quyền RBAC (ranh giới vai trò)

### Frontend build check

```bash
cd frontend/fitcore-web
npm run build
```

---

## 📁 Cấu trúc dự án

```
SE104.Q28-NMCNPM-CS/
│
├── backend/                    # Django Backend
│   ├── identity/               # 🔐 Xác thực & UserProfile
│   ├── sales/                  # 💰 Core: Member, Plan, Invoice, Payment, Care, Feedback
│   ├── bookings/               # 📅 Lịch tập: PT Booking, Group Class, Waitlist
│   ├── attendance/             # ✅ Check-in: AttendanceLog, QR Token, Desk
│   ├── entitlements/           # 🎫 Quyền lợi: Entitlement, UsageLedger
│   ├── shifts/                 # 💵 Ca làm việc: Shift, ShiftClose
│   ├── fitcore/                # ⚙️ Config: URLs, Permissions, Roles
│   ├── manage.py
│   └── requirements.txt
│
├── frontend/
│   └── fitcore-web/            # React Frontend
│       ├── src/
│       │   ├── api/            # 📡 API adapters (23 files)
│       │   ├── app/            # 🗺️ Router & App entry
│       │   ├── pages/          # 📄 Pages theo vai trò (39 pages)
│       │   │   ├── manager/    #     13 trang Manager
│       │   │   ├── receptionist/ #   8 trang Lễ tân
│       │   │   ├── pt/         #     7 trang PT
│       │   │   └── member/     #     11 trang Hội viên
│       │   ├── components/     # 🧩 Components dùng chung
│       │   ├── shared/         # 🎨 UI components & layout
│       │   ├── services/       # 🔧 Auth service
│       │   └── types/          # 📝 TypeScript types
│       └── package.json
│
├── database/                   # 📊 Schema, ERD, Constraints, Seed SQL
├── docs/                       # 📖 Tài liệu & Use Case Diagram
├── postman/                    # 🧪 Postman collection
└── scripts/                    # 🛠️ Utility scripts
```

---

## 🎮 Hướng dẫn Demo

### Kịch bản 1: Manager — Giám sát tổng quan

1. Đăng nhập `manager01 / 123456`
2. Xem **Dashboard** — KPIs tổng quan, hội viên cần chú ý
3. Vào **Báo cáo** — Biểu đồ doanh thu, xu hướng check-in
4. Kiểm tra **Đối soát ca** — Duyệt/từ chối ca có chênh lệch
5. Xem **Chăm sóc** — Quét rủi ro, ticket đang mở
6. Kiểm tra **Audit Logs** — Lịch sử thao tác hệ thống

### Kịch bản 2: Lễ tân — Một ngày làm việc

1. Đăng nhập `letan01 / 123456`
2. **Mở ca** — Nhập số tiền mặt đầu ca
3. **Check-in** — Nhập mã/SĐT hội viên hoặc quét QR
4. **Bán gói** — Chọn hội viên → chọn gói → thanh toán
5. **Đặt lịch** — Đặt buổi PT hoặc lớp nhóm cho hội viên
6. Xử lý **Chăm sóc** — Liên hệ hội viên, ghi nhật ký
7. **Đóng ca** — Đếm tiền, đối soát

### Kịch bản 3: PT — Huấn luyện

1. Đăng nhập `pt01 / 123456`
2. Xem **Tổng quan** — KPIs, buổi dạy hôm nay
3. Xem **Lịch dạy** — Ghi nhận hoàn thành/vắng mặt
4. Vào **Học viên** — Xem chi tiết từng học viên
5. Tạo **Giáo án** — Lập kế hoạch tập luyện chi tiết
6. Đo **Chỉ số cơ thể** — Ghi nhận BMI, body fat, vòng đo

### Kịch bản 4: Hội viên — Self-service

1. Đăng nhập `member01 / 123456`
2. Xem **Trang chủ** — Thống kê, lấy mã QR check-in
3. Kiểm tra **Gói & Quyền lợi** — Xem gói đang dùng, quyền lợi còn lại
4. Xem **Lịch sử check-in** — Lọc, xuất CSV
5. Xem **Giáo án** — Bài tập do PT giao
6. **Gửi phản hồi** — Đóng góp ý kiến về dịch vụ

---

## 📏 Quy mô hệ thống

| Metric | Số lượng |
|--------|----------|
| Django Apps | 7 |
| Database Models | ~30 |
| API Endpoints | 150+ |
| Frontend Routes | 44 |
| Frontend Pages | 39 |
| API Adapters | 23 |
| Service Modules | 5 |
| Permission Classes | 10 |
| Management Commands | 14 |
| Business Rules | 10+ |

---

## 📋 Lưu ý

- **Không commit** các thư mục/file: `node_modules/`, `dist/`, `.venv/`, `db.sqlite3`, `.env`
- Dữ liệu mẫu sinh bằng lệnh `seed_fitcore_realistic` — có thể tùy chỉnh `--members` và `--months`
- Giao diện hiển thị **tiếng Việt** — không hiện tên enum kỹ thuật
- Hệ thống enforce **RBAC ở cả backend**, không chỉ route guard frontend

---

<p align="center">
  <strong>FitCore Gym Management System</strong><br>
  SE104.Q28-NMCNPM-CS · Nhập môn Công nghệ Phần mềm · 2026
</p>
