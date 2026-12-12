# Backup and restore

Your data lives only on the device. If the app is removed from the Home Screen, or Safari's website data is cleared, it is gone. **Export regularly.**

## Export (available now)

Más → Ajustes y respaldo → **Exportar respaldo (JSON)**. On iPhone the share sheet opens: choose **Guardar en Archivos** (iCloud Drive or On My iPhone). On desktop the file downloads.

The file `fapp-respaldo-YYYY-MM-DD.json` contains:

```json
{
  "format": "fapp-backup",
  "formatVersion": 1,
  "schemaVersion": 1,
  "exportedAt": "2026-12-12T15:04:05.000Z",
  "app": "Fapp",
  "data": { "accounts": [], "categories": [], "transactions": [], "creditCards": [], "budgets": [],
            "savingsGoals": [], "goalContributions": [], "exchangeRates": [], "settings": [] }
}
```

It is read in a single database transaction, so it is a consistent snapshot. **This Phase 1 file is not encrypted**; store it somewhere private.

## Coming in Phase 3

- Encrypted backups: AES-GCM with a key derived from your passphrase (PBKDF2). The passphrase is never stored in the file or the app.
- Import and restore: structure and schema validation, integrity checks, a preview of what will be replaced, and explicit confirmation.
- Migration of older backup formats.
- Configurable backup reminders (shown when you open the app; iOS does not allow background tasks).

Until then, a Phase 1 JSON export can be restored by Phase 3's importer: the format already carries `formatVersion` and `schemaVersion` for that purpose.
