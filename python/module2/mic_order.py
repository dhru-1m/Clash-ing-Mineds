"""
src/voice/mic_order.py
Real Microphone Voice Ordering CLI — Petpooja AI Copilot.

Records audio from the default microphone, transcribes via Whisper,
parses intent, fires upsell, builds a structured order, and POSTs
it to the Mock PoS API so the dashboard updates live.

Usage:
    python src/voice/mic_order.py
    python src/voice/mic_order.py --duration 10 --language hinglish
"""

from __future__ import annotations

import argparse
import io
import json
import os
import sys
import tempfile
import time
import wave
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv
load_dotenv()

# ── Colour helpers ────────────────────────────────────────────────────────────
class C:
    RED    = "\033[91m"; GREEN  = "\033[92m"; YELLOW = "\033[93m"
    BLUE   = "\033[94m"; PURPLE = "\033[95m"; CYAN   = "\033[96m"
    BOLD   = "\033[1m";  RESET  = "\033[0m"

def _p(colour: str, msg: str) -> None:
    print(f"{colour}{msg}{C.RESET}")

# ── Constants ─────────────────────────────────────────────────────────────────
API_BASE = f"http://localhost:{os.getenv('API_PORT', '8000')}/api/v1"
SAMPLE_RATE = 16_000      # Whisper works best at 16 kHz
CHANNELS    = 1            # Mono
DEFAULT_DUR  = 7           # seconds per recording chunk


def record_audio_chunk(duration: int = DEFAULT_DUR) -> bytes:
    """Record `duration` seconds from the default mic and return WAV bytes."""
    try:
        import sounddevice as sd
        import numpy as np
    except ImportError:
        _p(C.RED, "  sounddevice / numpy not installed. Run: pip install sounddevice numpy scipy")
        sys.exit(1)

    _p(C.YELLOW, f"\n  🎙  Recording for {duration}s — speak now...")
    audio = sd.rec(
        int(duration * SAMPLE_RATE),
        samplerate=SAMPLE_RATE,
        channels=CHANNELS,
        dtype="int16",
    )
    sd.wait()  # block until done
    _p(C.GREEN, "  ✅ Recording complete.")

    # Encode to WAV bytes in-memory
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(CHANNELS)
        wf.setsampwidth(2)        # int16 = 2 bytes
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(audio.tobytes())
    return buf.getvalue()


def transcribe_wav_bytes(wav_bytes: bytes) -> dict:
    """Send WAV bytes to Whisper or fall back to manual text input."""
    import openai

    api_key = os.getenv("OPENAI_API_KEY", "")
    if not api_key or api_key == "your_key_here":
        _p(C.YELLOW, "\n  ⚠️  No OpenAI key — switching to text input mode.")
        text = input(f"{C.CYAN}  Type your order: {C.RESET}").strip()
        from src.voice.copilot import detect_language
        return {
            "transcript": text,
            "detected_language": detect_language(text),
            "confidence": 0.95,
            "duration_seconds": 0,
        }

    client = openai.OpenAI(api_key=api_key)
    # Write to a temp file (Whisper API needs a named file)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp.write(wav_bytes)
        tmp_path = tmp.name

    try:
        _p(C.BLUE, "  🔤 Transcribing with Whisper...")
        with open(tmp_path, "rb") as f:
            resp = client.audio.transcriptions.create(
                model=os.getenv("WHISPER_MODEL", "whisper-1"),
                file=f,
                response_format="verbose_json",
            )
        transcript = getattr(resp, "text", str(resp))
        from src.voice.copilot import detect_language
        lang = detect_language(transcript)
        _p(C.GREEN, f'  ✅ Transcript: "{transcript}"')
        return {
            "transcript": transcript,
            "detected_language": lang,
            "confidence": 0.94,
            "duration_seconds": getattr(resp, "duration", 0),
        }
    finally:
        os.unlink(tmp_path)


def fetch_menu_and_queue() -> tuple[dict, list]:
    """Fetch enriched menu and upsell queue from the running API."""
    try:
        import requests
        menu_resp = requests.get(f"{API_BASE}/menu", timeout=5)
        upsell_resp = requests.get(f"{API_BASE}/revenue/upsell-queue", timeout=5)
        menu_items = menu_resp.json().get("menu", [])
        upsell_q   = upsell_resp.json().get("upsell_queue", [])
        return menu_items, upsell_q
    except Exception as e:
        _p(C.RED, f"  ❌ Cannot reach API at {API_BASE}: {e}")
        _p(C.YELLOW, "     Make sure the backend is running: uvicorn src.api.mock_pos:app --reload")
        sys.exit(1)


