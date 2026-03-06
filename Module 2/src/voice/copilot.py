"""
src/voice/copilot.py
AI Voice Ordering Copilot for Petpooja AI Copilot.
Orchestrates STT → Language Detection → NLU → Item Mapping → Upsell → Order Confirmation.
"""

from __future__ import annotations

import json
import os
import re
import time
from datetime import datetime
from typing import Any
from uuid import uuid4

import pandas as pd
from dotenv import load_dotenv

load_dotenv()

# No OpenAI API key required — all NLU is rule-based
UPSELL_SKIP_ABOVE = float(os.getenv("UPSELL_SKIP_ABOVE_ORDER_VALUE", "500"))

HINDI_WORDS = {
    "ek", "do", "teen", "char", "panch", "chah", "saat", "aath", "nau", "das",
    "chahiye", "dena", "lao", "bhai", "yaar", "please", "aur", "saath", "bhi",
    "karo", "karein", "loge", "lo", "full", "half", "spicy", "add",
}
DEVANAGARI_PATTERN = re.compile(r"[\u0900-\u097F]")


# ---------------------------------------------------------------------------
# STT
# ---------------------------------------------------------------------------


def transcribe_audio(audio_input: Any, mock: bool = False) -> dict[str, Any]:
    """Pass-through transcription — browser Web Speech API handles real STT.

    When called from tests or the Python CLI this treats audio_input as the
    transcript text directly (no Whisper / OpenAI required).
    """
    text = str(audio_input)
    lang = detect_language(text)
    return {
        "transcript": text,
        "detected_language": lang,
        "confidence": 0.95,
        "duration_seconds": len(text.split()) * 0.4,
    }


# ---------------------------------------------------------------------------
# Language detection
# ---------------------------------------------------------------------------


def detect_language(text: str) -> str:
    """Detect if text is english, hindi, hinglish, or other.

    Parameters
    ----------
    text : str
        Input transcript.

    Returns
    -------
    str
        One of 'english', 'hindi', 'hinglish', 'other'.
    """
    if DEVANAGARI_PATTERN.search(text):
        return "hindi"

    words = set(text.lower().split())
    hindi_count = len(words & HINDI_WORDS)
    total_words = max(len(words), 1)

    try:
        from langdetect import detect
        detected = detect(text)
        if detected == "hi":
            if hindi_count / total_words < 0.6:
                return "hinglish"
            return "hindi"
        elif detected == "en":
            if hindi_count / total_words > 0.25:
                return "hinglish"
            return "english"
    except Exception:
        pass

    if hindi_count / total_words > 0.4:
        return "hinglish" if total_words > 3 else "hindi"
    return "english"


# ---------------------------------------------------------------------------
# NLU — parse order intent via LLM
# ---------------------------------------------------------------------------


def parse_order_intent(
    transcript: str,
    menu_df: pd.DataFrame,
    language: str,
    conversation_history: list[dict],
) -> dict[str, Any]:
    """Extract order intent from transcript using the rule-based parser.

    Parameters
    ----------
    transcript : str
        Customer speech transcript.
    menu_df : pd.DataFrame
        Enriched menu with sku_id, item_name, price, category.
    language : str
        Detected language.
    conversation_history : list[dict]
        Previous turns in the conversation.

    Returns
    -------
    dict
        intent, items, ambiguities, response_text.
    """
    return _rule_based_intent(transcript, menu_df, language)


# ---------------------------------------------------------------------------
# Quantity word maps — English + Hindi
# ---------------------------------------------------------------------------

_NUM_WORDS: dict[str, int] = {
    # English
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    # Hindi transliterations
    "ek": 1, "do": 2, "teen": 3, "char": 4, "paanch": 5, "panch": 5,
    "chah": 6, "chhah": 6, "saat": 7, "aath": 8, "nau": 9, "das": 10,
    # Approximate / variants
    "ek": 1, "dono": 2, "dono": 2,
}


