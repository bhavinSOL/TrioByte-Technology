// Set Script Properties and deploy as the owner. See README.md.
function doPost(e) {
  var lock = LockService.getScriptLock();
  var uploaded;
  try {
    var props = PropertiesService.getScriptProperties();
    var input = JSON.parse(e.postData.contents);
    if (!props.getProperty('FORM_SECRET') || input.secret !== props.getProperty('FORM_SECRET')) throw new Error('Unauthorized');
    if (!input.resumeBase64 || input.resumeBase64.length > 2796204) throw new Error('Invalid upload');
    var bytes = Utilities.base64Decode(input.resumeBase64);
    if (!bytes.length || bytes.length > 2097152) throw new Error('Invalid upload');
    var fields = ['fullName', 'email', 'phone', 'position', 'college', 'graduationYear', 'portfolio', 'coverLetter'];
    var limits = [120, 254, 25, 100, 200, 4, 500, 5000];
    fields.forEach(function (key, i) {
      if (typeof input[key] !== 'string' || input[key].length > limits[i] || (key !== 'portfolio' && !input[key].trim())) throw new Error('Invalid fields');
    });
    var canonical = fields.map(function (key) { return input[key]; }).concat([input.resumeBase64]);
    var hash = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(canonical)));
    lock.waitLock(20000);
    var sheet = SpreadsheetApp.openById(props.getProperty('SPREADSHEET_ID')).getSheetByName(props.getProperty('SHEET_NAME') || 'Applications');
    if (!sheet) throw new Error('Missing Applications sheet');
    if (sheet.getLastRow() === 0) sheet.appendRow(['Submission ID', 'Received', 'Full name', 'Email', 'Phone', 'Position', 'College', 'Graduation year', 'Portfolio', 'Cover letter', 'Resume URL']);
    if (sheet.getRange(1, 1, sheet.getLastRow(), 1).createTextFinder(hash).matchEntireCell(true).findNext()) return jsonResponse({ success: true });
    var name = String(input.resumeName || 'resume').replace(/[\\/\x00-\x1f]/g, '_').slice(0, 180);
    uploaded = DriveApp.getFolderById(props.getProperty('RESUME_FOLDER_ID')).createFile(Utilities.newBlob(bytes, input.resumeType, name));
    // Keep the destination folder private. Never enable public link sharing.
    var cells = fields.map(function (key) { return /^[\s]*[=+@-]/.test(input[key]) ? "'" + input[key] : input[key]; });
    sheet.appendRow([hash, new Date()].concat(cells, [uploaded.getUrl()]));
    uploaded = undefined;
    return jsonResponse({ success: true });
  } catch (error) {
    if (uploaded) uploaded.setTrashed(true);
    return jsonResponse({ success: false });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
function jsonResponse(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
