# =============================================================
# LINE Bot Demo - ร้านค้า/ธุรกิจทั่วไป
# Stack: Python + Flask + LINE Messaging API v3
# =============================================================

import os
from flask import Flask, request, abort
from dotenv import load_dotenv

from linebot.v3 import WebhookHandler
from linebot.v3.exceptions import InvalidSignatureError
from linebot.v3.messaging import (
    Configuration,
    ApiClient,
    MessagingApi,
    ReplyMessageRequest,
    TextMessage,
    QuickReply,
    QuickReplyItem,
    MessageAction,
)
from linebot.v3.webhooks import (
    MessageEvent,
    TextMessageContent,
    FollowEvent,
)

# ── Config ────────────────────────────────────────────────────
load_dotenv()

CHANNEL_SECRET = os.getenv("LINE_CHANNEL_SECRET", "")
CHANNEL_ACCESS_TOKEN = os.getenv("LINE_CHANNEL_ACCESS_TOKEN", "")

app = Flask(__name__)
handler = WebhookHandler(CHANNEL_SECRET)
configuration = Configuration(access_token=CHANNEL_ACCESS_TOKEN)

# ── ข้อมูลร้าน (แก้ตรงนี้ตามลูกค้า) ──────────────────────────
SHOP_INFO = {
    "name": "ร้าน Demo Coffee ☕",
    "hours": "จันทร์–ศุกร์ 08:00–18:00 น.\nเสาร์–อาทิตย์ 09:00–17:00 น.",
    "address": "123 ถนนสุขุมวิท แขวงคลองเตย กรุงเทพฯ 10110",
    "phone": "02-123-4567 / 081-234-5678",
    "line_id": "@democoffee",
    "facebook": "facebook.com/democoffee",
}

MENU = """
☕ เมนูแนะนำ
━━━━━━━━━━━━━━━━━━━━
เครื่องดื่ม
  • อเมริกาโน่ร้อน/เย็น  60/70 บาท
  • ลาเต้ร้อน/เย็น        70/80 บาท
  • คาปูชิโน่             75 บาท
  • มัทฉะลาเต้เย็น        85 บาท
  • ชาไทยเย็น             65 บาท

ขนม
  • ครัวซองต์เนย          55 บาท
  • บราวนี่ช็อกโกแลต      65 บาท
  • มัฟฟินบลูเบอร์รี่       60 บาท
━━━━━━━━━━━━━━━━━━━━
🔥 แนะนำวันนี้: มัทฉะลาเต้เย็น 85 บาท
"""

PROMOTIONS = """
🎉 โปรโมชันพิเศษ
━━━━━━━━━━━━━━━━━━━━
✅ ซื้อครบ 200 บาท แถมขนม 1 ชิ้น
✅ สมาชิก LINE OA รับส่วนลด 10%
✅ วันเกิดฟรีกาแฟ 1 แก้ว
✅ Set กาแฟ + ขนม ราคาพิเศษ 120 บาท
━━━━━━━━━━━━━━━━━━━━
💌 บันทึก LINE OA เพื่อรับสิทธิ์
"""

FAQ = {
    "มีที่จอดรถ": "✅ มีที่จอดรถบริการฟรี สำหรับลูกค้า 1 ชั่วโมง",
    "รับสั่งล่วงหน้า": "✅ รับสั่งล่วงหน้าผ่าน LINE ได้เลยครับ/ค่ะ เตรียมของรอ",
    "ส่งเดลิเวอรี่": "🛵 ส่งได้ในรัศมี 5 กม. ผ่าน Grab/LINE MAN ค่าส่งตามระยะทาง",
    "wifi": "📶 มี WiFi ฟรีสำหรับลูกค้า Password: democoffee2024",
    "รับบัตรเครดิต": "💳 รับทุกประเภท: เงินสด, บัตรเครดิต, QR Code, PromptPay",
}

# ── Quick Reply Menu (ปุ่มด่านล่าง) ──────────────────────────
def make_main_menu():
    """สร้าง Quick Reply ปุ่มเมนูหลัก"""
    items = [
        QuickReplyItem(action=MessageAction(label="☕ เมนู/ราคา", text="เมนู")),
        QuickReplyItem(action=MessageAction(label="🎉 โปรโมชัน", text="โปรโมชัน")),
        QuickReplyItem(action=MessageAction(label="🕐 เวลาเปิด", text="เวลาเปิด")),
        QuickReplyItem(action=MessageAction(label="📍 ที่อยู่", text="ที่อยู่")),
        QuickReplyItem(action=MessageAction(label="📞 ติดต่อ", text="ติดต่อ")),
        QuickReplyItem(action=MessageAction(label="❓ คำถามที่พบบ่อย", text="faq")),
    ]
    return QuickReply(items=items)


def make_faq_menu():
    """สร้าง Quick Reply ปุ่ม FAQ"""
    items = [
        QuickReplyItem(action=MessageAction(label="🚗 ที่จอดรถ", text="มีที่จอดรถ")),
        QuickReplyItem(action=MessageAction(label="📦 สั่งล่วงหน้า", text="รับสั่งล่วงหน้า")),
        QuickReplyItem(action=MessageAction(label="🛵 เดลิเวอรี่", text="ส่งเดลิเวอรี่")),
        QuickReplyItem(action=MessageAction(label="📶 WiFi", text="wifi")),
        QuickReplyItem(action=MessageAction(label="💳 ชำระเงิน", text="รับบัตรเครดิต")),
        QuickReplyItem(action=MessageAction(label="🔙 เมนูหลัก", text="เมนูหลัก")),
    ]
    return QuickReply(items=items)