def build_order_from_parsed(
    parsed: dict,
    menu_items: list[dict],
    upsell_q: list[dict],
    transcript_meta: dict,
) -> dict | None:
    """Assemble the D11 Structured Order JSON ready to POST."""
    items_raw = parsed.get("items", [])
    if not items_raw:
        return None

    sku_to_price = {m["sku_id"]: m["price"] for m in menu_items}
    sku_to_cat   = {m["sku_id"]: m.get("category", "") for m in menu_items}

    order_items = []
    subtotal    = 0.0
    for it in items_raw:
        sku       = it.get("sku_id", "")
        unit_price = float(sku_to_price.get(sku, 0))
        qty       = int(it.get("quantity", 1))
        line      = unit_price * qty
        subtotal  += line
        order_items.append({
            "sku_id":      sku,
            "item_name":   it.get("name", it.get("item_name", "")),
            "quantity":    qty,
            "size":        it.get("size", "regular"),
            "spice_level": it.get("spice_level"),
            "unit_price":  unit_price,
            "line_total":  line,
            "modifiers":   [],
        })

    # ── Upsell check ──────────────────────────────────────────────────────────
    from src.voice.copilot import should_fire_upsell
    session_state = {"upsell_fired": False}
    order_for_upsell = [
        {
            "name":       i.get("name", i.get("item_name", "")),
            "category":   sku_to_cat.get(i.get("sku_id", ""), ""),
            "unit_price": float(sku_to_price.get(i.get("sku_id", ""), 0)),
            "quantity":   int(i.get("quantity", 1)),
        }
        for i in items_raw
    ]

    upsell_result = {"was_offered": False, "was_accepted": False}
    upsell_item   = should_fire_upsell(order_for_upsell, upsell_q, session_state)

    if upsell_item:
        lang = transcript_meta.get("detected_language", "english")
        prompt_key = f"upsell_prompt_{lang}"
        prompt = upsell_item.get(prompt_key, upsell_item.get("upsell_prompt_english", ""))

        _p(C.PURPLE, f"\n  ⬆  UPSELL → {prompt}")
        ans = input(f"{C.YELLOW}  Accept upsell? [y/N]: {C.RESET}").strip().lower()
        accepted = ans in ("y", "yes", "haan", "ha", "ok")

        upsell_result = {
            "was_offered":  True,
            "item_sku":     upsell_item["sku_id"],
            "item_name":    upsell_item["item_name"],
            "item_price":   float(upsell_item["price"]),
            "was_accepted": accepted,
        }
        if accepted:
            price = float(upsell_item["price"])
            subtotal += price
            order_items.append({
                "sku_id":      upsell_item["sku_id"],
                "item_name":   upsell_item["item_name"],
                "quantity":    1,
                "size":        "regular",
                "spice_level": None,
                "unit_price":  price,
                "line_total":  price,
                "modifiers":   [],
            })
            _p(C.GREEN, f"  ✅ {upsell_item['item_name']} added!")
        else:
            _p(C.CYAN, "  Okay, skipping upsell.")

    now = datetime.now()
    return {
        "order_id":              f"ORD_MIC_{now.strftime('%Y%m%d%H%M%S')}",
        "session_id":            f"SESS_MIC_{now.strftime('%H%M%S')}",
        "source":                "voice_copilot_mic",
        "customer_phone":        "+91-98XXXXXXXX",
        "order_timestamp":       now.isoformat(),
        "language_detected":     transcript_meta.get("detected_language", "english"),
        "items":                 order_items,
        "subtotal":              round(subtotal, 2),
        "upsell":                upsell_result,
        "total_value":           round(subtotal, 2),
        "call_duration_seconds": transcript_meta.get("duration_seconds", 0),
        "conversation_turns":    1,
        "confidence_score":      transcript_meta.get("confidence", 0.9),
    }


def post_order(order: dict) -> dict | None:
    """POST the structured order to the Mock PoS API."""
    try:
        import requests
        resp = requests.post(
            f"{API_BASE}/orders/create",
            json=order,
            timeout=10,
        )
        if resp.status_code == 200:
            return resp.json()
        else:
            _p(C.RED, f"  ❌ API error {resp.status_code}: {resp.text}")
            return None
    except Exception as e:
        _p(C.RED, f"  ❌ Failed to POST order: {e}")
        return None


