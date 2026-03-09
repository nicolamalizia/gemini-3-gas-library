# Gemini 3 Google Apps Script Library

A lightweight, powerful Google Apps Script library for interacting with Google's Gemini API, featuring support for multimodal inputs, persistent chat sessions, and advanced configuration like Thinking Mode and Media Resolution.

## Features

- **Simple Initialization**: Quick setup with API keys or Script Properties.
- **Multimodal Support**: Easily attach Google Drive files or GAS Blobs to requests.
- **Persistent Chat**: Built-in state management for multi-turn conversations using CacheService or PropertiesService.
- **Advanced Controls**:
  - **Thinking Mode**: Control the model's reasoning depth.
  - **Media Resolution**: Adjust resolution for image/video processing.
  - **JSON Mode**: Request structured output with JSON Schema support.
- **Tool Integration**: One-click enablement for Code Execution and Google Search grounding.
- **Smart File Handling**: Automatically decides between inline data (small files) and the Gemini File API (large files).
- **Resilience**: Automatic retries with exponential backoff for API errors.

## Installation

1. Open your Google Apps Script project.
2. Go to **Project Settings** > **Script ID**.
3. (Alternatively) If using this as a library, add the Script ID: `1Afd9nLsjiIC_B-OKXdmYM9fFzBUM2YqkLuISVE7z7ABuHh2GxpBFIvdw` and select version **1**.

## Quick Start

### Basic Text Request
```javascript
const gemini = GeminiApp.init("YOUR_API_KEY");
const response = gemini.newRequest()
  .addText("What is the capital of France?")
  .send();

console.log(response.text);
```

### Multimodal Request (Drive File)
```javascript
const gemini = GeminiApp.init(); // Reads from Script Properties 'GEMINI_API_KEY'
const file = DriveApp.getFileById("FILE_ID");

const response = gemini.newRequest()
  .addText("Describe this image.")
  .addDriveFile(file)
  .send();

console.log(response.text);
```

### Persistent Chat Session
```javascript
const chat = GeminiApp.newPersistentChat("session-123");
const response = chat.sendMessage("Hi, I'm Nick.");
console.log(response.text);

// Later in another execution...
const chat = GeminiApp.newPersistentChat("session-123");
const response = chat.sendMessage("What is my name?");
console.log(response.text); // "Your name is Nick."
```

## Advanced Usage

### Thinking Mode
```javascript
const response = gemini.newRequest()
  .setThinking("high") // "minimal", "low", "medium", "high"
  .addText("Solve this complex math problem: ...")
  .send();

console.log(response.thoughtLog); // Access the model's reasoning
console.log(response.text);
```

### Structured JSON Output
```javascript
const schema = {
  type: "object",
  properties: {
    answer: { type: "string" },
    confidence: { type: "number" }
  },
  required: ["answer"]
};

const response = gemini.newRequest()
  .setResponseJson(schema)
  .addText("Is it raining in London?")
  .send();

const data = JSON.parse(response.text);
```

## API Reference

### `GeminiApp`
- `init(apiKey)`: Initializes the library.
- `newRequest()`: Returns a new `GeminiRequest` builder.
- `newPersistentChat(sessionId, storageType)`: Returns a new `GeminiChat` instance.

### `GeminiRequest`
- `setModel(name)`: Set model (default: `gemini-3.1-pro-preview`).
- `setThinking(level)`: Set thinking level.
- `setMediaResolution(level)`: Set media resolution (e.g., `high`).
- `addText(text)`: Add text part.
- `addDriveFile(idOrFile)`: Add file from Drive.
- `addBlob(blob)`: Add a GAS Blob.
- `setResponseJson(schema)`: Enable JSON mode.
- `enableCodeExecution()`: Enable code execution tool.
- `enableGoogleSearch()`: Enable Google Search tool.
- `send()`: Executes the request.

## License
MIT
