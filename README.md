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

## Shared visit counter

The top bar displays a shared total using [Hits](https://hits.sh/). It counts
page openings and refreshes after this version is published. Switching between
Combined sheet and Data options does not add a visit. The total is visible to
all visitors and starts when this counter is first requested.

Upload usage.js along with the other app files. The counter automatically uses
the deployed hostname and app directory as its identifier. Opening /repo/ and
/repo/index.html uses the same counter. URL query strings and the app's
navigation hash do not change the identifier. Moving to a different domain or
directory starts a different counter. The counter shows total visits rather
than unique people or completed imports. Previous visits cannot be recovered.

Hits receives a request for the counter badge, including its public site
identifier. Imported lab files and spreadsheet contents are processed locally.
The total depends on the external service, network access and browser blockers.
The app displays Visits unavailable when the badge cannot load. The count is
approximate and public. Automated traffic or repeat refreshes can increase it.

Local file previews and localhost development do not increment the shared count.
Publish to your GitHub Pages address to activate it. Click the counter badge
to open the provider's statistics page.

Provider documentation and policy:
- https://github.com/silentsoft/hits
- https://hits.sh/privacy/
