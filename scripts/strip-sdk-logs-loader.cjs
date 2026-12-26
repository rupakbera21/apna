/**
 * Narrow webpack loader applied strictly to
 * `@sarvam/voice-agents-sdk/dist/modules/socket-manager.js`.
 * Removes sensitive signed URL, WebSocket URL, request URL, and raw server
 * message console logs without modifying node_modules or overriding global console.
 */
module.exports = function stripSarvamSdkLogsLoader(source) {
  return source
    .replace(/console\.log\(\s*"\[SDK\] Got signed URL:",\s*signedUrl\s*\);?/g, "/* stripped signedUrl log */")
    .replace(/console\.log\(\s*"\[SDK\] Final WebSocket URL:",\s*wsUrl\s*\);?/g, "/* stripped wsUrl log */")
    .replace(/console\.log\(\s*"\[SDK\] Fetching signed URL from:",\s*requestUrl\s*\);?/g, "/* stripped requestUrl log */")
    .replace(/console\.error\(\s*"Raw message:",\s*message\s*\);?/g, "/* stripped raw message log */")
    .replace(/console\.error\(\s*"WebSocket error:",\s*error\s*\);?/g, "/* stripped raw ws error log */")
    .replace(/console\.error\(\s*"Error processing WebSocket message:",\s*error\s*\);?/g, "/* stripped raw message error log */");
};
