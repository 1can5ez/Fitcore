import re

with open(r'frontend\fitcore-web\src\pages\manager\CareManagementPage.tsx', 'r', encoding='utf-8') as f:
    text = f.read()

replacements = {
    'Má»›i': 'Mới',
    'Ít Ä‘ến phòng': 'Ít đến phòng',
    'Gói sắp hết hạn': 'Gói sắp hết hạn',
    'Gói Ä‘ã hết hạn': 'Gói đã hết hạn',
    'bá»‹ từ chá»‘i': 'bị từ chối',
    'Bảo lưu': 'Bảo lưu',
    'â€”': '—',
    'Ä‘': 'đ',
    'Huấn luyá»‡n': 'Huấn luyện',
    'Lá»… tân': 'Lễ tân',
    'Không thá»ƒ': 'Không thể',
    'bá»™ lọc': 'bộ lọc',
    'há»™i viên': 'hội viên',
    'ChÄƒm sóc': 'Chăm sóc',
    'chÄƒm sóc': 'chăm sóc',
    'lá»‹ch sử': 'lịch sử',
    'liên há»‡': 'liên hệ',
    'thá»‘ng phiếu': 'thống phiếu',
    'Má»—i cá»™t': 'Mỗi cột',
    'Hiá»ƒn thá»‹': 'Hiển thị',
    'Ma phieu': 'Mã phiếu',
    'Hoi vien': 'Hội viên',
    'Rui ro': 'Rủi ro',
    'Ly do': 'Lý do',
    'Trang thai': 'Trạng thái',
    'Han xu ly': 'Hạn xử lý',
    'Phu trach': 'Phụ trách',
    'Ghi chu moi': 'Ghi chú mới',
    'Chua co SDT': 'Chưa có SĐT',
    'Chua phan cong': 'Chưa phân công',
    'Chua co ghi chu': 'Chưa có ghi chú',
    'Hiá»‡u quả': 'Hiệu quả',
    'Phá»• biến': 'Phổ biến',
    'dữ liá»‡u': 'dữ liệu',
    'Viá»‡c cần': 'Việc cần',
    'hoạt Ä‘á»™ng': 'hoạt động',
    'Điá»ƒm rủi ro': 'Điểm rủi ro',
    'há»“ sơ': 'hồ sơ',
    'Chờ duyá»‡t': 'Chờ duyệt',
    'Ká»‹ch bản': 'Kịch bản',
    'Đề xuất': 'đề xuất',
    'Trao Ä‘á»•i': 'Trao đổi',
    'Ná»™i dung': 'Nội dung',
    'Mọi cập nhật sẽ Ä‘ược ghi': 'Mọi cập nhật sẽ được ghi',
    'Đánh dấu': 'Đánh dấu',
    'từ chá»‘i': 'từ chối',
    'Đã giữ chân': 'Đã giữ chân',
    'Đã quét': 'Đã quét',
    'Đang tải': 'Đang tải',
    'Đến hạn': 'Đến hạn',
    'Đang mở': 'Đang mở',
}

for k, v in replacements.items():
    text = text.replace(k, v)

with open(r'frontend\fitcore-web\src\pages\manager\CareManagementPage.tsx', 'w', encoding='utf-8') as f:
    f.write(text)
print('Fixed successfully!')
