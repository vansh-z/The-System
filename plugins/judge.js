/**
 * What the judge of feats needs from the Android project (plan §7.11):
 * - Its model (over 1 GB) stays out of Android's cloud backup. The backup holds 25 MB per app, and one file above
 *   that stops it for the game as well (plan §16).
 * - The release build must not strip llama.rn, which finds its Java classes by name.
 */
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const { appendFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

// The second folder holds 10 MB of helper files, which llama.rn unpacks again by itself.
const exclude = '<exclude domain="file" path="judge/" /><exclude domain="root" path="app_rnllama-htp/" />';
const files = {
  // Android 12 and later, then the older format. Leaving out <device-transfer> lets a cable copy take everything.
  'data_extraction_rules.xml': `<data-extraction-rules><cloud-backup>${exclude}</cloud-backup></data-extraction-rules>`,
  'full_backup_content.xml': `<full-backup-content>${exclude}</full-backup-content>`,
};

module.exports = (config) =>
  withDangerousMod(
    withAndroidManifest(config, (mod) => {
      const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
      app.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
      app.$['android:fullBackupContent'] = '@xml/full_backup_content';
      return mod;
    }),
    [
      'android',
      (mod) => {
        const folder = join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
        mkdirSync(folder, { recursive: true });
        for (const [name, xml] of Object.entries(files)) writeFileSync(join(folder, name), `<?xml version="1.0" encoding="utf-8"?>\n${xml}\n`);
        appendFileSync(join(mod.modRequest.platformProjectRoot, 'app/proguard-rules.pro'), '\n-keep class com.rnllama.** { *; }\n');
        return mod;
      },
    ],
  );
