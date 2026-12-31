/*
 * Creative Toolkit — Adobe Premiere Pro ExtendScript Adapter
 * Uses official Premiere Pro Scripting DOM. Honest about API limits:
 *  - .mogrt can be imported to timeline via seq.importMGT().
 *  - Audio (.wav/.mp3/.aiff/.m4a) can be imported and inserted at playhead.
 *  - .prfpset CANNOT be directly applied to a clip via standard ExtendScript DOM.
 */

function ctPProGetContext() {
  try {
    var seq = app.project ? app.project.activeSequence : null;
    if (!seq) {
      return ctStringify({
        ok: true,
        hasActiveSequence: false,
        sequenceName: null,
        selectedClipCount: 0
      });
    }
    var selected = seq.getSelection ? seq.getSelection() : [];
    return ctStringify({
      ok: true,
      hasActiveSequence: true,
      sequenceName: seq.name,
      selectedClipCount: selected ? selected.length : 0
    });
  } catch (err) {
    return ctStringify({ ok: false, code: 'PPRO_CONTEXT_ERROR', message: String(err) });
  }
}

function ctPProApplyResource(filePath) {
  try {
    var f = new File(filePath);
    if (!f.exists) {
      return ctStringify({ ok: false, code: 'FILE_NOT_FOUND', message: 'File not found: ' + filePath });
    }
    var ext = f.name.split('.').pop().toLowerCase();
    var seq = app.project ? app.project.activeSequence : null;

    if (ext === 'mogrt') {
      if (!seq) {
        return ctStringify({ ok: false, code: 'NO_ACTIVE_SEQUENCE', message: 'Open an active sequence to insert a .mogrt template.' });
      }
      var timeObj = seq.getPlayerPosition();
      var vTrackIdx = seq.videoTracks.numTracks > 1 ? 1 : 0;
      var aTrackIdx = 0;
      var inserted = seq.importMGT(filePath, timeObj.ticks, vTrackIdx, aTrackIdx);
      if (!inserted) {
        return ctStringify({ ok: false, code: 'MGT_IMPORT_FAILED', message: 'Premiere Pro could not import the .mogrt onto the timeline.' });
      }
      return ctStringify({
        ok: true,
        action: 'importMGT',
        sequenceName: seq.name,
        trackIndex: vTrackIdx
      });
    }

    if (ext === 'prfpset') {
      return ctStringify({
        ok: false,
        code: 'PRF_DOM_LIMITATION',
        message: 'Adobe Premiere Pro ExtendScript DOM does not expose direct .prfpset application to clips. Import the preset into the Effects panel manually or use the reveal-in-folder action.'
      });
    }

    return ctStringify({
      ok: false,
      code: 'UNSUPPORTED_FORMAT',
      message: 'Format .' + ext + ' is not supported for direct Premiere Pro timeline application.'
    });
  } catch (err) {
    return ctStringify({ ok: false, code: 'PPRO_APPLY_FAILED', message: String(err) });
  }
}

function ctPProImportAudio(filePath, addToTimeline) {
  try {
    var f = new File(filePath);
    if (!f.exists) {
      return ctStringify({ ok: false, code: 'FILE_NOT_FOUND', message: 'Audio file not found: ' + filePath });
    }
    var beforeCount = app.project.rootItem.children.numItems;
    var okImport = app.project.importFiles([filePath], true, app.project.getInsertionBin(), false);
    if (!okImport) {
      return ctStringify({ ok: false, code: 'IMPORT_FAILED', message: 'Premiere Pro failed to import audio file.' });
    }
    var importedItem = null;
    var bin = app.project.getInsertionBin();
    for (var i = bin.children.numItems - 1; i >= 0; i--) {
      var child = bin.children[i];
      if (child.getMediaPath && child.getMediaPath() === filePath) {
        importedItem = child;
        break;
      }
    }
    var added = false;
    var seqName = null;
    if (addToTimeline && importedItem && app.project.activeSequence) {
      var seq = app.project.activeSequence;
      seqName = seq.name;
      var targetTrack = seq.audioTracks.numTracks > 0 ? seq.audioTracks[0] : null;
      if (targetTrack) {
        targetTrack.overwriteClip(importedItem, seq.getPlayerPosition());
        added = true;
      }
    }
    return ctStringify({
      ok: true,
      action: added ? 'importAndOverwriteClip' : 'importToProject',
      itemName: importedItem ? importedItem.name : f.name,
      addedToTimeline: added,
      sequenceName: seqName,
      childrenDelta: app.project.rootItem.children.numItems - beforeCount
    });
  } catch (err) {
    return ctStringify({ ok: false, code: 'PPRO_AUDIO_FAILED', message: String(err) });
  }
}
