import os
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv(override=True)

api_key = os.environ.get("GOOGLE_API_KEY")
print(f"Testing API Key: '{api_key}'")

genai.configure(api_key=api_key)

try:
    model = genai.GenerativeModel('gemini-1.5-flash')
    response = model.generate_content("Hello, are you working?")
    print("Success! Response:", response.text)
except Exception as e:
    print("Error:", e)
