from flask import Flask, render_template, request, jsonify
from groq import Groq
from dotenv import load_dotenv
import os

# Load environment variables from .env
load_dotenv()

# Get Groq API key
api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("Groq API key not found. Check your .env file.")

# Initialize Flask
app = Flask(__name__)

# Connect to Groq
client = Groq(
    api_key=api_key,
    timeout=45.0,
    max_retries=1
)

# Fast model for Nova AI
MODEL = "openai/gpt-oss-20b"


# Home page
@app.route("/")
def home():
    return render_template("index.html")


# Chat endpoint
@app.route("/chat", methods=["POST"])
def chat():
    try:
        print("1. Chat request received", flush=True)

        data = request.get_json(silent=True) or {}
        user_message = data.get("message", "").strip()

        if not user_message:
            return jsonify({"error": "Please enter a message."}), 400

        print("2. Sending request to Groq...", flush=True)

        response = client.chat.completions.create(
            model=MODEL,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are Nova AI, a helpful, friendly and intelligent "
                        "AI assistant. Give clear, accurate and easy-to-understand "
                        "answers. Use simple language and organize longer answers "
                        "with headings or bullet points when useful."
                    )
                },
                {
                    "role": "user",
                    "content": user_message
                }
            ],
            max_completion_tokens=700
        )

        reply = response.choices[0].message.content

        if not reply:
            return jsonify({
                "error": "Nova couldn't generate a response. Please try again."
            }), 502

        print("3. Groq response received successfully!", flush=True)

        return jsonify({"reply": reply})

    except Exception as e:
        print("Groq API Error:", repr(e), flush=True)

        status_code = getattr(e, "status_code", None)

        if status_code == 401:
            message = "Groq authentication failed. Check your API key in .env."
        elif status_code == 429:
            message = "Nova is receiving too many requests. Please wait and try again."
        elif status_code in (500, 502, 503, 504):
            message = "Groq is temporarily unavailable. Please try again shortly."
        else:
            message = "Nova couldn't process your request. Check the terminal for details."

        return jsonify({"error": message}), 500


if __name__ == "__main__":
    app.run(debug=True)