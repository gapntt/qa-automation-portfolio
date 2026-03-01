# =============================================================
# สร้างข้อมูลตัวอย่าง — รายงานยอดขาย 3 สาขา มกราคม 2026
# =============================================================
import pandas as pd
import random
from datetime import date, timedelta

random.seed(42)

BRANCHES = {
    'สาขาสยาม':     'branch_siam_jan2026.xlsx',
    'สาขาอโศก':     'branch_asok_jan2026.xlsx',
    'สาขาลาดพร้าว': 'branch_ladprao_jan2026.xlsx',
}

PRODUCTS = [
    ('P001', 'อเมริกาโน่ร้อน',   60),
    ('P002', 'อเมริกาโน่เย็น',   70),
    ('P003', 'ลาเต้ร้อน',        70),
    ('P004', 'ลาเต้เย็น',        80),
    ('P005', 'คาปูชิโน่',        75),
    ('P006', 'มัทฉะลาเต้เย็น',   85),
    ('P007', 'ชาไทยเย็น',        65),
    ('P008', 'ครัวซองต์เนย',     55),
    ('P009', 'บราวนี่ช็อกโกแลต', 65),
    ('P010', 'มัฟฟินบลูเบอร์รี่', 60),
]

# จำนวนขายต่อวัน (แต่ละสาขาต่างกัน)
DAILY_RANGE = {
    'สาขาสยาม':     (40, 80),
    'สาขาอโศก':     (25, 55),
    'สาขาลาดพร้าว': (20, 45),
}

def generate_branch_data(branch_name):
    rows = []
    start = date(2026, 1, 1)
    for day_offset in range(31):
        d = start + timedelta(days=day_offset)
        if d.month != 1:
            break
        # วันหยุด (เสาร์-อาทิตย์) ขายน้อยลง
        is_weekend = d.weekday() >= 5
        lo, hi = DAILY_RANGE[branch_name]
        if is_weekend:
            lo, hi = int(lo * 0.6), int(hi * 0.6)

        # สุ่มรายการขาย
        num_transactions = random.randint(lo, hi)
        for _ in range(num_transactions):
            code, name, price = random.choice(PRODUCTS)
            qty = random.randint(1, 3)
            rows.append({
                'วันที่':        d.strftime('%Y-%m-%d'),
                'สาขา':         branch_name,
                'รหัสสินค้า':   code,
                'ชื่อสินค้า':   name,
                'จำนวน':        qty,
                'ราคาต่อหน่วย': price,
                'ยอดรวม':       qty * price,
            })
    return pd.DataFrame(rows)


def main():
    for branch_name, filename in BRANCHES.items():
        df = generate_branch_data(branch_name)
        path = f'data/{filename}'
        df.to_excel(path, index=False)
        total = df['ยอดรวม'].sum()
        print(f'  {branch_name}: {len(df):,} รายการ | ยอดรวม {total:,.0f} บาท → {path}')

    print('\nสร้างข้อมูลตัวอย่างเสร็จแล้ว!')


if __name__ == '__main__':
    print('กำลังสร้างไฟล์ Excel ตัวอย่าง...\n')
    main()
