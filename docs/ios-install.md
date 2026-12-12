# Installing Fapp on iPhone

No App Store, Xcode or Apple Developer account is needed.

1. Open **https://jonathanemc23.github.io/Fapp/** in **Safari**.
2. Tap **Compartir** (the square with an arrow).
3. Tap **Agregar a inicio**, then **Agregar**.
4. Open Fapp from the new Home Screen icon. It opens full screen, without Safari's bars.

## Good to know

- **Install first, then enter data.** The installed app has its own storage, separate from the Safari tab.
- **Offline:** after the first launch with internet, the app opens and works without a connection.
- **Storage:** iOS keeps the data of Home Screen apps, but deleting the icon deletes the data. Export a backup first (Más → Ajustes y respaldo).
- **Updates:** a new version downloads the next time you open the app online; tap "Actualización disponible · Recargar".
- **Not available in a PWA on iOS:** background backups, Face ID login, widgets.

## Testing checklist (each phase)

- [ ] Install from Safari; the icon and name "Fapp" appear.
- [ ] Opens in standalone mode, respecting the notch and Home indicator.
- [ ] Create an account, add an income and an expense; dashboard totals update.
- [ ] Close the app from the app switcher and reopen: data is still there.
- [ ] Turn on Airplane Mode, reopen: the app loads and you can add a movement.
- [ ] Export a backup and save it to Files.
