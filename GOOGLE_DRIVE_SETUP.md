# Google Drive setup for Lab Data Sheet

## Configure the Google Cloud project

1. Create or select a project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable both Google Drive API and Google Picker API in APIs & Services.
3. Configure the app's Google Auth Platform consent screen, audience and contact
   details. For personal testing with an External audience, add your Google
   account under Test users while the app is in Testing.
4. Create an OAuth client with application type Web application. Add your
   GitHub Pages origin to Authorized JavaScript origins. For example, if the
   site URL is https://YOURNAME.github.io/lab-data-sheet/, the origin is
   https://YOURNAME.github.io with no repository path. Add your custom domain's
   origin too if you use one.
5. Create an API key in that same project. For Website restrictions, add your
   site pattern, for example https://YOURNAME.github.io/*, and
   https://docs.google.com/*. Under API restrictions allow Google Picker API
   and Google Drive API.
6. Copy the numeric project number from the project settings. Use the project
   number, which Google Picker calls the App ID.
7. Open Google Drive setup inside Lab Data Sheet. Enter the Web OAuth client
   ID, API key and project number. Click Save setup. Then choose Import from
   Drive or Save to Drive to sign in and authorize the app.

For a deployment already configured for everyone, enter these three public
application identifiers in drive-config.js before uploading the app to GitHub.
The setup form saves a browser-specific override. OAuth access tokens remain
in memory and are discarded on reload. A web client secret has no role here.

Google account or organization restrictions may affect authorization. Google
may require additional consent-screen configuration for production audiences.
Follow the consent-screen requirements shown in your Cloud project.

## Use Drive

- Import from Drive opens Google's picker with multiple file selection.
  Choose your tab- or comma-delimited lab files with any extension.
- Google Sheets are imported as CSV using Google's first-sheet export. The
  app's timed/summary detection then applies to that CSV. Other Google document
  types and binary Excel imports are outside the existing text importer.
- Save to Drive saves the active sheet using the selected CSV, XLSX or TSV
  format as a new file in My Drive. A link appears after a successful save.
- On the Data options page, Drive export uses the current timed, summary or
  both selection. On Combined sheet it uses all imported data.
- Disconnect Google revokes the current token. After a reload or token expiry,
  choose a Drive action to authorize again.
- After a network failure during saving, check My Drive before retrying.
- Drive settings and imports are shared by the app's two pages. Imported data
  stays in the browser until you explicitly save it to Drive or download it.

## Publish the app

Upload the extracted ZIP contents to your GitHub Pages repository root,
including drive.js, drive-config.js and this guide. Enable Pages for main and
the repository root. Open the HTTPS site to configure Drive.

## Google documentation

- [Google Picker setup and example](https://developers.google.com/workspace/drive/picker/guides/web-picker-sample)
- [Browser OAuth token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [File-specific authorization scope](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Download and Google Sheets export](https://developers.google.com/workspace/drive/api/guides/manage-downloads)
- [Resumable file uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
