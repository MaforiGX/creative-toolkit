/*
 * Creative Toolkit ExtendScript Router
 * Safely loads After Effects or Premiere Pro host module based on BridgeTalk / app context.
 */
#include "host_ae.jsx"
#include "host_ppro.jsx"

function ctStringify(obj) {
  if (typeof JSON !== 'undefined' && JSON.stringify) {
    return JSON.stringify(obj);
  }
  var parts = [];
  for (var k in obj) {
    if (!obj.hasOwnProperty(k)) continue;
    var v = obj[k];
    var valStr;
    if (typeof v === 'string') {
      valStr = '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '') + '"';
    } else if (typeof v === 'boolean' || typeof v === 'number') {
      valStr = String(v);
    } else if (v === null || typeof v === 'undefined') {
      valStr = 'null';
    } else {
      valStr = '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
    }
    parts.push('"' + k + '":' + valStr);
  }
  return '{' + parts.join(',') + '}';
}

function ctGetHostInfo() {
  try {
    var name = '';
    if (typeof app !== 'undefined') {
      if (app.appName) name = String(app.appName);
      else if (app.project && typeof app.project.activeSequence !== 'undefined') name = 'Premiere Pro';
    }
    var isAE = name.toLowerCase().indexOf('after effects') !== -1 || (typeof CompItem !== 'undefined');
    var isPPro = name.toLowerCase().indexOf('premiere') !== -1 || (typeof app.enableQE !== 'undefined');
    return ctStringify({
      ok: true,
      host: isAE ? 'after-effects' : (isPPro ? 'premiere-pro' : 'unknown'),
      appName: name || 'Adobe Host',
      appVersion: (typeof app !== 'undefined' && app.version) ? String(app.version) : 'unknown'
    });
  } catch (err) {
    return ctStringify({ ok: false, code: 'HOST_INFO_ERROR', message: String(err) });
  }
}
