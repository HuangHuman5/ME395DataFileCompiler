# Lab Data Sheet

Import individual files or a folder, preview the rows, and export the active sheet
as CSV, XLSX, or TSV. Folder imports include subfolders and show relative paths
in the combined sheet. Files are processed in the browser.

## Publish on GitHub Pages

1. Extract the ZIP. Upload the extracted files to the root of your GitHub
   repository and commit them to the main branch. Keep index.html beside the
   two JavaScript files and styles.css.
2. Open Settings > Pages in your repository.
3. Under Build and deployment, choose Deploy from a branch. Select main
   and / (root), then click Save.
4. Once Pages publishes, open the URL shown under Settings > Pages.

The app consists of static files and uses relative asset paths, so it works
at a GitHub Pages project URL. It requires no build, API keys, or server.

See the [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Choose which recorded data to include

Open Data options in the sidebar, then use Data to include above the preview
to select Both, Timed data points only, or Mean / standard deviation only.
This page has its own preview and CSV, XLSX and TSV exports. Combined sheet
always shows all imported data. Both pages share the same imported files.
Switching pages keeps the chosen data option. Reloading the app starts a new
workspace, so import your files again after a reload.

The app reads values already recorded in the files. Summary tables can include
Mean, Std. Dev. and Std. Dev. of Mean. It does not calculate summary statistics.
It recognizes timed tables by their Time, Timestamp or Elapsed Time headers and
summary tables by mean or standard-deviation headers. A file can contain both
table types. Unrecognized tables appear under Both. Files without a matching
table are excluded from a specific selection and reported above the sheet.

## Google Drive

Import from Drive and Save to Drive are available on both pages. Complete
Google Drive setup in the app, or configure drive-config.js before publishing.
Follow GOOGLE_DRIVE_SETUP.md for the required Google Cloud project, OAuth
client, API key, project number and authorized GitHub Pages origin.

Drive export creates a new CSV, XLSX or TSV file in My Drive using the current
sheet. Google Sheets import reads its first sheet as CSV. The existing text
importer handles lab files. Live account authorization requires your project
configuration. Automated checks cover the API request and export handling.
