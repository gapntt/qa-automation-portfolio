# =============================================================
# Excel Automation — รวม+สรุปยอดขายหลายสาขา → รายงาน Excel
# Demo: ร้านกาแฟ 3 สาขา มกราคม 2026
# =============================================================

import pandas as pd
import os
import smtplib
from pathlib import Path
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email.mime.text import MIMEText
from email import encoders
from dotenv import load_dotenv

load_dotenv()

INPUT_DIR  = Path('data')
OUTPUT_DIR = Path('output')
OUTPUT_DIR.mkdir(exist_ok=True)


# ── Step 1: อ่านและรวม Excel ทุกไฟล์ ──────────────────────────
def load_all_excel(folder: Path) -> pd.DataFrame:
    files = list(folder.glob('*.xlsx'))
    if not files:
        raise FileNotFoundError(f'ไม่พบไฟล์ .xlsx ใน {folder}')

    frames = []
    print(f'พบ {len(files)} ไฟล์:')
    for f in sorted(files):
        df = pd.read_excel(f)
        frames.append(df)
        print(f'  ✅ {f.name} ({len(df):,} แถว)')

    combined = pd.concat(frames, ignore_index=True)
    combined['วันที่'] = pd.to_datetime(combined['วันที่'])
    print(f'\nรวมแล้ว: {len(combined):,} รายการทั้งหมด\n')
    return combined


# ── Step 2: คำนวณสรุป ─────────────────────────────────────────
def summarize(df: pd.DataFrame) -> dict:
    # ยอดรวมตามสาขา
    by_branch = (
        df.groupby('สาขา')['ยอดรวม']
        .agg(['sum', 'count'])
        .rename(columns={'sum': 'ยอดรวม (บาท)', 'count': 'จำนวนรายการ'})
        .sort_values('ยอดรวม (บาท)', ascending=False)
        .reset_index()
    )
    by_branch['ยอดรวม (บาท)'] = by_branch['ยอดรวม (บาท)'].round(0)

    # ยอดรวมตามสินค้า (Top 10)
    by_product = (
        df.groupby('ชื่อสินค้า')
        .agg(จำนวนชิ้น=('จำนวน', 'sum'), ยอดรวม=('ยอดรวม', 'sum'))
        .sort_values('ยอดรวม', ascending=False)
        .head(10)
        .reset_index()
    )

    # ยอดรายวัน (Daily trend)
    by_day = (
        df.groupby(df['วันที่'].dt.date)['ยอดรวม']
        .sum()
        .reset_index()
        .rename(columns={'วันที่': 'วันที่', 'ยอดรวม': 'ยอดรวม (บาท)'})
    )
    by_day['วันที่'] = by_day['วันที่'].astype(str)

    # KPI สรุป
    kpi = {
        'ยอดขายรวม':       df['ยอดรวม'].sum(),
        'จำนวนรายการ':     len(df),
        'เฉลี่ยต่อวัน':    df['ยอดรวม'].sum() / df['วันที่'].dt.day.max(),
        'สาขาทำยอดสูงสุด': by_branch.iloc[0]['สาขา'],
        'สินค้าขายดีสุด':  by_product.iloc[0]['ชื่อสินค้า'],
        'วันที่สร้างรายงาน': datetime.now().strftime('%d/%m/%Y %H:%M'),
    }

    return {
        'kpi':        kpi,
        'by_branch':  by_branch,
        'by_product': by_product,
        'by_day':     by_day,
        'raw':        df,
    }


