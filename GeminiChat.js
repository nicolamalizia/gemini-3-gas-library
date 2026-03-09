/**
 * Manages a persistent chat session with Gemini, handling history and state storage.
 */
class GeminiChat {

  /**
   * @param {string} apiKey 
   * @param {string} model 
   * @param {string} sessionId 
   * @param {string} [storageType='CACHE'] 
   */
  constructor(apiKey, model, sessionId, storageType) {
    this.apiKey = apiKey;
    this.model = model;
    this.sessionId = sessionId;
    this.storageType = storageType || 'CACHE';
    this.history = this.loadHistory_();
    this.generationConfig = {};
    this.apiVersion = "v1beta";
  }

  /**
   * Sets the thinking level or budget.
   * @param {string|number} levelOrBudget
   * @returns {GeminiChat}
   */
  setThinking(levelOrBudget) {
    if (typeof levelOrBudget === "string") {
      this.generationConfig.thinkingConfig = { thinkingLevel: levelOrBudget };
    } else if (typeof levelOrBudget === "number") {
      this.generationConfig.thinkingConfig = { thinkingBudget: levelOrBudget };
    }
    return this;
  }

  /**
   * Sets the media resolution.
   * @param {string} level
   * @returns {GeminiChat}
   */
  setMediaResolution(level) {
    if (!level.startsWith("media_resolution_")) {
       level = "media_resolution_" + level;
    }
    this.generationConfig.mediaResolution = level;
    this.apiVersion = "v1alpha";
    return this;
  }

  /**
   * Sends a message to the chat session.
   * @param {string} text 
   * @param {Array<Object>} [files] - Optional files.
   * @returns {Object} The API response object.
   */
  sendMessage(text, files) {
    // 1. Construct User Message
    const userParts = [{ text: text }];
    if (files && files.length > 0) {
      const processedFiles = GeminiFiles_.process(files, this.apiKey);
      userParts.push(...processedFiles);
    }

    const userMessage = { role: "user", parts: userParts };
    this.history.push(userMessage);

    // 2. Prepare Request
    const request = new GeminiRequest(this.apiKey, this.model);
    request.contents = this.history; // Inject history
    request.generationConfig = { ...request.generationConfig, ...this.generationConfig }; // Apply config
    request.apiVersion = this.apiVersion; // Apply API version
    
    // 3. Send
    const response = request.send();

    // 4. Handle Response
    if (response.candidates && response.candidates.length > 0) {
      const candidate = response.candidates[0];
      const modelContent = candidate.content;
      
      this.history.push(modelContent);
      this.saveHistory_();

      return response;
    } else {
      throw new Error("No candidates returned from Gemini API.");
    }
  }

  /**
   * Loads history from storage.
   * @returns {Array<Object>}
   */
  loadHistory_() {
    let json = null;
    if (this.storageType === 'PROPERTIES') {
      json = PropertiesService.getUserProperties().getProperty('GEMINI_CHAT_' + this.sessionId);
    } else {
      json = CacheService.getUserCache().get('GEMINI_CHAT_' + this.sessionId);
    }
    
    if (json) {
      return JSON.parse(json);
    }
    return [];
  }

  /**
   * Saves history to storage.
   */
  saveHistory_() {
    const json = JSON.stringify(this.history);
    if (this.storageType === 'PROPERTIES') {
      PropertiesService.getUserProperties().setProperty('GEMINI_CHAT_' + this.sessionId, json);
    } else {
      try {
        CacheService.getUserCache().put('GEMINI_CHAT_' + this.sessionId, json, 21600); // 6 hours
      } catch (e) {
        console.warn("Chat history too large for cache.");
      }
    }
  }

}
