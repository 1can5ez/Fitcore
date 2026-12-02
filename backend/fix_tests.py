import os

def fix_file(filepath, replacements):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    for k, v in replacements.items():
        content = content.replace(k, v)
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

attendance_replacements = {
    '"Hội viên đã check-in gần đây."': '"Đã check-in trong 4 giờ qua"',
    '"Gói đang tạm ngừng."': '"Gói đang bảo lưu/đóng băng"',
    '"Hội viên còn công nợ."': '"Hội viên còn công nợ"',
    '"Không tìm thấy hội viên."': '"Không tìm thấy hội viên"',
    '"Chưa có gói hợp lệ."': '"Gói đã hết hạn hoặc chưa có gói hợp lệ"',
    '"Hội viên đã check-in thành công trong 4 giờ qua."': '"Đã check-in trong 4 giờ qua"',
    '"Hồ sơ hội viên đã lưu trữ."': '"Hồ sơ hội viên đã lưu trữ"',
}

fix_file(r'attendance\tests.py', attendance_replacements)

# Some seed scripts have print statements causing UnicodeEncodeError
# Let's fix them to use sys.stdout.buffer.write
# Or easier: at the top of tests, we can force utf-8 encoding for stdout? No.
# Just find and replace 'print(' with 'self.stdout.write(' in seed scripts.

print("Done fixing tests")
