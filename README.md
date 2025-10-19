# Grounded Knowledge Synthesizer 🧠

A sophisticated client-side web application designed to ingest disparate data sources (URLs, raw text, and documents) and generate a **coherent, grounded, and fully traceable knowledge synthesis** report using large language models (LLMs).

---

## ✨ Features

* **Source Input:** Accept multiple source types (URLs, Raw Text, PDF/DOCX files).
* **Synthesis Parameter Control:** Adjust output format, focus keywords, verbosity, and LLM configuration (Model, Temperature, Max Tokens).
* **Grounded Traceability:** Every statement in the synthesis is linked back to its originating source via an interactive panel.
* **Knowledge Interrogation:** A built-in chat interface allows users to ask follow-up questions, which are guaranteed to be answered based only on the provided and synthesized knowledge (RAG-like functionality).
* **Local History & Settings:** User settings and synthesis history are persisted securely in the browser's local storage.
* **Client-Side Privacy:** API keys and source data are handled exclusively on the client side and sent directly to the LLM provider, ensuring maximum privacy.
* **Theme Support:** Automatic dark/light mode switching.

---

## 🛠️ Project Structure

This project follows a strict separation of concerns for maintainability: