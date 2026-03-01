# =============================================================
# Clinic Booking System — Flask Demo
# Features: จองคิว / ดูสถานะ / Admin Dashboard / Export Excel
# =============================================================

import json
import os
from datetime import datetime, date, timedelta
from pathlib import Path
from flask import Flask, render_template, request, redirect, url_for, jsonify, send_file, session, abort
import pandas as pd
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'clinic-demo-secret-2026')

DATA_FILE    = Path('data/bookings.json')
ADMIN_PASS   = os.getenv('ADMIN_PASSWORD', '1234')
CLINIC_NAME  = os.getenv('CLINIC_NAME', 'คลินิกเวชกรรม ดร.สมใจ')

# ── Time Slots ────────────────────────────────────────────────
TIME_SLOTS = [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
    '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
    '16:00', '16:30',
]
MAX_PER_SLOT = 1  # จำนวนสูงสุดต่อ slot

# ── Data Helpers ──────────────────────────────────────────────
def load_bookings() -> list:
    if not DATA_FILE.exists():
        DATA_FILE.write_text('{"bookings": []}')
    return json.loads(DATA_FILE.read_text())['bookings']


def save_bookings(bookings: list):
    DATA_FILE.write_text(json.dumps({'bookings': bookings}, ensure_ascii=False, indent=2))


def next_id() -> str:
    bookings = load_bookings()
    today    = date.today().strftime('%Y%m%d')
    today_n  = sum(1 for b in bookings if b['id'].startswith(f'CLN-{today}'))
    return f'CLN-{today}-{today_n + 1:03d}'


def get_booked_slots(target_date: str) -> set:
    bookings = load_bookings()
    return {
        b['time'] for b in bookings
        if b['date'] == target_date and b['status'] != 'cancelled'
    }

# ── Status Thai Labels ────────────────────────────────────────
STATUS_LABEL = {
    'pending':   ('รอยืนยัน',  'warning'),
    'confirmed': ('ยืนยันแล้ว', 'success'),
    'completed': ('เสร็จสิ้น',  'secondary'),
    'cancelled': ('ยกเลิก',     'danger'),
}

# ════════════════════════════════════════════════════════════
# Patient Routes
# ════════════════════════════════════════════════════════════

@app.route('/')
def index():
    """หน้าจองคิว"""
    # วันที่ที่เปิดจอง: พรุ่งนี้ถึง 30 วันข้างหน้า (ไม่รับวันหยุด)
    today      = date.today()
    open_dates = []
    d          = today + timedelta(days=1)
    while len(open_dates) < 30:
        if d.weekday() < 5:  # จันทร์–ศุกร์เท่านั้น
            open_dates.append(d.strftime('%Y-%m-%d'))
        d += timedelta(days=1)

    return render_template('index.html',
                           clinic_name=CLINIC_NAME,
                           open_dates=open_dates,
                           time_slots=TIME_SLOTS)


@app.route('/api/slots')
def api_slots():
    """API: คืน slots ที่ยังว่างของวันที่เลือก"""
    target_date  = request.args.get('date', '')
    booked       = get_booked_slots(target_date)
    available    = [t for t in TIME_SLOTS if t not in booked]
    return jsonify({'available': available, 'booked': list(booked)})


@app.route('/book', methods=['POST'])
def book():
    """รับฟอร์มจองและบันทึก"""
    name   = request.form.get('name', '').strip()
    phone  = request.form.get('phone', '').strip()
    date_s = request.form.get('date', '').strip()
    time_s = request.form.get('time', '').strip()
    reason = request.form.get('reason', '').strip()

    # Validation
    errors = []
    if not name:   errors.append('กรุณากรอกชื่อ-นามสกุล')
    if not phone:  errors.append('กรุณากรอกเบอร์โทรศัพท์')
    if not date_s: errors.append('กรุณาเลือกวันที่นัด')
    if not time_s: errors.append('กรุณาเลือกเวลานัด')

    if not errors:
        # เช็คว่า slot ว่างไหม
        if time_s in get_booked_slots(date_s):
            errors.append('เวลานี้มีผู้จองแล้ว กรุณาเลือกเวลาอื่น')

    if errors:
        return render_template('index.html',
                               clinic_name=CLINIC_NAME,
                               open_dates=[],
                               time_slots=TIME_SLOTS,
                               errors=errors,
                               form=request.form)

    # บันทึก
    booking_id = next_id()
    bookings   = load_bookings()
    bookings.append({
        'id':         booking_id,
        'name':       name,
        'phone':      phone,
        'date':       date_s,
        'time':       time_s,
        'reason':     reason or '-',
        'status':     'pending',
        'created_at': datetime.now().isoformat(timespec='seconds'),
    })
    save_bookings(bookings)

    return redirect(url_for('confirm', booking_id=booking_id))


