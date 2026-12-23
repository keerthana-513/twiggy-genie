# CodeAlpha_LanguageTranslationTool

Task 1 of the CodeAlpha Artificial Intelligence Internship.

A web app where you type text, pick source and target languages, and get the translation instantly.

## Features
- Text input with source language (or auto-detect) and target language selection
- Translation through Google Translate (via the `deep-translator` library, no API key needed)
- Clear display of the translated text
- Copy button (built into the output box)
- Text-to-speech playback of the translation (gTTS)

## Tech Stack
Python, Streamlit, deep-translator, gTTS

## Run Locally
```bash
git clone https://github.com/<your-username>/CodeAlpha_LanguageTranslationTool.git
cd CodeAlpha_LanguageTranslationTool
pip install -r requirements.txt
streamlit run app.py
```
The app opens at http://localhost:8501. An internet connection is required.

## How It Works
1. The user enters text and chooses the languages.
2. The text is sent to the Google Translate service through `deep-translator`.
3. The translated text is shown on screen, with a copy button and an optional audio player.

## Author
<Your Name> - CodeAlpha AI Intern
