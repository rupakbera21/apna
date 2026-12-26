/**
 * Narrow webpack loader applied strictly to `@sarvam/voice-agents-sdk` browser
 * runtime modules (`socket-manager.js`, `message.js`, `voice-agent.js`,
 * `audio-queue.js`).
 *
 * 1. Removes sensitive signed URL, WebSocket URL, request URL, full JSON
 *    transcript/message warnings, and raw error console logs.
 * 2. Replaces the bare `setInterval(() => this.flushSendQueue(), 100)` with a
 *    self-clearing interval stored on `this._apnaFlushInterval` so stopped or
 *    dropped sessions never leak 100 ms timers.
 */
module.exports = function stripSarvamSdkLogsLoader(source) {
  return source
    .replace(/console\.log\(\s*"\[SDK\] Got signed URL:",\s*signedUrl\s*\);?/g, "/* stripped signedUrl log */")
    .replace(/console\.log\(\s*"\[SDK\] Final WebSocket URL:",\s*wsUrl\s*\);?/g, "/* stripped wsUrl log */")
    .replace(/console\.log\(\s*"\[SDK\] Fetching signed URL from:",\s*requestUrl\s*\);?/g, "/* stripped requestUrl log */")
    .replace(/console\.error\(\s*"Raw message:",\s*message\s*\);?/g, "/* stripped raw message log */")
    .replace(/console\.error\(\s*"WebSocket error:",\s*error\s*\);?/g, "/* stripped raw ws error log */")
    .replace(/console\.error\(\s*"Error processing WebSocket message:",\s*error\s*\);?/g, "/* stripped raw message error log */")
    .replace(/console\.warn\(\s*"\[SDK\] Full message:",\s*JSON\.stringify\(data,\s*null,\s*2\)\s*\);?/g, "/* stripped full message transcript log */")
    .replace(/console\.warn\(\s*`\[SDK\] Unknown server message type: \$\{data\.type\}`\s*\);?/g, "/* stripped unknown type log */")
    .replace(/console\.error\(\s*"Failed to parse server message:",\s*error\s*\);?/g, "/* stripped parse error log */")
    .replace(/console\.error\(\s*"Error handling text message:",\s*error\s*\);?/g, "/* stripped text handler error log */")
    .replace(/console\.error\(\s*"Error handling transcript message:",\s*error\s*\);?/g, "/* stripped transcript handler error log */")
    .replace(/console\.error\(\s*"Error handling audio message:",\s*error\s*\);?/g, "/* stripped audio handler error log */")
    .replace(/console\.error\(\s*"Error processing audio message:",\s*error\s*\);?/g, "/* stripped audio queue error log */")
    .replace(
      /setInterval\(\(\) => this\.flushSendQueue\(\), 100\);/g,
      `if (this._apnaFlushInterval) clearInterval(this._apnaFlushInterval);
this._apnaFlushInterval = setInterval(() => {
  if (this.shouldStop || this.isWsClosed()) {
    clearInterval(this._apnaFlushInterval);
    this._apnaFlushInterval = null;
    return;
  }
  this.flushSendQueue();
}, 100);`
    );
};
