# HUDCheck

**See your game the way other players will.** Drop in a screenshot and find text that is too small, too faint, or only makes sense if you can tell red from green.

**[Try it in your browser](https://ibrahim0795.github.io/HUDCheck/)**

![HUDCheck marking small text, faint text and red and green health bars in an example game](docs/screenshot.png)

You make your game on one screen. People play it on a Steam Deck, on a TV across the room, on a phone. HUDCheck shows your screenshot on those screens, checks it, and tells you in plain words what to fix.

- **Works with any engine.** All it needs is a picture.
- **Private.** Everything runs in your browser. Your screenshot is never uploaded.
- **Nothing to install.** Use [the website](https://ibrahim0795.github.io/HUDCheck/), or download this project and open `index.html`.

## What it checks

| Check | What it looks for | Based on |
| --- | --- | --- |
| Text size | Letters too small for a Steam Deck, ROG Ally, Switch OLED, TV, PC or phone | [Valve's Steam Deck guide](https://partner.steamgames.com/doc/steamdeck/compat), [Xbox guideline 101](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101), [Xbox handheld guidelines](https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/handheld/handheld-guidelines-and-testcases) |
| Contrast | Text that blends into what is behind it | [Xbox guideline 102](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102), [WCAG 2.1](https://www.w3.org/TR/WCAG21/#contrast-minimum) |
| Color blindness | Bars, icons and text that only differ by a color some players can't tell apart | [Xbox guideline 103](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103) |

You can also look through red-blind, green-blind and blue-blind eyes, see the picture at the size it would really appear, and measure any letter by hand. Save the report as a picture for your team or copy the findings as text for a to-do list.

## Checking from the command line

With [Node.js](https://nodejs.org) 22 or newer and a copy of this project, check screenshots without opening the page, for example every time a game is built:

```
node tools/check.js screenshot.png --device=steam-deck
```

It lists the findings and exits 1 when a problem is found (add `--strict` to fail on warnings too, `--json` for machine-readable output, and more file names to check several pictures). Devices: `steam-deck`, `tv`, `desktop`, `phone`, `rog-ally`, `switch-oled`. PNG only, and nothing to install.

## Getting a good result

1. Take the screenshot inside your game, without the desktop around it. PNG is best.
2. For an exact Steam Deck check, set your game window to **1280 x 800** first. With any other size, HUDCheck shrinks the picture to fit, which is only right if your game does the same.

## How accurate is it?

The text finder was measured on 80 made-up game screens with fonts it had never seen, where the right answers are known:

| | Result |
| --- | --- |
| Readable text it found | 90% of 987 pieces |
| Things it wrongly called text | about 1 in every 2 screenshots |
| Letter height right (within 1 pixel or 10%) | 84% |
| Right about whether contrast is too low | 93% |

It was also tried on 21 pictures from real open source projects (Godot scenes, editors and tools) and 4 screenshots of a pixel art card game. There it made slightly more wrong marks, about 3 in every 5 pictures. Games are more varied still, so expect a few surprises. It has the most trouble with tiny text, busy backgrounds and fancy lettering, and it has only been tested with the Latin alphabet. If it marks something that isn't text, hide it with one click. If it misses something, draw a box around a letter to measure it.

HUDCheck only sees a picture. It can't tell whether your game runs well on a device, and passing here is **not** an official Steam or Xbox approval.

## Helping out

Ideas, bug reports and new checks are welcome. A check is one small file: see [CONTRIBUTING.md](CONTRIBUTING.md). Good places to start:

- **New here?** Pick a [good first issue](https://github.com/ibrahim0795/HUDCheck/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). These are small and say where to look in the code.
- **Want something bigger?** See everything that [needs help](https://github.com/ibrahim0795/HUDCheck/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
- **Don't code?** Help [translate the page](https://github.com/ibrahim0795/HUDCheck/issues/7), or send a screenshot of your own game where HUDCheck got something wrong.

## License

[MIT](LICENSE). Use it for anything, including commercial games.
