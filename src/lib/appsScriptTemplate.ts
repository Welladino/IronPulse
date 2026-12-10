export const APPS_SCRIPT_CODE = `// IronPulse — Google Sheets Database Bridge (Multi-Profile & 12-Week Quarter Plan)
// Paste this into Extensions -> Apps Script in your Google Sheet,
// then Deploy -> New deployment -> Web app (Execute as: Me, Access: Anyone).

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'pull';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      if (ss.getName() === 'Untitled spreadsheet') {
        ss.rename('IronPulse Gym Tracker');
      }
      return jsonOut({
        ok: true,
        sheetTitle: ss.getName(),
        sheetUrl: ss.getUrl()
      });
    }

    var stateSheet = ss.getSheetByName('AppState');
    if (!stateSheet || stateSheet.getLastRow() < 2) {
      return jsonOut({
        ok: true,
        sheetTitle: ss.getName(),
        profiles: []
      });
    }

    var rows = stateSheet.getRange(2, 1, stateSheet.getLastRow() - 1, 3).getValues();
    var profiles = [];
    for (var i = 0; i < rows.length; i++) {
      var rawJson = rows[i][2];
      if (rawJson) {
        profiles.push(JSON.parse(rawJson));
      }
    }

    return jsonOut({
      ok: true,
      sheetTitle: ss.getName(),
      profiles: profiles
    });
  } catch (err) {
    return jsonOut({ ok: false, error: err.toString() });
  }
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (payload.action === 'ping') {
      if (ss.getName() === 'Untitled spreadsheet') {
        ss.rename('IronPulse Gym Tracker');
      }
      return jsonOut({
        ok: true,
        sheetTitle: ss.getName(),
        sheetUrl: ss.getUrl()
      });
    }

    if (payload.action === 'push') {
      if (ss.getName() === 'Untitled spreadsheet') {
        ss.rename('IronPulse Gym Tracker');
      }
      var profiles = payload.profiles || (payload.profile ? [payload.profile] : []);
      if (!profiles.length) {
        return jsonOut({ ok: false, error: 'Missing profile data' });
      }
      var nowIso = new Date().toISOString();

      // 1. Update AppState (full structured backup per profile)
      var stateSheet = getOrCreateSheet(ss, 'AppState', ['ProfileId', 'UpdatedAt', 'ProfileJSON']);
      clearDataRows(stateSheet);
      var stateRows = profiles.map(function (p) {
        return [p.id, nowIso, JSON.stringify(p)];
      });
      stateSheet.getRange(2, 1, stateRows.length, 3).setValues(stateRows);

      // 2. Update Workouts (clean logbook table)
      var workoutSheet = getOrCreateSheet(ss, 'Workouts', [
        'Profile', 'Date', 'Week', 'Workout', 'JointComfort', 'DurationMin', 'TotalVolume',
        'Exercise', 'Block', 'PrimaryMuscles', 'SetNumber', 'Weight', 'Unit', 'Reps', 'RPE', 'Completed'
      ]);
      clearDataRows(workoutSheet);
      var workoutRows = [];
      profiles.forEach(function (p) {
        (p.workoutHistory || []).forEach(function (w) {
          var dateStr = (w.date || '').slice(0, 10);
          (w.exercises || []).forEach(function (ex) {
            (ex.sets || []).forEach(function (s, idx) {
              workoutRows.push([
                p.name,
                dateStr,
                w.weekNumber || 1,
                w.dayName,
                w.jointComfort || 'Pain-Free',
                w.durationMinutes || 0,
                w.totalVolume || 0,
                ex.exerciseName,
                ex.block || 'Compound',
                (ex.primaryMuscles || []).join(', '),
                idx + 1,
                s.weight,
                p.unit || 'kg',
                s.reps,
                s.rpe || '',
                s.completed ? 'TRUE' : 'FALSE'
              ]);
            });
          });
        });
      });
      if (workoutRows.length > 0) {
        workoutSheet.getRange(2, 1, workoutRows.length, 16).setValues(workoutRows);
      }

      // 3. Update Routines
      var routineSheet = getOrCreateSheet(ss, 'Routines', [
        'Profile', 'DayName', 'Focus', 'Block', 'Exercise', 'TargetSets', 'TargetReps', 'SetRestSec', 'NextExRestSec', 'Notes'
      ]);
      clearDataRows(routineSheet);
      var routineRows = [];
      profiles.forEach(function (p) {
        (p.routineDays || []).forEach(function (d) {
          (d.exercises || []).forEach(function (ex) {
            routineRows.push([
              p.name,
              d.dayName,
              d.focus,
              ex.block || 'Compound',
              ex.exerciseName,
              ex.targetSets,
              ex.targetReps,
              ex.restSeconds,
              ex.transitionRestSeconds || 90,
              ex.notes || ''
            ]);
          });
        });
      });
      if (routineRows.length > 0) {
        routineSheet.getRange(2, 1, routineRows.length, 10).setValues(routineRows);
      }

      // 4. Update Quarter_Plan
      var quarterSheet = getOrCreateSheet(ss, 'Quarter_Plan', [
        'Profile', 'QuarterTitle', 'CurrentWeek', 'PhaseName', 'Weeks', 'Focus', 'IntensityGuidance'
      ]);
      clearDataRows(quarterSheet);
      var quarterRows = [];
      profiles.forEach(function (p) {
        var qp = p.quarterPlan || {};
        (qp.phases || []).forEach(function (ph) {
          quarterRows.push([
            p.name,
            qp.title || '12-Week Quarter',
            qp.currentWeek || 1,
            ph.name,
            'W' + ph.startWeek + '-W' + ph.endWeek,
            ph.focus,
            ph.intensityGuidance
          ]);
        });
      });
      if (quarterRows.length > 0) {
        quarterSheet.getRange(2, 1, quarterRows.length, 7).setValues(quarterRows);
      }

      // 5. Update Injuries_Gear
      var gearSheet = getOrCreateSheet(ss, 'Injuries_Gear', [
        'Profile', 'Age', 'Experience', 'Goals', 'Unit', 'Equipment', 'ActiveInjuries'
      ]);
      clearDataRows(gearSheet);
      var gearRows = profiles.map(function (p) {
        var activeInj = (p.injuries || [])
          .filter(function (i) { return i.active; })
          .map(function (i) { return i.area + ' (' + i.severity + '): ' + i.notes; })
          .join(' | ');
        return [
          p.name,
          p.age || 30,
          p.experienceLevel || 'Intermediate',
          (p.goals || []).join(', '),
          p.unit,
          (p.equipment || []).join(', '),
          activeInj || 'None'
        ];
      });
      gearSheet.getRange(2, 1, gearRows.length, 7).setValues(gearRows);

      return jsonOut({
        ok: true,
        sheetTitle: ss.getName(),
        syncedAt: nowIso,
        workoutRows: workoutRows.length
      });
    }

    return jsonOut({ ok: false, error: 'Unsupported action' });
  } catch (err) {
    return jsonOut({ ok: false, error: err.toString() });
  }
}

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0 || sheet.getLastColumn() !== headers.length) {
    sheet.clear();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function clearDataRows(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).clearContent();
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
