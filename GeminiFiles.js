/**
 * Handles file processing for Gemini requests ("Heavy Magic").
 * Automatically determines whether to inline or upload files.
 */
var GeminiFiles_ = (function() {

  const MAX_INLINE_SIZE = 4 * 1024 * 1024; // 4MB

  /**
   * Processes an array of file inputs and returns Gemini API compatible parts.
   * @param {Array<Object>} files - Array of { source: 'drive'|'blob', file: DriveApp.File|Blob }
   * @param {string} apiKey 
   * @returns {Array<Object>} Array of Part objects.
   */
  function process(files, apiKey) {
    if (!files || files.length === 0) return [];
    
    return files.map(item => {
      let blob;
      if (item.source === 'drive') {
        blob = item.file.getBlob();
      } else {
        blob = item.file; // It's already a blob (from addBlob)
      }
      
      const mimeType = blob.getContentType();
      const size = blob.getSize(); // Might not be available on all blobs, but usually is.
      
      if (size < MAX_INLINE_SIZE && isInlineSupported(mimeType)) {
        // Small file: Inline
        return {
          inlineData: {
            mimeType: mimeType,
            data: Utilities.base64Encode(blob.getBytes())
          }
        };
      } else {
        // Large file or unsupported inline type: Upload
        const fileUri = uploadFile(blob, apiKey);
        return {
          fileData: {
            mimeType: mimeType,
            fileUri: fileUri
          }
        };
      }
    });
  }

  /**
   * Checks if a mime type is supported for inline data.
   * @param {string} mimeType 
   * @returns {boolean}
   */
  function isInlineSupported(mimeType) {
    // Basic check for images and text.
    // Video and Audio usually better via File API.
    return mimeType.startsWith('image/') || mimeType.startsWith('text/');
  }

  /**
   * Uploads a file to the Gemini File API and waits for it to be active.
   * @param {Blob} blob 
   * @param {string} apiKey 
   * @returns {string} The file URI.
   */
  function uploadFile(blob, apiKey) {
    // 1. Initial Resumable Upload Request
    const uploadUrl = `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`;
    const metadata = {
      file: {
        displayName: blob.getName() || 'Uploaded File'
      }
    };
    
    const initResponse = UrlFetchApp.fetch(uploadUrl, {
      method: 'post',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': blob.getSize(),
        'X-Goog-Upload-Header-Content-Type': blob.getContentType(),
        'Content-Type': 'application/json'
      },
      payload: JSON.stringify(metadata)
    });
    
    const headers = initResponse.getHeaders();
    // Handle case-insensitive header lookup
    let uploadUrlWithId = headers['x-goog-upload-url'] || headers['X-Goog-Upload-URL'] || headers['X-Goog-Upload-Url'];
    
    if (!uploadUrlWithId) {
      // Fallback: iterate keys
      for (const key in headers) {
        if (key.toLowerCase() === 'x-goog-upload-url') {
          uploadUrlWithId = headers[key];
          break;
        }
      }
    }
    
    if (!uploadUrlWithId) {
      throw new Error("Failed to get upload URL from Gemini File API.");
    }
    
    // 2. Upload Content
    const uploadResponse = UrlFetchApp.fetch(uploadUrlWithId, {
      method: 'post',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'upload, finalize',
        'X-Goog-Upload-Offset': '0',
        'Content-Type': blob.getContentType()
      },
      payload: blob.getBytes() // This loads entire file into memory. GAS limit 50MB.
    });
    
    const fileResult = JSON.parse(uploadResponse.getContentText());
    const fileUri = fileResult.file.uri;
    const name = fileResult.file.name; // 'files/...'

    // 3. Poll for state (if not ACTIVE)
    waitForFileActive(name, apiKey);

    return fileUri;
  }

  /**
   * Polls the file status until it is ACTIVE.
   * @param {string} fileName - Resource name (files/...)
   * @param {string} apiKey 
   */
  function waitForFileActive(fileName, apiKey) {
    let state = 'PROCESSING';
    let retries = 0;
    while (state === 'PROCESSING' && retries < 20) { // Max 20-30 seconds wait
      Utilities.sleep(1000 + (retries * 500)); // Backoff
      const response = UrlFetchApp.fetch(`https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${apiKey}`);
      const fileData = JSON.parse(response.getContentText());
      state = fileData.state;
      if (state === 'FAILED') {
        throw new Error(`File upload processing failed: ${fileName}`);
      }
      retries++;
    }
    if (state !== 'ACTIVE') {
       console.warn(`File ${fileName} is still in state ${state} after waiting.`);
    }
  }

  return {
    process: process
  };

})();
