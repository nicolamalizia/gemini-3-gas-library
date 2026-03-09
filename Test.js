/**
 * GEMINI LIBRARY TEST SUITE
 * 
 * Run 'runAllTests' to execute the full suite.
 * Note: Integration tests require a valid GEMINI_API_KEY in Script Properties.
 */

function runAllTests() {
  const tests = [
    testInitialization,
    testRequestBuilderConfig,
    testChatStateManagement,
    testLiveIntegration // CAUTION: Consumes API Quota
  ];

  let passed = 0;
  let failed = 0;

  Logger.log("=== STARTING TEST SUITE ===");

  tests.forEach(testFn => {
    try {
      Logger.log(`Running: ${testFn.name}...`);
      testFn();
      Logger.log(`✅ ${testFn.name} Passed`);
      passed++;
    } catch (e) {
      Logger.log(`❌ ${testFn.name} Failed: ${e.message}`);
      failed++;
    }
  });

  Logger.log(`=== SUMMARY: ${passed} Passed, ${failed} Failed ===`);
}

/**
 * Helper: Simple Assertion
 */
function assert(desc, condition) {
  if (!condition) {
    throw new Error(`Assertion Failed: ${desc}`);
  }
}

/**
 * Helper: Assert Equality
 */
function assertEqual(desc, actual, expected) {
  // strict equality for primitives, naive JSON stringify for objects
  if (typeof actual === 'object' && actual !== null) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
       throw new Error(`Assertion Failed: ${desc}. Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  } else if (actual !== expected) {
    throw new Error(`Assertion Failed: ${desc}. Expected '${expected}', got '${actual}'`);
  }
}

// --- UNIT TESTS (No API Calls) ---

function testInitialization() {
  const gemini = GeminiApp.init("test-key");
  assertEqual("API Key should be set manually", gemini.getApiKey(), "test-key");
}

function testRequestBuilderConfig() {
  const gemini = GeminiApp.init("mock-key");
  const req = gemini.newRequest();

  // 1. Default Model
  assertEqual("Default model should be set", req.model, "gemini-3.1-pro-preview");

  // 2. Set Model
  req.setModel("gemini-1.5-flash");
  assertEqual("Model update", req.model, "gemini-1.5-flash");

  // 3. Thinking Level (Configuration Object)
  req.setThinking("high");
  assertEqual("Thinking Level", req.generationConfig.thinkingConfig.thinkingLevel, "high");

  // 4. Media Resolution & API Version Switch
  assertEqual("Default API Version", req.apiVersion, "v1beta");
  req.setMediaResolution("high");
  assertEqual("Media Resolution Key", req.generationConfig.mediaResolution, "media_resolution_high");
  assertEqual("API Version Switch", req.apiVersion, "v1alpha");

  // 5. System Instruction
  req.addSystemInstruction("Be a pirate.");
  assertEqual("System Instruction", req.systemInstruction.parts[0].text, "Be a pirate.");

  // 6. JSON Schema
  const schema = { type: "object" };
  req.setResponseJson(schema);
  assertEqual("Response MimeType", req.generationConfig.responseMimeType, "application/json");
  assertEqual("Response Schema", req.generationConfig.responseJsonSchema, schema);
}

function testChatStateManagement() {
  // Mock Cache/Properties to avoid polluting real storage? 
  // For simplicity, we test the in-memory 'history' array behavior before saving.
  
  const chat = GeminiApp.newPersistentChat("test-session-" + Date.now(), "CACHE");
  
  // Verify initial state
  assertEqual("Initial history empty", chat.history.length, 0);

  // Simulate a user message (without sending to API, we cheat by pushing manually to test structure if exposed, 
  // but `history` is public property of class)
  chat.history.push({ role: "user", parts: [{ text: "Hello" }] });
  
  assertEqual("History added", chat.history.length, 1);
  assertEqual("History content", chat.history[0].role, "user");
}

// --- INTEGRATION TESTS (Real API Calls) ---

function testLiveIntegration() {
  const gemini = GeminiApp.init(); // Uses Script Property
  if (!gemini.getApiKey() || gemini.getApiKey() === "test-key" || gemini.getApiKey() === "mock-key") {
    Logger.log("⚠️ Skipping Live Integration: No valid GEMINI_API_KEY found in Script Properties.");
    return;
  }

  // 1. Basic Text
  const response = gemini.newRequest()
    .addText("Return the word 'Pong'.")
    .send();
  
  if (!response.text.includes("Pong")) {
    throw new Error(`Live API response did not contain expected text. Got: ${response.text}`);
  }

  // 2. Chat (Short)
  const chat = GeminiApp.newPersistentChat("test-live-" + Date.now());
  const reply = chat.sendMessage("Hi");
  if (!reply.text) {
     throw new Error("Live Chat failed to return text.");
  }
}
