/**
 * Minimal Creative Toolkit CSInterface bridge for Adobe CEP 11/12 panels.
 * Works safely inside After Effects / Premiere Pro and degrades cleanly in standalone browser mode.
 */
(function (global) {
  function isCepRuntime() {
    return typeof global.__adobe_cep__ !== 'undefined' && global.__adobe_cep__ !== null;
  }

  function CSInterface() {}

  CSInterface.prototype.isAvailable = function () {
    return isCepRuntime();
  };

  CSInterface.prototype.getHostEnvironment = function () {
    if (!isCepRuntime()) return null;
    try {
      return JSON.parse(global.__adobe_cep__.getHostEnvironment());
    } catch (_err) {
      return null;
    }
  };

  CSInterface.prototype.evalScript = function (script, callback) {
    if (!isCepRuntime()) {
      if (typeof callback === 'function') {
        callback(JSON.stringify({ ok: false, code: 'NO_CEP_HOST', message: 'Not running inside an Adobe CEP host.' }));
      }
      return;
    }
    global.__adobe_cep__.evalScript(script, callback || function () {});
  };

  CSInterface.prototype.getSystemPath = function (pathType) {
    if (!isCepRuntime()) return '';
    return global.__adobe_cep__.getSystemPath(pathType);
  };

  global.CT_CSInterface = CSInterface;
})(typeof window !== 'undefined' ? window : globalThis);
