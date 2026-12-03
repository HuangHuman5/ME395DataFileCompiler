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

## Shared file export counter

The top bar tracks files exported using [Hits](https://hits.sh/).
Each generated CSV, XLSX or TSV download adds one to the shared export total
after the browser download is triggered. Exporting a combined sheet counts
as one exported file. Importing files, opening or refreshing the app, and
switching between app pages do not increase this counter.

The counter tracks download requests. A browser cannot confirm whether the
user saves the file or cancels a download. Export failures before the download
is triggered do not count.

Upload export-counter.js with the other files. No counter account or key is needed.
The counter uses your published hostname and app directory plus /file-exports
as its identifier, separate from any older visit counter. Opening /repo/
and /repo/index.html uses the same counter. Query strings and page navigation
hashes do not change the identifier. A different domain or directory starts
a different counter.

The shared total appears directly in the top bar after the first export on
that page and updates after each additional exported file. The counter is a
display without a link or new-tab action. On a fresh page, a message explains
that the total will appear after an export. Loading the badge only after
exports prevents it from counting page openings. Rapid exports are queued so
each download triggers one badge request.

Tracking starts when this version is published. Previous exports cannot be
recovered. Local file previews and localhost development skip counting.

Hits receives the public counter identifier in each badge request. Imported
files and spreadsheet contents remain in the browser. Counts are approximate
and depend on network access, service availability and browser blockers.
The app displays a warning if an update fails and does not automatically retry,
because a retry could double-count an export. Exports continue to work if the
counter is unavailable.

Provider documentation and policy:
- https://github.com/silentsoft/hits
- https://hits.sh/privacy/

## Update from an earlier tracker version

Replace index.html, app.js, styles.css and export-counter.js with this package's
files. Delete the obsolete usage.js file from your repository. Refresh the
published app with Ctrl+Shift+R (Cmd+Shift+R on macOS). The new export counter
uses distinct element IDs and a new script filename, so older cached tracker
code cannot initialize against its elements.

The shared counter increases only for file download starts. It uses the same
/file-exports identifier as the previous export-counter package, retaining that
shared export total at the same published address.