def _extract_quantity(text_lower: str, item_name_lower: str) -> int:
    """
    Search for a quantity token in the 3 words before and 2 words after
    the item name in the transcript.

    Examples that all resolve to qty=4 for "mango lassi":
        "4 mango lassi", "four mango lassi", "char mango lassi",
        "mango lassi 4", "mango lassi char"
    """
    # Find character position of item in text
    pos = text_lower.find(item_name_lower)
    if pos == -1:
        return 1

    # Words before item (up to 3)
    before = text_lower[:pos].split()
    # Words after item (up to 2)
    after = text_lower[pos + len(item_name_lower):].split()

    window = before[-3:] + after[:2]
    for token in reversed(window):            # prefer closer tokens
        token = token.strip(".,!?")
        if token.isdigit():
            return max(1, int(token))
        if token in _NUM_WORDS:
            return _NUM_WORDS[token]
    return 1


def _extract_size(text_lower: str, item_name_lower: str, category: str) -> str:
    """Extract size modifier (half/full) for Main category items only."""
    if category.lower() not in ("main", "rice"):
        return "regular"
    pos = text_lower.find(item_name_lower)
    if pos == -1:
        return "regular"
    window = text_lower[max(0, pos - 30): pos + len(item_name_lower) + 30]
    if "half" in window or "adha" in window:
        return "half"
    if "full" in window:
        return "full"
    return "regular"


def _extract_spice(text_lower: str, item_name_lower: str) -> str | None:
    """Extract spice level near an item mention."""
    pos = text_lower.find(item_name_lower)
    if pos == -1:
        return None
    window = text_lower[max(0, pos - 30): pos + len(item_name_lower) + 30]
    for level in ("extra spicy", "very spicy", "spicy", "medium", "mild", "teekha"):
        if level in window:
            return level.replace("teekha", "spicy")
    return None


def _rule_based_intent(
    transcript: str,
    menu_df: pd.DataFrame,
    language: str,
) -> dict[str, Any]:
    """
    Robust rule-based intent parser.
    Handles quantities in English, Hindi numbers, and digits.
    Deduplicates items that appear multiple times in the same transcript.
    """
    text_lower = transcript.lower()

    # ── Intent shortcuts ────────────────────────────────────────────────────
    if any(w in text_lower for w in ["cancel", "cancel karo", "baad mein"]):
        return {"intent": "cancel_order", "items": [], "ambiguities": [],
                "response_text": "Sure, your order has been cancelled. Call us anytime!"}

    if any(w in text_lower for w in ["haan theek hai", "yes confirm", "confirm"]):
        return {"intent": "confirm_order", "items": [], "ambiguities": [],
                "response_text": "Order confirmed! Preparing your food."}

    if any(w in text_lower for w in ["nahi chahiye", "no thanks", "reject", "nahi"]):
        return {"intent": "reject_upsell", "items": [], "ambiguities": [],
                "response_text": "No problem! Confirming your order."}

    if any(w in text_lower for w in ["add kar do", "add karo", "haan", "yes add", "theek hai"]):
        return {"intent": "accept_upsell", "items": [], "ambiguities": [],
                "response_text": "Added! Anything else?"}

    # ── Ambiguity checks ────────────────────────────────────────────────────
    ambiguities = []
    if "makhani" in text_lower and "paneer butter masala" not in text_lower \
            and "paneer lababdar" not in text_lower:
        ambiguities.append("makhani ambiguous: Paneer Butter Masala or Paneer Lababdar?")
    if re.search(r'\blassi\b', text_lower) \
            and "sweet lassi" not in text_lower and "mango lassi" not in text_lower:
        ambiguities.append("lassi type not specified: Sweet Lassi or Mango Lassi?")
    if re.search(r'\bdal\b', text_lower) \
            and "dal makhani" not in text_lower and "dal tadka" not in text_lower:
        ambiguities.append("dal type not specified: Dal Makhani or Dal Tadka?")

    # ── Item matching — longest name first to avoid partial matches ─────────
    # Sort by length descending so "Paneer Butter Masala" matches before "Paneer"
    sorted_menu = menu_df.sort_values("item_name", key=lambda s: s.str.len(), ascending=False)

    matched: list[dict] = []
    seen_skus: set[str] = set()
    remaining_text = text_lower

    for _, row in sorted_menu.iterrows():
        name_lower = row["item_name"].lower()
        if name_lower not in remaining_text:
            continue

        sku = str(row["sku_id"])
        if sku in seen_skus:
            continue
        seen_skus.add(sku)

        qty   = _extract_quantity(remaining_text, name_lower)
        size  = _extract_size(remaining_text, name_lower, str(row.get("category", "")))
        spice = _extract_spice(remaining_text, name_lower)

        matched.append({
            "sku_id":      sku,
            "name":        row["item_name"],
            "quantity":    qty,
            "size":        size,
            "spice_level": spice,
        })

        # Remove matched segment so we don't double-count sub-strings
        remaining_text = remaining_text.replace(name_lower, "", 1)

    # ── Also try fuzzy matching for partial/misspelt names ──────────────────
    if not matched:
        try:
            from rapidfuzz import process, fuzz
            choices = menu_df["item_name"].tolist()
            # Try each "word group" in transcript
            words = text_lower.split()
            for n in range(min(5, len(words)), 0, -1):
                for start in range(len(words) - n + 1):
                    phrase = " ".join(words[start:start + n])
                    result = process.extractOne(phrase, choices, scorer=fuzz.WRatio)
                    if result and result[1] >= 72:
                        match_name = result[0]
                        if not any(m["name"] == match_name for m in matched):
                            row = menu_df[menu_df["item_name"] == match_name].iloc[0]
                            qty = _extract_quantity(text_lower, phrase)
                            matched.append({
                                "sku_id":      str(row["sku_id"]),
                                "name":        match_name,
                                "quantity":    qty,
                                "size":        _extract_size(text_lower, phrase, str(row.get("category", ""))),
                                "spice_level": None,
                            })
        except Exception:
            pass

    intent = "unclear" if ambiguities else ("place_order" if matched else "unclear")

    if matched:
        items_str = ", ".join(
            f"{m['quantity']}x {m['name']}" if m['quantity'] > 1 else m['name']
            for m in matched
        )
        resp = f"Got it! {items_str}. Shall I confirm your order?"
    else:
        resp = "I'm sorry, I couldn't recognise any items. Please repeat your order."

    return {
        "intent":        intent,
        "items":         matched,
        "ambiguities":   ambiguities,
        "response_text": resp,
    }


