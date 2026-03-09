/**
 * GeminiApp: The main entry point for the Gemini 3 Google Apps Script Library.
 * 
 * Usage:
 *   const gemini = GeminiApp.init("API_KEY");
 *   const response = gemini.newRequest().addText("Hello").send();
 */
var GeminiApp = (function() {
  
  var _apiKey = null;
  var _defaultModel = "gemini-3.1-pro-preview"; // Updated default to Gemini 3.1 Pro

  /**
   * Initializes the Gemini library.
   * 
   * @param {string} [apiKey] - The API key to use. If not provided, it tries to read from Script Properties 'GEMINI_API_KEY'.
   * @returns {Object} The GeminiApp instance.
   */
  function init(apiKey) {
    if (apiKey) {
      _apiKey = apiKey;
    } else {
      try {
        _apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
      } catch (e) {
        console.warn("Could not access ScriptProperties. Please provide an API key explicitly.");
      }
    }
    
    if (!_apiKey) {
      console.warn("GeminiApp initialized without an API key. Requests may fail if not set later.");
    }
    
    return this;
  }

  /**
   * Returns the current API key.
   * @returns {string}
   */
  function getApiKey() {
    return _apiKey;
  }

  /**
   * Creates a new request builder.
   * @returns {GeminiRequest}
   */
  function newRequest() {
    return new GeminiRequest(_apiKey, _defaultModel);
  }

  /**
   * Creates a new persistent chat session.
   * @param {string} sessionId - A unique ID for the session.
   * @param {string} [storageType='CACHE'] - 'CACHE' (short-term) or 'PROPERTIES' (long-term).
   * @returns {GeminiChat}
   */
  function newPersistentChat(sessionId, storageType) {
    return new GeminiChat(_apiKey, _defaultModel, sessionId, storageType);
  }

  return {
    init: init,
    getApiKey: getApiKey,
    newRequest: newRequest,
    newPersistentChat: newPersistentChat
  };

})();
