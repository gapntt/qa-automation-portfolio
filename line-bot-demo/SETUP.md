# วิธีเซ็ตอัพ LINE Bot Demo

## ขั้นตอนที่ 1: สร้าง LINE Channel

1. ไปที่ https://developers.line.biz/
2. Log in ด้วย LINE Account ส่วนตัว
3. Create Provider → ตั้งชื่อ (เช่น "MyShop")
4. Create Channel → เลือก **Messaging API**
5. กรอกข้อมูล:
   - Channel name: ชื่อร้าน
   - Channel description: คำอธิบาย
   - Category: เลือก category ที่ใกล้เคียง
6. กด Create

## ขั้นตอนที่ 2: เอา Credentials

ใน Channel Settings:
- **Channel Secret** → แท็บ "Basic settings"
- **Channel Access Token** → แท็บ "Messaging API" → Issue token

## ขั้นตอนที่ 3: ติดตั้ง Dependencies

```bash
cd line-bot-demo
python -m venv venv
source venv/bin/activate    # Mac/Linux
# หรือ venv\Scripts\activate  # Windows

pip install -r requirements.txt
```

## ขั้นตอนที่ 4: ตั้งค่า .env

```bash
cp .env.example .env
```

แก้ไฟล์ `.env`:
```
LINE_CHANNEL_SECRET=abc123...
LINE_CHANNEL_ACCESS_TOKEN=xyz789...
```

## ขั้นตอนที่ 5: รัน Bot

```bash
python app.py
```

## ขั้นตอนที่ 6: เปิด Public URL ด้วย ngrok

LINE ต้องการ HTTPS public URL — ใช้ ngrok สำหรับ development:

```bash
# ติดตั้ง ngrok: https://ngrok.com/download
ngrok http 5000
```

จะได้ URL แบบ: `https://xxxx.ngrok-free.app`

## ขั้นตอนที่ 7: ตั้ง Webhook ใน LINE Console

1. ไปที่ Channel → Messaging API
2. Webhook URL: `https://xxxx.ngrok-free.app/webhook`
3. กด Verify → ต้องขึ้น Success
4. เปิด "Use webhook"

## ทดสอบ

แอด LINE OA ด้วย QR Code ใน Console แล้วพิมพ์:
- `เมนู`
- `โปรโมชัน`
- `ติดต่อ`
- `faq`