# ── Main loop ─────────────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(description="Spice Route Kitchen — Mic Voice Ordering")
    parser.add_argument("--duration", type=int, default=DEFAULT_DUR,
                        help=f"Recording duration in seconds (default: {DEFAULT_DUR})")
    parser.add_argument("--language", default="auto",
                        choices=["auto", "english", "hindi", "hinglish"],
                        help="Language hint for NLU (default: auto-detect)")
    args = parser.parse_args()

    _p(C.BOLD + C.GREEN, "\n" + "═" * 54)
    _p(C.BOLD + C.GREEN, "  🌶️  Spice Route Kitchen — Voice Ordering Terminal")
    _p(C.BOLD + C.GREEN, "═" * 54)
    _p(C.CYAN, f"  API: {API_BASE}")

    # ── load menu & upsell queue from live API ─────────────────────────────
    _p(C.BLUE, "\n  📡 Fetching menu & upsell queue from API...")
    menu_items, upsell_q = fetch_menu_and_queue()
    _p(C.GREEN, f"  ✅ {len(menu_items)} menu items, {len(upsell_q)} upsell items ready.")

    # ── import NLU ─────────────────────────────────────────────────────────
    import pandas as pd
    from src.voice.copilot import parse_order_intent, detect_language
    menu_df = pd.DataFrame(menu_items)

    session_active = True
    while session_active:
        _p(C.BOLD, "\n" + "─" * 54)
        _p(C.CYAN, "  [R] Record order  [T] Type order  [Q] Quit")
        choice = input(f"{C.YELLOW}  Choice: {C.RESET}").strip().lower()

        if choice in ("q", "quit", "exit"):
            _p(C.GREEN, "\n  👋 Goodbye!")
            break

        # ── Get transcript ─────────────────────────────────────────────────
        if choice == "r":
            wav_bytes = record_audio_chunk(duration=args.duration)
            transcript_meta = transcribe_wav_bytes(wav_bytes)
        else:
            text = input(f"{C.CYAN}  Type your order: {C.RESET}").strip()
            lang = detect_language(text)
            transcript_meta = {
                "transcript": text,
                "detected_language": lang,
                "confidence": 0.95,
                "duration_seconds": 0,
            }

        transcript = transcript_meta["transcript"]
        lang       = transcript_meta["detected_language"]
        if not transcript:
            _p(C.YELLOW, "  ⚠️  Empty transcript, try again.")
            continue

        _p(C.BOLD, f"\n  📝 Transcript : {transcript}")
        _p(C.BOLD, f"  🗣️  Language   : {lang}")

        # ── NLU ────────────────────────────────────────────────────────────
        _p(C.BLUE, "\n  🧠 Parsing intent...")
        parsed = parse_order_intent(transcript, menu_df, lang, [])
        intent = parsed.get("intent", "unclear")
        items  = parsed.get("items", [])
        ambig  = parsed.get("ambiguities", [])

        _p(C.BOLD, f"  Intent : {intent}")
        if ambig:
            _p(C.YELLOW, f"  ⚠️  Ambiguities: {ambig}")

        if intent == "cancel_order":
            _p(C.YELLOW, "  Order cancelled.")
            continue

        if not items:
            _p(C.YELLOW, "  No items detected. Please try again.")
            continue

        # ── Show detected items ─────────────────────────────────────────────
        _p(C.BOLD + C.CYAN, "\n  🛒 Detected Items:")
        for it in items:
            name = it.get("name", it.get("item_name", "?"))
            qty  = it.get("quantity", 1)
            sz   = it.get("size", "regular")
            sp   = it.get("spice_level", "")
            extras = f"  [{sz}]" if sz != "regular" else ""
            extras += f" [{sp}]" if sp else ""
            _p(C.CYAN, f"    • {qty}× {name}{extras}")

        confirm = input(f"\n{C.YELLOW}  Confirm items? [Y/n]: {C.RESET}").strip().lower()
        if confirm in ("n", "no"):
            _p(C.YELLOW, "  Order discarded.")
            continue

        # ── Build order JSON ────────────────────────────────────────────────
        order = build_order_from_parsed(parsed, menu_items, upsell_q, transcript_meta)
        if not order:
            _p(C.RED, "  ❌ Could not build order — no valid items.")
            continue

        # ── Show order summary ──────────────────────────────────────────────
        _p(C.BOLD + C.GREEN, "\n  📦 Order Summary:")
        for it in order["items"]:
            _p(C.GREEN, f"    • {it['quantity']}× {it['item_name']}  ₹{it['line_total']:.0f}")
        _p(C.BOLD + C.GREEN, f"    {'─'*30}")
        _p(C.BOLD + C.GREEN, f"    TOTAL: ₹{order['total_value']:.0f}")

        final = input(f"\n{C.YELLOW}  Place order? [Y/n]: {C.RESET}").strip().lower()
        if final in ("n", "no"):
            _p(C.YELLOW, "  Order not placed.")
            continue

        # ── POST to API ────────────────────────────────────────────────────
        _p(C.BLUE, "\n  📡 Sending order to kitchen...")
        result = post_order(order)

        if result and result.get("success"):
            _p(C.BOLD + C.GREEN, "\n  ✅ ORDER PLACED SUCCESSFULLY!")
            _p(C.GREEN, f"     KOT ID  : {result['kot_id']}")
            _p(C.GREEN, f"     Status  : {result['status']}")
            _p(C.GREEN, f"     Est time: {result['estimated_prep_minutes']} min")
            _p(C.CYAN,  "     Dashboard should update live → http://localhost:5173")
        else:
            _p(C.RED, "  ❌ Failed to place order. Check that the API is running.")

        another = input(f"\n{C.YELLOW}  Place another order? [Y/n]: {C.RESET}").strip().lower()
        if another in ("n", "no"):
            session_active = False

    _p(C.BOLD + C.GREEN, "\n  🌶️  Thank you for using Spice Route Kitchen Voice Ordering!\n")


if __name__ == "__main__":
    main()
