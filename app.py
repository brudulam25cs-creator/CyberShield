
from flask import Flask, request, jsonify, send_from_directory
import os
from flask_cors import CORS
import re

app = Flask(__name__)

CORS(app, origins=[
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://127.0.0.1:5501",
    "http://localhost:5501"
])

# Common scam indicators for the prototype
SCAM_INDICATORS = {
    "Urgent pressure": [
        "urgent", "immediately", "within 24 hours",
        "तुरंत", "शीघ्र", "तत्काल",
        "ತಕ್ಷಣ", "ತುರ್ತು"
    ],

    "OTP or password request": [
        "otp", "one time password", "password", "pin",
        "ओटीपी", "पासवर्ड",
        "ಒಟಿಪಿ", "ಪಾಸ್‌ವರ್ಡ್"
    ],

    "Payment demand": [
        "send money", "pay now", "transfer money",
        "processing fee", "claim fee",
        "पैसे भेजें", "राशि भेजें",
        "ಹಣ ಕಳುಹಿಸಿ", "ಹಣ ಪಾವತಿಸಿ"
    ],

    "Prize or lottery scam": [
        "won money", "you won", "claim prize", "lottery",
        "इनाम", "लॉटरी",
        "ಬಹುಮಾನ", "ಲಾಟರಿ"
    ],

    "Bank or KYC threat": [
        "account blocked", "kyc expired",
        "verify your account", "bank account",
        "खाता बंद", "केवाईसी",
        "ಖಾತೆ ನಿರ್ಬಂಧ", "ಕೆವೈಸಿ"
    ],

    "Suspicious link": [
        "click here", "open this link", "verify link",
        "लिंक पर क्लिक",
        "ಇಲ್ಲಿ ಕ್ಲಿಕ್ ಮಾಡಿ", "ಲಿಂಕ್ ತೆರೆಯಿರಿ"
    ],

    "Threat or impersonation": [
        "digital arrest", "police case", "arrest warrant",
        "pay to avoid arrest",
        "गिरफ्तार", "पुलिस",
        "ಬಂಧನ", "ಪೊಲೀಸ್"
    ]
}


def analyse_message(message):
    text = message.lower()
    detected = []

    for category, keywords in SCAM_INDICATORS.items():
        for keyword in keywords:
            if keyword.lower() in text:
                detected.append(category)
                break

    if detected:
        return {
            "status": "danger",
            "heading": "IT MAY BE A FRAUD!",
            "indicators": detected,
            "message": (
                "Possible scam warning signs were found. "
                "Do not click suspicious links, transfer money "
                "or share OTPs, PINs or passwords."
            )
        }

    return {
        "status": "safe",
        "heading": "NO OBVIOUS THREAT DETECTED",
        "indicators": [],
        "message": (
            "The system did not find any of its listed scam indicators. "
            "This does not guarantee that the message is genuine. "
            "Verify the sender and request independently."
        )
    }


@app.route("/", methods=["GET"])
def home():
    return send_from_directory(app.root_path, "index.html")


@app.route("/style.css")
def stylesheet():
    return send_from_directory(app.root_path, "style.css")


@app.route("/script.js")
def javascript():
    return send_from_directory(app.root_path, "script.js")

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "online",
        "application": "CyberShield"
    })


@app.route("/api/analyze", methods=["POST"])
def analyze():
    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "error": "Please send valid JSON data."
        }), 400

    message = data.get("message", "")
    language = data.get("language", "English")

    if not isinstance(message, str):
        return jsonify({
            "error": "Message must be text."
        }), 400

    message = message.strip()

    if not message:
        return jsonify({
            "error": "Please enter a message."
        }), 400

    if len(message) > 10000:
        return jsonify({
            "error": "Message is too long. Maximum 10000 characters."
        }), 413

    allowed_languages = ["English", "Hindi", "Kannada"]

    if language not in allowed_languages:
        return jsonify({
            "error": "Unsupported language."
        }), 400

    result = analyse_message(message)

    result["language"] = language
    result["analysis_type"] = "keyword-based prototype"

    return jsonify(result)


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 5000)),
        debug=False
    )
