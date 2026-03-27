/**
 * Polyfills for React Native environment
 * Ensures base64 encoding/decoding works correctly for audio processing
 */

// Base64 character set
const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// Polyfill atob if not available or broken
if (typeof global.atob !== "function") {
  global.atob = (input: string): string => {
    const str = input.replace(/=+$/, "");
    let output = "";

    for (let i = 0; i < str.length; i += 4) {
      const a = BASE64_CHARS.indexOf(str.charAt(i));
      const b = BASE64_CHARS.indexOf(str.charAt(i + 1));
      const c = BASE64_CHARS.indexOf(str.charAt(i + 2));
      const d = BASE64_CHARS.indexOf(str.charAt(i + 3));

      const chunk = (a << 18) | (b << 12) | (c << 6) | d;

      output += String.fromCharCode((chunk >> 16) & 0xff);
      if (c !== -1) output += String.fromCharCode((chunk >> 8) & 0xff);
      if (d !== -1) output += String.fromCharCode(chunk & 0xff);
    }

    return output;
  };
}

// Polyfill btoa if not available or broken
if (typeof global.btoa !== "function") {
  global.btoa = (input: string): string => {
    let output = "";

    for (let i = 0; i < input.length; i += 3) {
      const a = input.charCodeAt(i);
      const b = input.charCodeAt(i + 1);
      const c = input.charCodeAt(i + 2);

      const chunk = (a << 16) | ((b || 0) << 8) | (c || 0);

      output += BASE64_CHARS[(chunk >> 18) & 0x3f];
      output += BASE64_CHARS[(chunk >> 12) & 0x3f];
      output += i + 1 < input.length ? BASE64_CHARS[(chunk >> 6) & 0x3f] : "=";
      output += i + 2 < input.length ? BASE64_CHARS[chunk & 0x3f] : "=";
    }

    return output;
  };
}

export {};
