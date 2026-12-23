// Uploads the server sticker packs kept in assets/stickers to the `sticker-packs` bucket, using
// your own Supabase CLI login. No key is read, written or asked for.
//
//   npx supabase login
//   npx supabase link --project-ref <project ref>
//   node scripts/upload-sticker-packs.js --dry-run    (lists what would be uploaded)
//   node scripts/upload-sticker-packs.js
//
// The list comes from the catalog migrations, so it cannot drift from the database.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const migrations = path.join(root, 'supabase', 'migrations');

/** Every pack sticker whose file is in the repo: { local, remote }. */
function packFiles() {
  const rows = fs
    .readdirSync(migrations)
    .map((file) => fs.readFileSync(path.join(migrations, file), 'utf8'))
    .filter((sql) => sql.includes('insert into public.pack_stickers'))
    .flatMap((sql) => [...sql.matchAll(/\('([a-z0-9_-]+)', '([a-z0-9_-]+)', '(webp|png)',/g)]);
  return rows
    .map(([, pack, name, format]) => ({
      local: `assets/stickers/${name}.${format}`,
      remote: `sticker-packs/${pack}/${name}.${format}`,
    }))
    .filter((file) => fs.existsSync(path.join(root, file.local)));
}

function upload({ local, remote }) {
  // The CLI asks before writing to the live project. Pass --yes to confirm for this run.
  const confirmed = process.argv.includes('--yes') ? ' --yes' : '';
  const type = local.endsWith('.png') ? 'image/png' : 'image/webp';
  const command = `npx supabase storage cp "${local}" "ss:///${remote}" --linked --experimental --content-type ${type}${confirmed}`;
  return spawnSync(command, { cwd: root, stdio: 'inherit', shell: true }).status === 0;
}

if (require.main === module) {
  const files = packFiles();
  const dryRun = process.argv.includes('--dry-run');
  let failed = 0;
  for (const file of files) {
    console.log(`${file.local} -> ${file.remote}`);
    // An existing file is refused by Storage: the others are still uploaded.
    if (!dryRun && !upload(file)) failed++;
  }
  console.log(`${files.length} file(s)${dryRun ? ' (dry run)' : `, ${failed} failed`}`);
  process.exitCode = failed > 0 ? 1 : 0;
}

module.exports = { packFiles };
