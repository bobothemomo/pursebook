# Pursebook

A budget app for Android. Type an amount, pick a category, and the expense is saved. All data stays on the phone and there is no account.

**[Try it in your browser](https://bobothemomo.github.io/pursebook/)** or [download the APK](https://bobothemomo.github.io/pursebook/Pursebook.apk).

![Pursebook running with sample data](docs/preview.png)

## What it does

- Expenses and income with a keypad, by voice, or from a home screen widget
- Credit cards with debt, remaining limit and days left until the statement closes
- Installment plans that show what the coming months owe
- Recurring expenses that are added on their due day
- Investments with gains and losses
- Reports by category, day and payment source
- Backup to a file or to your own Google Sheet
- Six languages, several currencies, light and dark mode, five extra themes

## Try it

The [live page](https://bobothemomo.github.io/pursebook/) runs the app on sample data and is served from `docs/`. To open it on your computer:

```
npm install
npx vite preview --outDir docs
```

The APK is also at [docs/Pursebook.apk](docs/Pursebook.apk). It needs Android 7 or later.

## Development

React 19, TypeScript, Tailwind CSS and Vite, packaged for Android with Capacitor. The widget and the file saving are written in Java.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run in the browser at `localhost:3000`, add `?demo=1` for sample data |
| `npm run lint` | Type-check |
| `npm run site` | Rebuild the demo in `docs/app` |
| `npm run android` | Build and copy the app into the Android project |

To build the APK, run `gradlew assembleRelease` in `android/` after `npm run android`. Signing reads `android/keystore.properties`, which is not in the repository:

```
storeFile=release-key.keystore
alias=your-alias
password=your-password
```

## License

MIT, see [LICENSE](LICENSE).
