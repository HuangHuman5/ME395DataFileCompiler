'use strict';

const DriveFiles = (() => {
  const scope = 'https://www.googleapis.com/auth/drive.file';
  let config;
  let token = '';
  let expires = 0;
  let ready;

  function script(url) {
    return new Promise((resolve, reject) => {
      const element = document.createElement('script');
      element.src = url;
      element.async = true;
      const timer = setTimeout(() => reject(new Error('Google did not load. Check your connection and try again.')), 20000);
      element.onload = () => { clearTimeout(timer); resolve(); };
      element.onerror = () => { clearTimeout(timer); element.remove(); reject(new Error('Could not load Google services.')); };
      document.head.append(element);
    });
  }

  function configure(value) {
    if (!value.clientId?.endsWith('.apps.googleusercontent.com') || !value.apiKey?.trim() ||
        !/^\d+$/.test(value.projectNumber ?? '')) {
      throw new Error('Enter a Web OAuth client ID, API key and numeric Google Cloud project number.');
    }
    config = {...value};
    clear();
    if (!ready) {
      ready = Promise.all([
        script('https://accounts.google.com/gsi/client'),
        script('https://apis.google.com/js/api.js').then(() => new Promise((resolve, reject) => {
          gapi.load('picker', {callback: resolve, onerror: () => reject(new Error('Google Picker could not load.')),
            timeout: 20000, ontimeout: () => reject(new Error('Google Picker timed out.'))});
        }))
      ]).catch(error => { ready = null; throw error; });
    }
    return ready;
  }

  function authorize() {
    if (!config || !ready) return Promise.reject(new Error('Save your Google Drive setup first.'));
    if (token && Date.now() < expires) return Promise.resolve(token);
    // Call from the button event so Google can open its consent popup.
    return new Promise((resolve, reject) => {
      if (!window.google?.accounts?.oauth2) return reject(new Error('Google is loading. Try again in a moment.'));
      const client = google.accounts.oauth2.initTokenClient({
        client_id: config.clientId,
        scope,
        include_granted_scopes: false,
        callback(response) {
          if (response.error) return reject(new Error(response.error_description || response.error));
          if (!response.access_token || !google.accounts.oauth2.hasGrantedAllScopes(response, scope)) {
            return reject(new Error('Drive file access was not granted.'));
          }
          token = response.access_token;
          expires = Date.now() + Math.max(0, Number(response.expires_in) - 60) * 1000;
          resolve(token);
        },
        error_callback(error) { reject(new Error(error.type === 'popup_closed' ? 'Google sign-in was closed.' : 'Google sign-in could not open. Allow popups and try again.')); }
      });
      client.requestAccessToken({prompt: 'select_account'});
    });
  }

  async function request(url, options = {}) {
    const response = await fetch(url, {...options, headers: {...options.headers, Authorization: 'Bearer ' + token}});
    if (response.status === 401) {
      clear();
      throw new Error('Google access expired. Try the action again to reconnect.');
    }
    if (!response.ok) {
      let message = 'Google Drive request failed (' + response.status + ').';
      try { message = (await response.json()).error?.message || message; } catch {}
      throw new Error(message);
    }
    return response;
  }

  function pick() {
    return new Promise((resolve, reject) => {
      try {
        const view = new google.picker.DocsView(google.picker.ViewId.DOCS)
          .setIncludeFolders(true).setSelectFolderEnabled(false);
        const picker = new google.picker.PickerBuilder()
          .setAppId(config.projectNumber).setDeveloperKey(config.apiKey)
          .setOAuthToken(token).setOrigin(location.origin)
          .addView(view).enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
          .setTitle('Choose lab data files or Google Sheets')
          .setCallback(result => {
            if (result.action === google.picker.Action.PICKED) resolve(result.docs);
            if (result.action === google.picker.Action.CANCEL) resolve([]);
          }).build();
        picker.setVisible(true);
      } catch (error) { reject(error); }
    });
  }

  async function download(document) {
    const id = encodeURIComponent(document.id);
    const nativeSheet = document.mimeType === 'application/vnd.google-apps.spreadsheet';
    if (document.mimeType?.startsWith('application/vnd.google-apps.') && !nativeSheet) {
      throw new Error('Select lab text files or Google Sheets.');
    }
    const url = 'https://www.googleapis.com/drive/v3/files/' + id +
      (nativeSheet ? '/export?mimeType=text%2Fcsv' : '?alt=media&supportsAllDrives=true');
    const buffer = await (await request(url)).arrayBuffer();
    return {name: document.name + (nativeSheet ? '.csv' : ''), arrayBuffer: async () => buffer};
  }

  async function upload(name, blob) {
    // Resumable initiation provides one upload URL for this new file.
    const start = await request('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink', {
      method: 'POST',
      headers: {'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type,
        'X-Upload-Content-Length': String(blob.size)},
      body: JSON.stringify({name, mimeType: blob.type.split(';')[0]})
    });
    const uploadUrl = start.headers.get('Location');
    if (!uploadUrl || new URL(uploadUrl).origin !== 'https://www.googleapis.com') {
      throw new Error('Drive did not return an upload destination.');
    }
    let response;
    try {
      response = await request(uploadUrl, {method: 'PUT', headers: {'Content-Type': blob.type}, body: blob});
    } catch (error) {
      throw new Error(error.message + ' Check My Drive before retrying in case the file was saved.');
    }
    return response.json();
  }

  function clear() { token = ''; expires = 0; }
  function disconnect() {
    const previous = token;
    clear();
    if (previous && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(previous, () => {});
  }

  return {configure, authorize, pick, download, upload, disconnect};
})();