# ---------------------------------------------------------------------------
# Fuzzy item matching
# ---------------------------------------------------------------------------


def fuzzy_match_item(
    item_name: str,
    menu_df: pd.DataFrame,
    threshold: int = 75,
) -> list[dict[str, Any]]:
    """Fuzzy-match a customer's item name against the menu.

    Parameters
    ----------
    item_name : str
        Raw item mention from the customer.
    menu_df : pd.DataFrame
        Menu with item_name, sku_id, price.
    threshold : int
        Minimum similarity score (0–100).

    Returns
    -------
    list[dict]
        Top 3 matches above threshold.
    """
    try:
        from rapidfuzz import process, fuzz
    except ImportError:
        return []

    choices = menu_df["item_name"].tolist()
    results = process.extract(item_name, choices, scorer=fuzz.WRatio, limit=3)
    matches = []
    for match_name, score, _ in results:
        if score >= threshold:
            row = menu_df[menu_df["item_name"] == match_name].iloc[0]
            matches.append({
                "sku_id": row["sku_id"],
                "item_name": match_name,
                "price": float(row["price"]),
                "score": score,
            })
    return matches


# ---------------------------------------------------------------------------
# Upsell firing logic
# ---------------------------------------------------------------------------


def should_fire_upsell(
    current_order: list[dict],
    upsell_queue: list[dict],
    session_state: dict,
) -> dict[str, Any] | None:
    """Determine whether to fire an upsell and which item.

    Rules:
    - Max one upsell per call.
    - Don't fire if order total > ₹500.
    - Select highest-ranked upsell whose trigger_condition matches.

    Parameters
    ----------
    current_order : list[dict]
        Items confirmed in the current order (each with unit_price, quantity, category).
    upsell_queue : list[dict]
        Ranked upsell items from the Revenue Engine.
    session_state : dict
        Tracks whether upsell has already been fired.

    Returns
    -------
    dict | None
        The upsell item dict or None.
    """
    if session_state.get("upsell_fired", False):
        return None

    # Compute current total
    order_total = sum(
        item.get("unit_price", 0) * item.get("quantity", 1) for item in current_order
    )
    if order_total > UPSELL_SKIP_ABOVE:
        return None

    # Categorise items in current order
    item_names = {item.get("name", "").lower() for item in current_order}
    categories = {item.get("category", "").lower() for item in current_order}

    has_main = "main" in categories
    has_starter = "starter" in categories and not has_main
    has_bread = "bread" in categories
    has_beverage = "beverage" in categories
    item_count = sum(item.get("quantity", 1) for item in current_order)

    def _condition_matches(cond: str) -> bool:
        if cond == "any_main_course":
            return has_main
        elif cond == "any_starter":
            return has_starter
        elif cond == "any_bread":
            return has_bread and not has_main
        elif cond == "post_meal_3plus_items":
            return item_count >= 3
        elif cond == "beverage_missing":
            return not has_beverage
        return False

    for upsell_item in upsell_queue:
        cond = upsell_item.get("trigger_condition", "any_main_course")
        if _condition_matches(cond):
            # Don't upsell something already ordered
            if upsell_item["item_name"].lower() not in item_names:
                return upsell_item

    return None


