/* The screens HUDCheck knows about, and the text-size rule for each.
 * Adding a device? Add an entry here and link the official rule in `source`.
 *
 *  name / on      short name for the button, and how it reads in a sentence
 *  width/height   screen size in pixels
 *  inches         screen diagonal
 *  distanceCm     how far away people usually sit
 *  minText        letters shorter than this many pixels are a problem
 *  goodText       letters at least this tall are fine; in between is a warning
 *  textRule       'letter': height of a capital letter.
 *                 'line': height from the top of tall letters to the bottom of g, p and y.
 */
(function (root) {
  'use strict';
  const HC = (root.HUDCheck = root.HUDCheck || {});
  HC.devices = [
    {
      id: 'steam-deck', name: 'Steam Deck', on: 'a Steam Deck', width: 1280, height: 800, inches: 7, distanceCm: 30,
      minText: 9, goodText: 12, textRule: 'letter',
      rule: 'Valve asks for text at least 9 pixels tall at 1280x800 and recommends 12.',
      source: 'https://partner.steamgames.com/doc/steamdeck/compat',
    },
    {
      id: 'tv', name: 'TV / console', on: 'a TV', width: 1920, height: 1080, inches: 55, distanceCm: 270,
      minText: 26, goodText: 26, textRule: 'line',
      rule: 'Xbox guidelines ask for text at least 26 pixels tall at 1080p on a console.',
      source: 'https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101',
    },
    {
      id: 'desktop', name: 'PC', on: 'a PC monitor', width: 1920, height: 1080, inches: 24, distanceCm: 60,
      minText: 18, goodText: 18, textRule: 'line',
      rule: 'Xbox guidelines ask for text at least 18 pixels tall at 1080p on a PC.',
      source: 'https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101',
    },
    {
      id: 'phone', name: 'Phone', on: 'a phone', width: 2400, height: 1080, inches: 6.5, distanceCm: 30,
      minText: 73, goodText: 73, textRule: 'line',
      rule: 'Xbox guidelines ask for text at least 18 pixels tall per 100 pixels-per-inch on phones. This phone has 405.',
      source: 'https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101',
    },
    {
      id: 'rog-ally', name: 'ROG Ally', on: 'an ROG Ally', width: 1920, height: 1080, inches: 7, distanceCm: 30,
      minText: 14, goodText: 18, textRule: 'line',
      rule: 'Xbox handheld guidelines ask for text at least 14 pixels tall at 1080p and recommend 18.',
      source: 'https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/handheld/handheld-guidelines-and-testcases',
    },
    {
      id: 'switch-oled', name: 'Switch OLED', on: 'a Nintendo Switch OLED', width: 1280, height: 720, inches: 7, distanceCm: 30,
      minText: 9, goodText: 12, textRule: 'line',
      rule: 'Nintendo has no public text-size rule; these 720p figures come from Xbox handheld guidelines (min 9px, recommended 12px).',
      source: 'https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/handheld/handheld-guidelines-and-testcases',
    },
  ];
  if (typeof module !== 'undefined') module.exports = HC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
