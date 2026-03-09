/**
 * Handles HTTP communication with the Gemini API.
 */
var GeminiClient_ = (function() {

  const MAX_RETRIES = 5;
  const RETRY_DELAY = 1000; // 1 second base delay for exponential backoff

  /**
   * Sends a request to the Gemini API.
   * @param {string} apiKey 
   * @param {string} model 
   * @param {string} apiVersion - 'v1alpha', 'v1beta'
   * @param {Object} payload 
   * @returns {Object} The API response.
   */
  function fetch(apiKey, model, apiVersion, payload) {
    const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${model}:generateContent?key=${apiKey}`;
    
    const options = {
      'method': 'post',
      'contentType': 'application/json',
      'payload': JSON.stringify(payload),
      'muteHttpExceptions': true
    };

    let retries = 0;
    while (retries <= MAX_RETRIES) {
      try {
        const response = UrlFetchApp.fetch(url, options);
        const responseCode = response.getResponseCode();
        const contentText = response.getContentText();
        const result = JSON.parse(contentText);

        if (responseCode === 200) {
          // Success
          return result;
        } else if (responseCode === 429 || responseCode >= 500) {
          // Retryable error
          console.warn(`Gemini API Error ${responseCode}: ${contentText}. Retrying... (${retries + 1}/${MAX_RETRIES})`);
          retries++;
          Utilities.sleep(RETRY_DELAY * Math.pow(2, retries));
        } else {
          // Non-retryable error
          throw new Error(`Gemini API Error ${responseCode}: ${contentText}`);
        }
      } catch (e) {
        if (retries === MAX_RETRIES) {
          throw new Error(`Gemini API request failed after ${MAX_RETRIES} retries: ${e.message}`);
        }
        retries++;
        Utilities.sleep(RETRY_DELAY * Math.pow(2, retries));
      }
    }
    throw new Error(`Gemini API request failed after ${MAX_RETRIES} retries.`);
  }

  return {
    fetch: fetch
  };

})();
