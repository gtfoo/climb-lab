// Which phone and browser this is, and how to put the page on its home screen. Null when there is nothing to offer: a computer, or already opened as an app.
export function phone({ ua, touch = 0, app = false }) {
  const ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && touch > 1 /* an iPad says it is a Mac */, android = /Android/.test(ua); if (app || !ios && !android) return null;
  const inside = /FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|\bLine\/|TikTok|musical_ly|Snapchat|LinkedInApp|; wv\)/.test(ua); // opened inside another app, which can't add to the home screen
  if (ios) return { os: 'ios', browser: inside ? 'inside' : /CriOS/.test(ua) ? 'chrome' : /EdgiOS/.test(ua) ? 'edge' : /FxiOS/.test(ua) ? 'firefox' : /Version\/[\d.]+.*Safari/.test(ua) ? 'safari' : 'inside' };
  return { os: 'android', browser: inside ? 'inside' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : /EdgA/.test(ua) ? 'edge' : /OPR|Opera/.test(ua) ? 'other' : /Chrome/.test(ua) ? 'chrome' : 'other' };
}
const ADD = 'Scroll down and tap Add to Home Screen.', LAST = 'Tap Add.';
export function steps({ os, browser }) {
  if (browser === 'inside') return [`This page is open inside another app. Open its menu and choose Open in ${os === 'ios' ? 'Safari' : 'Chrome'}, or type climb-lab.gtfoo.com there.`, 'Then look for Add to Home Screen in the menu.'];
  if (os === 'ios') return { safari: ['Tap the Share button, a square with an arrow pointing up. If you can\'t see it, tap the three dots first.', ADD, LAST], chrome: ['Tap the Share button next to the address, a square with an arrow pointing up.', ADD, LAST] }[browser] ?? ['Open the browser menu and tap Share.', ADD, LAST];
  return { chrome: ['Tap the three dots at the top right.', 'Tap Add to Home screen.', 'Tap Install.'], samsung: ['Tap the menu button at the bottom right.', 'Tap Add page to, then Home screen.', LAST], firefox: ['Tap the three dots.', 'Tap Add app to Home screen or Install. It may be under More.', LAST] }[browser] ?? ['Open the browser menu.', 'Tap Add to Home screen or Add to phone.', 'Tap Install or Add.'];
}