# ── Reply Helpers ─────────────────────────────────────────────
def reply(reply_token, text, quick_reply=None):
    """ส่ง text message กลับ"""
    with ApiClient(configuration) as api_client:
        api = MessagingApi(api_client)
        msg = TextMessage(text=text, quick_reply=quick_reply)
        api.reply_message(ReplyMessageRequest(
            reply_token=reply_token,
            messages=[msg],
        ))


def reply_multi(reply_token, messages):
    """ส่งหลาย message พร้อมกัน (สูงสุด 5 messages)"""
    with ApiClient(configuration) as api_client:
        api = MessagingApi(api_client)
        api.reply_message(ReplyMessageRequest(
            reply_token=reply_token,
            messages=messages,
        ))


# ── Message Handler ───────────────────────────────────────────
def handle_text(reply_token, text: str):
    """ตรรกะหลักของ Bot — ตอบตามคำที่รับมา"""
    text = text.strip().lower()

    # เมนูหลัก
    if text in ["เมนูหลัก", "หน้าแรก", "main", "help", "ช่วยเหลือ"]:
        reply(reply_token,
              f"สวัสดีครับ! 👋 {SHOP_INFO['name']}\nต้องการทราบเรื่องอะไรครับ?",
              quick_reply=make_main_menu())

    # เมนูอาหาร/เครื่องดื่ม
    elif text in ["เมนู", "ราคา", "menu", "สินค้า"]:
        reply(reply_token, MENU, quick_reply=make_main_menu())

    # โปรโมชัน
    elif text in ["โปรโมชัน", "โปร", "promotion", "ส่วนลด"]:
        reply(reply_token, PROMOTIONS, quick_reply=make_main_menu())

    # เวลาเปิด-ปิด
    elif text in ["เวลาเปิด", "เวลา", "เปิดกี่โมง", "ปิดกี่โมง", "opening"]:
        reply(reply_token,
              f"🕐 เวลาทำการ\n{SHOP_INFO['hours']}",
              quick_reply=make_main_menu())

    # ที่อยู่
    elif text in ["ที่อยู่", "อยู่ที่ไหน", "address", "location", "แผนที่"]:
        reply(reply_token,
              f"📍 ที่อยู่\n{SHOP_INFO['address']}\n\n🗺️ พิมพ์ชื่อร้านใน Google Maps: {SHOP_INFO['name']}",
              quick_reply=make_main_menu())

    # ติดต่อ
    elif text in ["ติดต่อ", "โทร", "contact", "เบอร์โทร"]:
        reply(reply_token,
              f"📞 ติดต่อเรา\n"
              f"โทร: {SHOP_INFO['phone']}\n"
              f"LINE: {SHOP_INFO['line_id']}\n"
              f"Facebook: {SHOP_INFO['facebook']}",
              quick_reply=make_main_menu())

    # FAQ
    elif text in ["faq", "คำถาม", "ถามบ่อย", "คำถามที่พบบ่อย"]:
        reply(reply_token,
              "❓ คำถามที่พบบ่อย\nเลือกหัวข้อที่ต้องการครับ",
              quick_reply=make_faq_menu())

    # FAQ answers
    elif text in FAQ:
        reply(reply_token, FAQ[text], quick_reply=make_faq_menu())

    # ไม่รู้จัก → echo + แนะนำ
    else:
        reply(reply_token,
              f"ขอโทษครับ ยังไม่เข้าใจ \"{text}\" 😅\n\n"
              "ลองพิมพ์คำเหล่านี้ได้เลยครับ:\n"
              "• เมนู\n• โปรโมชัน\n• เวลาเปิด\n• ที่อยู่\n• ติดต่อ\n• faq",
              quick_reply=make_main_menu())


# ── Webhook Endpoint ──────────────────────────────────────────
@app.route("/webhook", methods=["POST"])
def webhook():
    signature = request.headers.get("X-Line-Signature", "")
    body = request.get_data(as_text=True)

    try:
        handler.handle(body, signature)
    except InvalidSignatureError:
        abort(400)

    return "OK"


# ── Event Handlers ────────────────────────────────────────────
@handler.add(FollowEvent)
def on_follow(event):
    """เมื่อมีคนแอดเป็นเพื่อน"""
    reply(event.reply_token,
          f"ยินดีต้อนรับสู่ {SHOP_INFO['name']} 🎉\n\n"
          "ขอบคุณที่แอดมาเป็นเพื่อนครับ!\n"
          "พิมพ์ 'เมนู' เพื่อดูสินค้าและราคา\n"
          "หรือกดปุ่มด้านล่างได้เลยครับ 👇",
          quick_reply=make_main_menu())


@handler.add(MessageEvent, message=TextMessageContent)
def on_message(event):
    """เมื่อได้รับข้อความ"""
    handle_text(event.reply_token, event.message.text)


# ── Run ───────────────────────────────────────────────────────
if __name__ == "__main__":
    port = int(os.getenv("FLASK_PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    print(f"LINE Bot running on port {port}")
    print(f"Webhook URL: http://localhost:{port}/webhook")
    app.run(host="0.0.0.0", port=port, debug=debug)