# ── Step 3: สร้าง Excel รายงานสวยงาม ─────────────────────────
def export_excel(summary: dict, output_path: Path):
    kpi        = summary['kpi']
    by_branch  = summary['by_branch']
    by_product = summary['by_product']
    by_day     = summary['by_day']
    raw        = summary['raw']

    writer = pd.ExcelWriter(output_path, engine='xlsxwriter')
    wb     = writer.book

    # --- Styles ---
    fmt_title   = wb.add_format({'bold': True, 'font_size': 16, 'font_color': '#FFFFFF', 'bg_color': '#2E4057', 'align': 'center', 'valign': 'vcenter'})
    fmt_header  = wb.add_format({'bold': True, 'font_color': '#FFFFFF', 'bg_color': '#048A81', 'align': 'center', 'border': 1})
    fmt_label   = wb.add_format({'bold': True, 'font_color': '#2E4057', 'bg_color': '#E8F4FD', 'border': 1, 'indent': 1})
    fmt_value   = wb.add_format({'num_format': '#,##0', 'border': 1, 'align': 'right'})
    fmt_value_s = wb.add_format({'border': 1, 'align': 'center'})
    fmt_money   = wb.add_format({'num_format': '#,##0.00 "บาท"', 'border': 1, 'align': 'right'})
    fmt_section = wb.add_format({'bold': True, 'font_size': 12, 'font_color': '#2E4057', 'bottom': 2, 'bottom_color': '#048A81'})
    fmt_row_alt = wb.add_format({'bg_color': '#F0FAF9', 'border': 1})
    fmt_row_alt_r = wb.add_format({'bg_color': '#F0FAF9', 'border': 1, 'align': 'right', 'num_format': '#,##0'})

    # ════════════════════════════════════════════════════════
    # Sheet 1: แดชบอร์ดสรุป
    # ════════════════════════════════════════════════════════
    ws = wb.add_worksheet('📊 สรุปภาพรวม')
    writer.sheets['📊 สรุปภาพรวม'] = ws

    ws.set_column('A:A', 28)
    ws.set_column('B:B', 22)
    ws.set_column('C:F', 18)
    ws.set_row(0, 40)

    # Title
    ws.merge_range('A1:F1', '📋 รายงานสรุปยอดขาย — มกราคม 2026', fmt_title)

    # KPI Cards
    ws.write('A3', '📌 ตัวชี้วัดหลัก (KPI)', fmt_section)
    kpi_rows = [
        ('💰 ยอดขายรวม',         f"{kpi['ยอดขายรวม']:,.0f} บาท"),
        ('🧾 จำนวนรายการทั้งหมด', f"{kpi['จำนวนรายการ']:,} รายการ"),
        ('📅 เฉลี่ยต่อวัน',       f"{kpi['เฉลี่ยต่อวัน']:,.0f} บาท"),
        ('🏆 สาขาทำยอดสูงสุด',    kpi['สาขาทำยอดสูงสุด']),
        ('⭐ สินค้าขายดีที่สุด',   kpi['สินค้าขายดีสุด']),
        ('🕐 วันที่สร้างรายงาน',   kpi['วันที่สร้างรายงาน']),
    ]
    for i, (label, value) in enumerate(kpi_rows):
        ws.write(3 + i, 0, label,  fmt_label)
        ws.write(3 + i, 1, value,  fmt_value_s)

    # ยอดตามสาขา
    ws.write('A11', '🏪 ยอดขายตามสาขา', fmt_section)
    ws.write('A12', 'สาขา', fmt_header)
    ws.write('B12', 'ยอดรวม (บาท)', fmt_header)
    ws.write('C12', 'จำนวนรายการ', fmt_header)
    for i, row in by_branch.iterrows():
        fmt_r = fmt_row_alt if i % 2 == 0 else wb.add_format({'border': 1})
        fmt_n = fmt_row_alt_r if i % 2 == 0 else fmt_value
        ws.write(12 + i, 0, row['สาขา'],               fmt_r)
        ws.write(12 + i, 1, row['ยอดรวม (บาท)'],       fmt_n)
        ws.write(12 + i, 2, row['จำนวนรายการ'],         fmt_n)

    # Chart — ยอดตามสาขา
    chart_branch = wb.add_chart({'type': 'column'})
    chart_branch.add_series({
        'name':       'ยอดขาย',
        'categories': ['📊 สรุปภาพรวม', 13, 0, 12 + len(by_branch), 0],
        'values':     ['📊 สรุปภาพรวม', 13, 1, 12 + len(by_branch), 1],
        'fill':       {'color': '#048A81'},
    })
    chart_branch.set_title({'name': 'ยอดขายตามสาขา'})
    chart_branch.set_x_axis({'name': 'สาขา'})
    chart_branch.set_y_axis({'name': 'บาท', 'num_format': '#,##0'})
    chart_branch.set_size({'width': 480, 'height': 300})
    ws.insert_chart('D3', chart_branch)

    # ════════════════════════════════════════════════════════
    # Sheet 2: Top 10 สินค้า
    # ════════════════════════════════════════════════════════
    by_product.to_excel(writer, sheet_name='🏅 สินค้าขายดี', index=False, startrow=2)
    ws2 = writer.sheets['🏅 สินค้าขายดี']
    ws2.set_column('A:A', 24)
    ws2.set_column('B:C', 18)
    ws2.merge_range('A1:C1', '🏅 Top 10 สินค้าขายดีประจำเดือน', fmt_title)
    for col, header in enumerate(['ชื่อสินค้า', 'จำนวนชิ้น', 'ยอดรวม (บาท)']):
        ws2.write(2, col, header, fmt_header)

    chart_prod = wb.add_chart({'type': 'bar'})
    chart_prod.add_series({
        'name':       'ยอดรวม',
        'categories': ['🏅 สินค้าขายดี', 3, 0, 3 + len(by_product) - 1, 0],
        'values':     ['🏅 สินค้าขายดี', 3, 2, 3 + len(by_product) - 1, 2],
        'fill':       {'color': '#F76C5E'},
    })
    chart_prod.set_title({'name': 'Top 10 สินค้าขายดีที่สุด'})
    chart_prod.set_size({'width': 480, 'height': 340})
    ws2.insert_chart('E3', chart_prod)

    # ════════════════════════════════════════════════════════
    # Sheet 3: ยอดรายวัน
    # ════════════════════════════════════════════════════════
    by_day.to_excel(writer, sheet_name='📅 ยอดรายวัน', index=False, startrow=2)
    ws3 = writer.sheets['📅 ยอดรายวัน']
    ws3.set_column('A:A', 16)
    ws3.set_column('B:B', 18)
    ws3.merge_range('A1:B1', '📅 ยอดขายรายวัน มกราคม 2026', fmt_title)
    for col, header in enumerate(['วันที่', 'ยอดรวม (บาท)']):
        ws3.write(2, col, header, fmt_header)

    chart_day = wb.add_chart({'type': 'line'})
    chart_day.add_series({
        'name':       'ยอดขายรายวัน',
        'categories': ['📅 ยอดรายวัน', 3, 0, 3 + len(by_day) - 1, 0],
        'values':     ['📅 ยอดรายวัน', 3, 1, 3 + len(by_day) - 1, 1],
        'line':       {'color': '#2E4057', 'width': 2.5},
        'marker':     {'type': 'circle', 'size': 6, 'fill': {'color': '#048A81'}},
    })
    chart_day.set_title({'name': 'แนวโน้มยอดขายรายวัน'})
    chart_day.set_size({'width': 640, 'height': 320})
    ws3.insert_chart('D3', chart_day)

    # ════════════════════════════════════════════════════════
    # Sheet 4: ข้อมูลดิบ (Raw Data)
    # ════════════════════════════════════════════════════════
    raw_out = raw.copy()
    raw_out['วันที่'] = raw_out['วันที่'].dt.strftime('%Y-%m-%d')
    raw_out.to_excel(writer, sheet_name='📄 ข้อมูลดิบ', index=False, startrow=2)
    ws4 = writer.sheets['📄 ข้อมูลดิบ']
    ws4.merge_range('A1:G1', '📄 ข้อมูลดิบทั้งหมด (All Transactions)', fmt_title)
    ws4.set_column('A:A', 14)
    ws4.set_column('B:B', 18)
    ws4.set_column('C:D', 18)
    ws4.set_column('E:G', 16)
    for col, header in enumerate(raw_out.columns):
        ws4.write(2, col, header, fmt_header)

    writer.close()
    print(f'✅ สร้างรายงาน: {output_path}')


