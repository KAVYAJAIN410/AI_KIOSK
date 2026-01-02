from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

app = FastAPI()

# --- Simple in-memory context (per session) ---
context = {
    "problem": None,
    "duration": None,
    "appointment_done": False
}

# --- Appointment service ---
def book_appointment():
    return {
        "token": "A-245",
        "department": "Eye OPD"
    }

# --- Core voice agent logic ---
def handle_conversation(text: str):
    text_lower = text.lower()

    # Extract info
    if any(k in text_lower for k in ["pain", "red", "blur", "vision"]):
        context["problem"] = text

    if "day" in text_lower or "since" in text_lower:
        context["duration"] = text

    # Ask relevant questions
    if not context["problem"]:
        return "Please tell me what problem you are facing with your eyes."

    if not context["duration"]:
        return "How long have you been facing this problem?"

    # Book appointment when enough info
    if not context["appointment_done"]:
        appt = book_appointment()
        context["appointment_done"] = True

        # 🔔 Here you would also send WebSocket event to frontend
        print("📡 UI EVENT → SHOW_TOKEN", appt)

        return (
            f"I have booked your appointment. "
            f"Your token number is {appt['token']}. "
            f"Please proceed to the Eye OPD."
        )

    return "Is there anything else I can help you with?"

# --- Retell webhook ---
@app.post("/retell/webhook")
async def retell_webhook(req: Request):
    body = await req.json()

    transcript = body.get("transcript")
    if not transcript:
        return JSONResponse({"response": ""})

    print("🎤 User said:", transcript)

    response_text = handle_conversation(transcript)

    # Retell will speak whatever you return here
    return JSONResponse({
        "response": response_text
    })