# ---------------------------------------------------------------------------
# Full voice session
# ---------------------------------------------------------------------------


def run_voice_session(
    audio_source: Any,
    menu_df: pd.DataFrame,
    upsell_queue: list[dict],
    mock: bool = True,
) -> dict[str, Any]:
    """Orchestrate a full voice ordering session.

    Parameters
    ----------
    audio_source : str | list[str]
        Audio file path(s), text transcript(s), or list of transcripts for multi-turn.
    menu_df : pd.DataFrame
        Enriched menu.
    upsell_queue : list[dict]
        Ranked upsell items.
    mock : bool
        If True, treat audio_source as text transcripts.

    Returns
    -------
    dict
        Full session with final order, conversation log, upsell outcome, duration.
    """
    session: dict[str, Any] = {
        "session_id": "SESS_" + uuid4().hex[:8],
        "start_time": datetime.now().isoformat(),
        "conversation_history": [],
        "current_order": [],
        "upsell_fired": False,
        "upsell_accepted": False,
        "state": "greeting",
        "language": "english",
    }

    turns = audio_source if isinstance(audio_source, list) else [audio_source]
    start_ts = time.time()

    # Greeting
    greeting = (
        "Namaste! Welcome to Spice Route Kitchen. How can I help you today? "
        "Aap kya order karna chahenge?"
    )
    session["conversation_history"].append({
        "role": "assistant",
        "text": greeting,
        "timestamp": datetime.now().isoformat(),
    })
    session["state"] = "taking_order"

    # Build category lookup
    cat_map = dict(zip(menu_df["item_name"], menu_df["category"]))

    for turn in turns:
        if session["state"] == "complete":
            break

        stt = transcribe_audio(turn, mock=mock)
        transcript = stt["transcript"]
        language = stt.get("detected_language", session["language"])
        session["language"] = language

        session["conversation_history"].append({
            "role": "user",
            "text": transcript,
            "timestamp": datetime.now().isoformat(),
        })

        parsed = parse_order_intent(
            transcript, menu_df, language, session["conversation_history"]
        )
        intent = parsed.get("intent", "unclear")

        if intent == "place_order":
            for item in parsed.get("items", []):
                item_name = item.get("name", "")
                item["category"] = cat_map.get(item_name, "")
                # Look up price from menu
                price_row = menu_df[menu_df["item_name"] == item_name]
                if not price_row.empty:
                    item["unit_price"] = float(price_row.iloc[0]["price"])
                else:
                    item["unit_price"] = 0.0
                # Avoid duplicates
                existing = next(
                    (o for o in session["current_order"] if o.get("name") == item_name),
                    None,
                )
                if existing:
                    existing["quantity"] += item.get("quantity", 1)
                else:
                    session["current_order"].append(item)

            # Check for upsell
            if not session["upsell_fired"]:
                upsell = should_fire_upsell(
                    session["current_order"], upsell_queue, session
                )
                if upsell:
                    session["upsell_fired"] = True
                    session["pending_upsell"] = upsell
                    session["state"] = "upsell"
                    prompt_key = f"upsell_prompt_{language}"
                    upsell_text = upsell.get(
                        prompt_key, upsell.get("upsell_prompt_english", "")
                    )
                    session["conversation_history"].append({
                        "role": "assistant",
                        "text": upsell_text + " Also, shall I confirm your current order?",
                        "timestamp": datetime.now().isoformat(),
                    })
                    continue

        elif intent == "accept_upsell" and session.get("pending_upsell"):
            upsell_item = session["pending_upsell"]
            price_row = menu_df[menu_df["item_name"] == upsell_item["item_name"]]
            price = float(price_row.iloc[0]["price"]) if not price_row.empty else float(upsell_item.get("price", 0))
            session["current_order"].append({
                "sku_id": upsell_item["sku_id"],
                "name": upsell_item["item_name"],
                "quantity": 1,
                "size": "regular",
                "spice_level": None,
                "category": cat_map.get(upsell_item["item_name"], ""),
                "unit_price": price,
            })
            session["upsell_accepted"] = True
            session["state"] = "confirmation"

        elif intent == "reject_upsell":
            session["state"] = "confirmation"

        elif intent == "confirm_order":
            session["state"] = "complete"

        elif intent == "cancel_order":
            session["current_order"] = []
            session["state"] = "complete"

        response_text = parsed.get(
            "response_text",
            "Thank you! Is there anything else you'd like to add?",
        )
        session["conversation_history"].append({
            "role": "assistant",
            "text": response_text,
            "timestamp": datetime.now().isoformat(),
        })

    duration = round(time.time() - start_ts, 2)
    session["call_duration_seconds"] = duration
    session["conversation_turns"] = len(
        [t for t in session["conversation_history"] if t["role"] == "user"]
    )

    return _finalize_session(session, menu_df)