# ── Step 4: ส่งเมล (Optional) ────────────────────────────────
def send_email(report_path: Path):
    user     = os.getenv('GMAIL_USER', '')
    password = os.getenv('GMAIL_APP_PASSWORD', '')
    to_email = os.getenv('EMAIL_TO', '')

    if not all([user, password, to_email]):
        print('⚠️  ไม่มีค่า email ใน .env — ข้ามการส่งเมล')
        return

    print(f'📧 กำลังส่งเมลไปที่ {to_email}...')

    msg = MIMEMultipart()
    msg['From']    = user
    msg['To']      = to_email
    msg['Subject'] = '📊 รายงานยอดขายประจำเดือน มกราคม 2026'

    body = (
        'เรียน ผู้จัดการ\n\n'
        'กรุณาพบรายงานสรุปยอดขายประจำเดือนมกราคม 2026 แนบมาด้วยครับ\n\n'
        'รายละเอียด:\n'
        '- รายงานยอดขายแยกตามสาขา\n'
        '- Top 10 สินค้าขายดี\n'
        '- แนวโน้มยอดขายรายวัน\n'
        '- ข้อมูลดิบทั้งหมด\n\n'
        'ขอแสดงความนับถือ\n'
        'ระบบรายงานอัตโนมัติ'
    )
    msg.attach(MIMEText(body, 'plain', 'utf-8'))

    with open(report_path, 'rb') as f:
        part = MIMEBase('application', 'octet-stream')
        part.set_payload(f.read())
    encoders.encode_base64(part)
    part.add_header('Content-Disposition', f'attachment; filename="{report_path.name}"')
    msg.attach(part)

    with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
        server.login(user, password)
        server.sendmail(user, to_email, msg.as_string())

    print(f'✅ ส่งเมลสำเร็จ → {to_email}')