@app.route('/confirm/<booking_id>')
def confirm(booking_id):
    """หน้ายืนยันการจอง"""
    bookings = load_bookings()
    booking  = next((b for b in bookings if b['id'] == booking_id), None)
    if not booking:
        abort(404)

    label, color = STATUS_LABEL.get(booking['status'], ('?', 'secondary'))
    return render_template('confirm.html',
                           clinic_name=CLINIC_NAME,
                           booking=booking,
                           status_label=label,
                           status_color=color)


@app.route('/status')
def check_status():
    """ตรวจสอบสถานะการจองด้วย Booking ID"""
    booking_id = request.args.get('id', '').strip().upper()
    booking    = None
    error      = None

    if booking_id:
        bookings = load_bookings()
        booking  = next((b for b in bookings if b['id'] == booking_id), None)
        if not booking:
            error = f'ไม่พบรหัสการจอง "{booking_id}"'

    label, color = STATUS_LABEL.get(booking['status'], ('?', 'secondary')) if booking else ('', '')
    return render_template('status.html',
                           clinic_name=CLINIC_NAME,
                           booking=booking,
                           status_label=label,
                           status_color=color,
                           error=error,
                           query_id=booking_id)


# ════════════════════════════════════════════════════════════
# Admin Routes
# ════════════════════════════════════════════════════════════

@app.route('/admin/login', methods=['GET', 'POST'])
def admin_login():
    error = None
    if request.method == 'POST':
        if request.form.get('password') == ADMIN_PASS:
            session['admin'] = True
            return redirect(url_for('admin'))
        error = 'รหัสผ่านไม่ถูกต้อง'
    return render_template('admin_login.html', clinic_name=CLINIC_NAME, error=error)


@app.route('/admin/logout')
def admin_logout():
    session.pop('admin', None)
    return redirect(url_for('admin_login'))


@app.route('/admin')
def admin():
    if not session.get('admin'):
        return redirect(url_for('admin_login'))

    bookings   = load_bookings()
    filter_date = request.args.get('date', '')
    filter_status = request.args.get('status', '')

    filtered = bookings
    if filter_date:
        filtered = [b for b in filtered if b['date'] == filter_date]
    if filter_status:
        filtered = [b for b in filtered if b['status'] == filter_status]

    # เรียงตามวันที่ + เวลา
    filtered.sort(key=lambda b: (b['date'], b['time']))

    # สรุปตัวเลข
    stats = {
        'total':     len(bookings),
        'pending':   sum(1 for b in bookings if b['status'] == 'pending'),
        'confirmed': sum(1 for b in bookings if b['status'] == 'confirmed'),
        'today':     sum(1 for b in bookings if b['date'] == date.today().strftime('%Y-%m-%d')),
    }

    return render_template('admin.html',
                           clinic_name=CLINIC_NAME,
                           bookings=filtered,
                           stats=stats,
                           status_label=STATUS_LABEL,
                           filter_date=filter_date,
                           filter_status=filter_status)


@app.route('/admin/update', methods=['POST'])
def admin_update():
    if not session.get('admin'):
        abort(403)

    booking_id = request.form.get('booking_id')
    new_status = request.form.get('status')

    if new_status not in STATUS_LABEL:
        abort(400)

    bookings = load_bookings()
    for b in bookings:
        if b['id'] == booking_id:
            b['status']     = new_status
            b['updated_at'] = datetime.now().isoformat(timespec='seconds')
            break
    save_bookings(bookings)
    return redirect(request.referrer or url_for('admin'))


@app.route('/admin/export')
def admin_export():
    if not session.get('admin'):
        abort(403)

    bookings = load_bookings()
    if not bookings:
        return 'ไม่มีข้อมูล', 404

    df = pd.DataFrame(bookings)
    df = df.rename(columns={
        'id':         'รหัสการจอง',
        'name':       'ชื่อ-นามสกุล',
        'phone':      'เบอร์โทร',
        'date':       'วันที่นัด',
        'time':       'เวลานัด',
        'reason':     'อาการ/เหตุผล',
        'status':     'สถานะ',
        'created_at': 'วันที่จอง',
    })
    df['สถานะ'] = df['สถานะ'].map(lambda s: STATUS_LABEL.get(s, (s,))[0])

    out_path = Path('data/export_bookings.xlsx')
    df.to_excel(out_path, index=False)
    return send_file(out_path, as_attachment=True,
                     download_name=f'bookings_{date.today()}.xlsx')


if __name__ == '__main__':
    print(f'Clinic Booking System — {CLINIC_NAME}')
    print('Admin password:', ADMIN_PASS)
    print('URL: http://localhost:5001')
    print('Admin: http://localhost:5001/admin')
    app.run(debug=True, port=5001)