def _finalize_session(session: dict, menu_df: pd.DataFrame) -> dict[str, Any]:
    """Generate the D11 Structured Order JSON from a session."""
    order_items = []
    subtotal = 0.0

    for item in session["current_order"]:
        name = item.get("name", "")
        sku = item.get("sku_id", "")
        qty = item.get("quantity", 1)
        unit_price = item.get("unit_price", 0.0)
        line_total = unit_price * qty
        subtotal += line_total

        order_items.append({
            "sku_id": sku,
            "item_name": name,
            "quantity": qty,
            "size": item.get("size", "regular"),
            "spice_level": item.get("spice_level"),
            "unit_price": unit_price,
            "line_total": line_total,
            "modifiers": [],
        })

    upsell_info: dict[str, Any] = {"was_offered": False}
    if session.get("upsell_fired") and session.get("pending_upsell"):
        u = session["pending_upsell"]
        upsell_info = {
            "was_offered": True,
            "item_sku": u.get("sku_id", ""),
            "item_name": u.get("item_name", ""),
            "item_price": float(u.get("price", 0)),
            "was_accepted": session.get("upsell_accepted", False),
        }
        if session.get("upsell_accepted"):
            subtotal += float(u.get("price", 0))

    now = datetime.now()
    structured_order: dict[str, Any] = {
        "order_id": f"ORD_VOICE_{now.strftime('%Y%m%d')}_{session['session_id'][-4:].upper()}",
        "session_id": session["session_id"],
        "source": "voice_copilot",
        "customer_phone": "+91-98XXXXXX00",
        "order_timestamp": now.isoformat(),
        "language_detected": session.get("language", "english"),
        "items": order_items,
        "subtotal": round(subtotal, 2),
        "upsell": upsell_info,
        "total_value": round(subtotal, 2),
        "call_duration_seconds": session.get("call_duration_seconds", 0),
        "conversation_turns": session.get("conversation_turns", 0),
        "confidence_score": 0.95,
        "conversation_history": session.get("conversation_history", []),
    }

    return structured_order
