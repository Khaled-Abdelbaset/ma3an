// Emails you when a new APK lands in the Drive folder "Ma3an builds".
//
// This runs in Google Apps Script (script.google.com), not in the app. Paste it into a new
// project, choose `setup` and press Run once. It then checks the folder every 5 minutes.
// Build notes: a text file with the APK's name and `.txt` (ma3an-v2.apk -> ma3an-v2.txt) is
// put in the email.

const FOLDER_ID = '1wa8CzorQ3h9ZXfTr3thB4zKijizLJBfn';
const SENT_KEY = 'emailed:';
// Who gets the email besides you, e.g. ['name@example.com']. They need the Drive folder shared with
// them to open the link.
const ALSO_SEND_TO = [];

function setup() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'checkBuilds')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkBuilds').timeBased().everyMinutes(5).create();
  checkBuilds();
}

function checkBuilds() {
  const folder = DriveApp.getFolderById(FOLDER_ID);
  const store = PropertiesService.getScriptProperties();
  const files = folder.getFiles();

  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    if (!name.toLowerCase().endsWith('.apk') || store.getProperty(SENT_KEY + file.getId()))
      continue;

    const notes = folder.getFilesByName(name.replace(/\.apk$/i, '.txt'));
    const body = [
      'A new Ma3an build is in your Drive.',
      '',
      'File: ' + name,
      'Size: ' + (file.getSize() / 1024 / 1024).toFixed(1) + ' MB',
      'Uploaded: ' +
        Utilities.formatDate(file.getDateCreated(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'),
      'Download: ' + file.getUrl(),
      '',
      notes.hasNext() ? notes.next().getBlob().getDataAsString() : 'No build notes for this file.',
    ].join('\n');

    const to = [Session.getEffectiveUser().getEmail()].concat(ALSO_SEND_TO).join(',');
    MailApp.sendEmail(to, 'Ma3an build: ' + name, body);
    store.setProperty(SENT_KEY + file.getId(), new Date().toISOString());
  }
}
