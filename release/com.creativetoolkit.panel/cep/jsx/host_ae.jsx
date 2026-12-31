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

function ctAEImportProject(filePath) {
  try {
    var f = new File(filePath);
    if (!f.exists) {
      return ctStringify({ ok: false, code: 'FILE_NOT_FOUND', message: 'Project file not found: ' + filePath });
    }
    app.beginUndoGroup('Creative Toolkit: Import Template');
    var io = new ImportOptions(f);
    var item = app.project.importFile(io);
    app.endUndoGroup();
    return ctStringify({
      ok: true,
      action: 'importProject',
      itemName: item ? item.name : f.name
    });
  } catch (err) {
    try { app.endUndoGroup(); } catch (_ignore) {}
    return ctStringify({ ok: false, code: 'AE_IMPORT_FAILED', message: String(err) });
  }
}

function ctAEQuickTool(toolId) {
  try {
    var comp = app.project ? app.project.activeItem : null;
    if (!(comp instanceof CompItem)) {
      return ctStringify({ ok: false, code: 'NO_ACTIVE_COMP', message: 'Open an active composition first.' });
    }

    if (toolId === 'null') {
      app.beginUndoGroup('Creative Toolkit: Add Null');
      var nullLayer = comp.layers.addNull();
      nullLayer.name = 'CT Null';
      nullLayer.moveToBeginning();
      app.endUndoGroup();
      return ctStringify({ ok: true, tool: 'null', compName: comp.name });
    }

    if (toolId === 'adjustment') {
      app.beginUndoGroup('Creative Toolkit: Add Adjustment Layer');
      var adj = comp.layers.addSolid([1, 1, 1], 'CT Adjustment', comp.width, comp.height, comp.pixelAspect, comp.duration);
      adj.adjustmentLayer = true;
      adj.moveToBeginning();
      app.endUndoGroup();
      return ctStringify({ ok: true, tool: 'adjustment', compName: comp.name });
    }

    if (toolId === 'solid') {
      app.beginUndoGroup('Creative Toolkit: Add Solid');
      var solid = comp.layers.addSolid([0.06, 0.05, 0.09], 'CT Solid', comp.width, comp.height, comp.pixelAspect, comp.duration);
      solid.moveToBeginning();
      app.endUndoGroup();
      return ctStringify({ ok: true, tool: 'solid', compName: comp.name });
    }

    if (toolId === 'precompose') {
      var sel = comp.selectedLayers;
      if (sel.length === 0) {
        return ctStringify({ ok: false, code: 'NO_SELECTED_LAYER', message: 'Select at least one layer to pre-compose.' });
      }
      var indices = [];
      for (var i = 0; i < sel.length; i++) {
        indices.push(sel[i].index);
      }
      indices.sort(function (a, b) { return a - b; });
      var precompName = sel.length === 1 ? sel[0].name + ' Pre-comp' : 'CT Pre-comp';
      app.beginUndoGroup('Creative Toolkit: Pre-compose');
      comp.layers.precompose(indices, precompName, true);
      app.endUndoGroup();
      return ctStringify({ ok: true, tool: 'precompose', compName: precompName, count: indices.length });
    }

    if (toolId === 'center-anchor') {
      var layers = comp.selectedLayers;
      if (layers.length === 0) {
        return ctStringify({ ok: false, code: 'NO_SELECTED_LAYER', message: 'Select at least one layer to center its anchor point.' });
      }
      app.beginUndoGroup('Creative Toolkit: Center Anchor');
      var centered = 0;
      for (var j = 0; j < layers.length; j++) {
        var layer = layers[j];
        if (!layer.sourceRectAtTime || !layer.transform || !layer.transform.anchorPoint || !layer.transform.position) continue;
        if (layer.transform.anchorPoint.numKeys > 0 || layer.transform.position.numKeys > 0) continue;
        var rect = layer.sourceRectAtTime(comp.time, false);
        var newAnchor = [rect.left + rect.width / 2, rect.top + rect.height / 2];
        var oldAnchor = layer.transform.anchorPoint.value;
        var dx = newAnchor[0] - oldAnchor[0];
        var dy = newAnchor[1] - oldAnchor[1];
        var pos = layer.transform.position.value;
        var scale = layer.transform.scale.value;
        var sx = scale[0] / 100;
        var sy = scale[1] / 100;
        var rad = (layer.transform.rotation.value || 0) * Math.PI / 180;
        var cosR = Math.cos(rad);
        var sinR = Math.sin(rad);
        var rx = dx * sx * cosR - dy * sy * sinR;
        var ry = dx * sx * sinR + dy * sy * cosR;
        if (newAnchor.length === 2 && oldAnchor.length === 3) {
          layer.transform.anchorPoint.setValue([newAnchor[0], newAnchor[1], oldAnchor[2]]);
          layer.transform.position.setValue([pos[0] + rx, pos[1] + ry, pos[2]]);
        } else {
          layer.transform.anchorPoint.setValue(newAnchor);
          layer.transform.position.setValue([pos[0] + rx, pos[1] + ry]);
        }
        centered++;
      }
      app.endUndoGroup();
      return ctStringify({ ok: true, tool: 'center-anchor', count: centered });
    }

    return ctStringify({ ok: false, code: 'UNKNOWN_TOOL', message: 'Unknown quick tool: ' + toolId });
  } catch (err) {
    try { app.endUndoGroup(); } catch (_ignore) {}
    return ctStringify({ ok: false, code: 'AE_TOOL_FAILED', message: String(err) });
  }
}

