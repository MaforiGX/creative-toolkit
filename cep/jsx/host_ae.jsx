/*
 * Creative Toolkit — Adobe After Effects ExtendScript Adapter
 * Uses official After Effects Scripting DOM only. Never deletes, renames, or moves user files.
 */

function ctAEGetContext() {
  try {
    var comp = app.project ? app.project.activeItem : null;
    if (!(comp instanceof CompItem)) {
      return ctStringify({
        ok: true,
        hasActiveComp: false,
        compName: null,
        selectedLayerCount: 0,
        selectedLayers: ''
      });
    }
    var names = [];
    for (var i = 0; i < comp.selectedLayers.length; i++) {
      names.push(comp.selectedLayers[i].name);
    }
    return ctStringify({
      ok: true,
      hasActiveComp: true,
      compName: comp.name,
      selectedLayerCount: comp.selectedLayers.length,
      selectedLayers: names.join(', ')
    });
  } catch (err) {
    return ctStringify({ ok: false, code: 'AE_CONTEXT_ERROR', message: String(err) });
  }
}

function ctAEApplyPreset(filePath) {
  try {
    var f = new File(filePath);
    if (!f.exists) {
      return ctStringify({ ok: false, code: 'FILE_NOT_FOUND', message: 'Preset file not found: ' + filePath });
    }
    var ext = f.name.split('.').pop().toLowerCase();
    if (ext !== 'ffx') {
      return ctStringify({
        ok: false,
        code: 'UNSUPPORTED_FORMAT',
        message: 'After Effects layer.applyPreset() only supports .ffx files. Received: .' + ext
      });
    }
    var comp = app.project ? app.project.activeItem : null;
    if (!(comp instanceof CompItem)) {
      return ctStringify({ ok: false, code: 'NO_ACTIVE_COMP', message: 'Open and focus an active composition first.' });
    }
    if (comp.selectedLayers.length === 0) {
      return ctStringify({ ok: false, code: 'NO_SELECTED_LAYER', message: 'Select at least one layer in the active composition.' });
    }
    app.beginUndoGroup('Creative Toolkit: Apply Preset');
    var applied = 0;
    for (var i = 0; i < comp.selectedLayers.length; i++) {
      comp.selectedLayers[i].applyPreset(f);
      applied++;
    }
    app.endUndoGroup();
    return ctStringify({
      ok: true,
      action: 'applyPreset',
      compName: comp.name,
      appliedCount: applied
    });
  } catch (err) {
    try { app.endUndoGroup(); } catch (_ignore) {}
    return ctStringify({ ok: false, code: 'AE_APPLY_FAILED', message: String(err) });
  }
}

function ctAEImportAudio(filePath, addToComp) {
  try {
    var f = new File(filePath);
    if (!f.exists) {
      return ctStringify({ ok: false, code: 'FILE_NOT_FOUND', message: 'Audio file not found: ' + filePath });
    }
    app.beginUndoGroup('Creative Toolkit: Import Audio');
    var io = new ImportOptions(f);
    var item = app.project.importFile(io);
    var addedToComp = false;
    var compName = null;
    if (addToComp) {
      var comp = app.project.activeItem;
      if (comp instanceof CompItem) {
        var layer = comp.layers.add(item);
        layer.startTime = comp.time;
        addedToComp = true;
        compName = comp.name;
      }
    }
    app.endUndoGroup();
    return ctStringify({
      ok: true,
      action: addedToComp ? 'importAndAddToComp' : 'importToProject',
      itemName: item.name,
      addedToComp: addedToComp,
      compName: compName
    });
  } catch (err) {
    try { app.endUndoGroup(); } catch (_ignore) {}
    return ctStringify({ ok: false, code: 'AE_AUDIO_FAILED', message: String(err) });
  }
}
