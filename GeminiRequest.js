/**
 * Represents a builder for constructing and sending requests to the Gemini API.
 */
class GeminiRequest {

  /**
   * @param {string} apiKey 
   * @param {string} defaultModel 
   */
  constructor(apiKey, defaultModel) {
    this.apiKey = apiKey;
    this.model = defaultModel;
    this.systemInstruction = null;
    this.contents = []; // Array of content parts
    this.tools = [];
    this.safetySettings = [];
    this.generationConfig = {
      thinkingConfig: undefined,
      mediaResolution: undefined,
      responseMimeType: undefined,
      responseJsonSchema: undefined
    };
    this.apiVersion = "v1beta"; // Default to v1beta
    this.files = []; // Internal array of file objects to process
  }

  /**
   * Sets the model to use.
   * @param {string} modelName 
   * @returns {GeminiRequest}
   */
  setModel(modelName) {
    this.model = modelName;
    return this;
  }

  /**
   * Sets the thinking level or budget.
   * @param {string|number} levelOrBudget - "minimal", "low", "medium", "high" or an integer budget.
   * @returns {GeminiRequest}
   */
  setThinking(levelOrBudget) {
    if (typeof levelOrBudget === "string") {
      this.generationConfig.thinkingConfig = { thinkingLevel: levelOrBudget };
    } else if (typeof levelOrBudget === "number") {
      // Legacy budget
      this.generationConfig.thinkingConfig = { thinkingBudget: levelOrBudget };
    }
    return this;
  }

  /**
   * Sets the media resolution. Automatically switches to v1alpha API.
   * @param {string} level - "media_resolution_low", "media_resolution_medium", "media_resolution_high", "media_resolution_ultra_high"
   * @returns {GeminiRequest}
   */
  setMediaResolution(level) {
    // Validate level format
    if (!level.startsWith("media_resolution_")) {
       // Allow user to pass "high" and auto-prefix it
       level = "media_resolution_" + level;
    }
    
    this.generationConfig.mediaResolution = level; // This is per-part, wait.
    // The PRD says "You can now set the resolution... globally (via generation_config)".
    // So I will set it in generationConfig.
    
    // Switch to v1alpha as required by new feature
    this.apiVersion = "v1alpha";
    return this;
  }

  /**
   * Adds a text part to the user message.
   * @param {string} text 
   * @returns {GeminiRequest}
   */
  addText(text) {
    this.contents.push({
      role: "user",
      parts: [{ text: text }]
    });
    return this;
  }

  /**
   * Adds a system instruction.
   * @param {string} text 
   * @returns {GeminiRequest}
   */
  addSystemInstruction(text) {
    this.systemInstruction = {
      parts: [{ text: text }]
    };
    return this;
  }

  /**
   * Adds a file from Google Drive.
   * @param {string|Object} fileOrId - Drive File ID or DriveApp.File object.
   * @returns {GeminiRequest}
   */
  addDriveFile(fileOrId) {
    let file;
    if (typeof fileOrId === "string") {
      file = DriveApp.getFileById(fileOrId);
    } else {
      file = fileOrId;
    }
    this.files.push({ source: "drive", file: file });
    return this;
  }

  /**
   * Adds a standard GAS Blob.
   * @param {Object} blob 
   * @returns {GeminiRequest}
   */
  addBlob(blob) {
    this.files.push({ source: "blob", blob: blob });
    return this;
  }
  
  /**
   * Sets the response format to JSON with an optional schema.
   * @param {Object} [schema] - JSON Schema object.
   * @returns {GeminiRequest}
   */
  setResponseJson(schema) {
      this.generationConfig.responseMimeType = "application/json";
      if (schema) {
          this.generationConfig.responseJsonSchema = schema;
      }
      return this;
  }

  /**
   * Helper to enable code execution tool.
   * @returns {GeminiRequest}
   */
  enableCodeExecution() {
    this.tools.push({ codeExecution: {} });
    return this;
  }

  /**
   * Helper to enable Google Search grounding.
   * @returns {GeminiRequest}
   */
  enableGoogleSearch() {
    this.tools.push({ googleSearch: {} });
    return this;
  }

  /**
   * Sends the request to Gemini.
   * @returns {Object} The API response.
   */
  send() {
    // Process files (Heavy Magic)
    const processedParts = this.processFiles_();
    
    // Merge processed file parts into the last user message or create a new one
    if (processedParts.length > 0) {
      // Find the last user message or create one
      let lastUserMsg = this.contents[this.contents.length - 1];
      if (!lastUserMsg || lastUserMsg.role !== "user") {
        lastUserMsg = { role: "user", parts: [] };
        this.contents.push(lastUserMsg);
      }
      // Prepend file parts (usually better for context) or append?
      // Generally images go before text for better association in some models, but 
      // Gemini is flexible. Let's append to the parts list.
      lastUserMsg.parts = processedParts.concat(lastUserMsg.parts);
    }

    // Construct payload
    const payload = {
      contents: this.contents,
      generationConfig: this.cleanGenerationConfig_(),
      safetySettings: this.safetySettings,
    };

    if (this.systemInstruction) {
      payload.systemInstruction = this.systemInstruction;
    }

    if (this.tools.length > 0) {
      payload.tools = this.tools;
    }

    // Call Client
    const rawResponse = GeminiClient_.fetch(this.apiKey, this.model, this.apiVersion, payload);
    
    return this.parseResponse_(rawResponse);
  }

  /**
   * Internal: Parses the raw API response into a developer-friendly format.
   * @param {Object} rawResponse 
   * @returns {Object}
   */
  parseResponse_(rawResponse) {
    const result = {
      raw: rawResponse,
      text: "",
      thoughtLog: "", // If includeThoughts is true
      thoughtSignature: null,
      isFunctionCall: false,
      functionCalls: [],
      candidates: rawResponse.candidates || []
    };

    if (result.candidates.length > 0) {
      const content = result.candidates[0].content;
      if (content && content.parts) {
        content.parts.forEach(part => {
          if (part.text) {
            result.text += part.text;
          }
          if (part.functionCall) {
            result.isFunctionCall = true;
            result.functionCalls.push(part.functionCall);
          }
          // Check for thought signature in any part
          if (part.thoughtSignature) {
             result.thoughtSignature = part.thoughtSignature;
          }
          // Check for thought text (if exposed via specific part type or text)
          // Gemini 3 might return thoughts in a specific way if includeThoughts is set.
          // For now, assume it's part of text or separate.
          // If the part has 'thought' property (hypothetically)
          if (part.thought) {
            result.thoughtLog += part.thought;
          }
        });
      }
    }
    
    return result;
  }

  /**
   * Internal: Cleans up undefined config values.
   */
  cleanGenerationConfig_() {
    const cleanConfig = {};
    for (const key in this.generationConfig) {
      if (this.generationConfig[key] !== undefined) {
        cleanConfig[key] = this.generationConfig[key];
      }
    }
    return cleanConfig;
  }

  /**
   * Internal: Processes files and returns API-ready parts (inline_data or file_data).
   */
  processFiles_() {
    if (this.files.length === 0) return [];
    
    // Delegate to FileStrategy (Heavy Magic)
    // We need to return an array of parts: [{ inlineData: ... }, { fileData: ... }]
    return GeminiFiles_.process(this.files, this.apiKey);
  }

}