# ── Main ──────────────────────────────────────────────────────
def main():
    print('=' * 55)
    print('  Excel Automation — สรุปยอดขายรายเดือน')
    print('=' * 55)

    # 1. โหลดและรวม Excel
    print('\n[1/4] กำลังโหลดไฟล์ Excel...')
    df = load_all_excel(INPUT_DIR)

    # 2. คำนวณสรุป
    print('[2/4] กำลังคำนวณสรุป...')
    summary = summarize(df)

    kpi = summary['kpi']
    print(f"  💰 ยอดรวม:        {kpi['ยอดขายรวม']:>12,.0f} บาท")
    print(f"  🧾 จำนวนรายการ:   {kpi['จำนวนรายการ']:>12,} รายการ")
    print(f"  🏆 สาขายอดสูงสุด: {kpi['สาขาทำยอดสูงสุด']}")
    print(f"  ⭐ สินค้าขายดี:   {kpi['สินค้าขายดีสุด']}")

    # 3. Export Excel
    timestamp   = datetime.now().strftime('%Y%m%d_%H%M%S')
    output_path = OUTPUT_DIR / f'sales_report_jan2026_{timestamp}.xlsx'
    print(f'\n[3/4] กำลังสร้างรายงาน Excel...')
    export_excel(summary, output_path)

    # 4. ส่งเมล
    print('\n[4/4] ส่งเมล...')
    send_email(output_path)

    print('\n' + '=' * 55)
    print(f'  เสร็จสิ้น! รายงานอยู่ที่: {output_path}')
    print('=' * 55)


if __name__ == '__main__':
    main()
