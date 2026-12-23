# Pursebook

A budget app for Android. Its purse empties as the month goes on, so one look tells you how much is left and what that means per day.

**[Try it in your browser](https://bobothemomo.github.io/pursebook/)** or [download the APK](https://bobothemomo.github.io/pursebook/Pursebook.apk) (Android 7 or later).

![The Pursebook website with the app running on sample data](docs/preview.png)

## What it does

- **Budget:** a limit for the month and for each category, with a warning at 80% and 100%
- **Adding:** a large keypad, voice input, one-tap repeats of things you buy often, and a home screen widget
- **Coming up:** card statements, installments and recurring expenses in one list, sorted by due day
- **History:** entries by day, or a calendar shaded by how much each day cost
- **Cards:** debt, remaining limit, the open statement and its due date
- **Reports:** any period by category and payment source, compared with last month
- **Investments:** what you put in, what it is worth, and what you gained by selling
- **Your data:** CSV export, backup file, restore points on the phone, or a copy in your own Google Sheet
- **Undo** for added and deleted entries, light and dark mode, four purse colors, six languages

Entries are stored on the phone. There is no account and no server.

## Development

React 19, TypeScript, Tailwind CSS and Vite, packaged for Android with Capacitor. The widget and the file saving are written in Java.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run in the browser at `localhost:3000`, add `?demo=1` for sample data |
| `npm run lint` | Type-check |
| `npm run site` | Rebuild the demo in `docs/app` |
| `npm run icons` | Render `art/*.svg` to the web and launcher icons |
| `npm run android` | Build and copy the app into the Android project |

`docs/` is the website. To open it on your computer, run `npm install` and `npx vite preview --outDir docs`.

To build the APK, run `gradlew assembleRelease` in `android/` after `npm run android`. Signing reads `android/keystore.properties`, which is not in the repository:

```
storeFile=release-key.keystore
alias=your-alias
password=your-password
```

## License

MIT, see [LICENSE](LICENSE). The Gabarito and Figtree fonts are under the SIL Open Font License, see `src/fonts`.
