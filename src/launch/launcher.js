"use strict";
function requestToObjectUrl(rawValue, baseHref) {
    const raw = String(rawValue);
    const resolvedBase = normalizeResolverBase(baseHref);
    const path =
      resolveToPath(raw, resolvedBase) ||
      resolveMediaSchemePath(raw) ||
      resolveFileSchemePath(raw);
    if (!path) {
      return null;
    }

    const directCandidates = buildAssetFallbackCandidates(path);
    for (const candidate of directCandidates) {
      const mapped = state.objectUrls.get(candidate);
      if (mapped) {
        return mapped;
      }
    }

    // Some bundles include an extra top-level folder (e.g. "Turbowarp/...").
    // If direct lookup misses, progressively strip leading segments and retry.
    const pathParts = path.split("/").filter(Boolean);
    if (pathParts.length > 1) {
      for (let i = 1; i < pathParts.length; i += 1) {
        const trimmedPath = pathParts.slice(i).join("/");
        const trimmedCandidates = buildAssetFallbackCandidates(trimmedPath);
        for (const trimmedCandidate of trimmedCandidates) {
          const mapped = state.objectUrls.get(trimmedCandidate);
          if (mapped) {
            return mapped;
          }
        }
      }
    }

    const trimmed = raw.trim();
    const isRootLike =
      trimmed.startsWith("/") ||
      trimmed.startsWith(VFS_ORIGIN) ||
      trimmed.startsWith(VFS_ORIGIN_URL + "/");
    if (!isRootLike) {
      return null;
    }

    let probeDir = "";
    const basePath = resolveToPath(resolvedBase, VFS_ORIGIN);
    if (basePath) {
      probeDir = dirnamePath(basePath);
    } else if (state.activeEntryPath) {
      probeDir = dirnamePath(state.activeEntryPath);
    }

    while (probeDir) {
      const candidate = normalizePath(probeDir + "/" + path);
      const nestedCandidates = buildAssetFallbackCandidates(candidate);
      for (const nestedCandidate of nestedCandidates) {
        const mapped = state.objectUrls.get(nestedCandidate);
        if (mapped) {
          return mapped;
        }
      }
      probeDir = dirnamePath(probeDir);
    }
    return null;
  }

  // Expose the resolver for the player window bridge.
  window.__loaderResolve = requestToObjectUrl;

const CURRENT_EXTRACTOR_VERSION = 9;

function bytesEqual(a, b) {
    if (a === b) {
      return true;
    }
    if (!a || !b || a.byteLength !== b.byteLength) {
      return false;
    }
    for (let i = 0; i < a.byteLength; i += 1) {
      if (a[i] !== b[i]) {
        return false;
      }
    }
    return true;
  }

function transformationsEqual(a, b) {
    const left = Array.isArray(a) && a.length ? a : undefined;
    const right = Array.isArray(b) && b.length ? b : undefined;
    return JSON.stringify(left || null) === JSON.stringify(right || null);
  }

function getGameExtractorVersion(game) {
    const rawVersion = Number(game && game.extractorVersion);
    return Number.isFinite(rawVersion) && rawVersion > 0 ? rawVersion : 1;
  }

async function migrateStoredGameToCurrentExtractor(game, fromVersion) {
    const analysis = await analyzeStoredGameMigration(game);
    return applyStoredGameMigrationPlan(game, fromVersion, analysis);
  }

async function analyzeStoredGameMigration(game) {
    const files = await getAllFilesForGame(game.id);
    if (!files.length) {
      return {
        files,
        updates: [],
        paths: [],
        filesChanged: 0,
        filesChecked: 0,
        totalBytes: 0
      };
    }

    const brotliDecodedPaths = buildBrotliDecodedPathSetFromRecords(files);
    const brotliReplacementMap = buildBrotliReplacementMap(brotliDecodedPaths);
    const paths = files.map((file) => normalizePath(file.path || "")).filter(Boolean);
    const entries = [];
    for (const file of files) {
      const rawBytes = new Uint8Array(await file.blob.arrayBuffer());
      const sourceBytes = reverseFileTransformations(rawBytes, file.transformations);
      const transformed = applyCurrentExtractorTransformations(file.path, sourceBytes, {
        brotliDecodedPaths,
        brotliReplacementMap
      });
      entries.push({
        path: file.path,
        bytes: transformed.bytes,
        transformations: transformed.transformations,
        file
      });
    }

    await applyPreLaunchTransformations(entries);

    const updates = [];
    let totalBytes = 0;

    for (const entry of entries) {
      const file = entry.file;
      const rawBytes = new Uint8Array(await file.blob.arrayBuffer());
      const nextBytes = entry.bytes;
      const type = file.type || mimeFromPath(file.path);
      const blob = new Blob([nextBytes], { type });
      totalBytes += blob.size;

      const bytesChanged = !bytesEqual(rawBytes, nextBytes);
      const metadataChanged = !transformationsEqual(file.transformations, entry.transformations);
      if (!bytesChanged && !metadataChanged && Number(file.size) === blob.size && file.type === blob.type) {
        continue;
      }

      updates.push({
        file,
        blob,
        transformations: entry.transformations,
        contentChanged: bytesChanged
      });
    }

    return {
      files,
      updates,
      paths,
      filesChanged: updates.length,
      contentFilesChanged: updates.filter((update) => update.contentChanged).length,
      filesChecked: files.length,
      totalBytes
    };
  }

async function applyStoredGameMigrationPlan(game, fromVersion, analysis) {
    const plan = analysis || await analyzeStoredGameMigration(game);
    for (const update of plan.updates) {
      const file = update.file;
      await putFileRecord({
        ...file,
        size: update.blob.size,
        type: update.blob.type,
        blob: update.blob,
        transformations: update.transformations
      });
    }

    const htmlEntries = plan.paths.filter((path) => /\.html?$/i.test(path)).sort((a, b) => a.localeCompare(b));
    game.extractorVersion = CURRENT_EXTRACTOR_VERSION;
    game.fileCount = plan.files.length;
    game.totalBytes = plan.totalBytes;
    game.htmlEntries = htmlEntries;
    game.entryPath = chooseBestEntryPath(htmlEntries, game.entryPath || "");
    game.unityDetected = Boolean(game.unityDetected) || detectUnityByPaths(plan.paths);
    game.godotDetected = Boolean(game.godotDetected) || detectGodotByPaths(plan.paths);
    game.flashDetected = typeof game.flashDetected === "boolean"
      ? game.flashDetected
      : detectFlashByPaths(plan.paths);
    game.migratedAt = Date.now();
    game.migratedFromExtractorVersion = fromVersion;

    await putGame(game);
    state.gamesById.set(game.id, game);
    updateSelectedGameInfo(game);
    return {
      filesChanged: plan.filesChanged,
      contentFilesChanged: plan.contentFilesChanged,
      filesChecked: plan.filesChecked,
      totalBytes: plan.totalBytes
    };
  }

async function checkAndMigrateGameIfNeeded(game) {
    if (!game) {
      return false;
    }
    const fromVersion = getGameExtractorVersion(game);
    if (typeof game.extractorVersion === "undefined") {
      log(`Game "${game.name}" has no extractor version; treating it as extractor v${fromVersion}.`);
    }
    if (fromVersion >= CURRENT_EXTRACTOR_VERSION) {
      return false;
    }
    
    log(`Game "${game.name}" was imported with extractor v${fromVersion}, current is v${CURRENT_EXTRACTOR_VERSION}.`);
    log("Checking whether stored files need a compatibility update...");
    try {
      const analysis = await analyzeStoredGameMigration(game);
      if (!analysis.filesChanged && !DEBUG_MODE) {
        const result = await applyStoredGameMigrationPlan(game, fromVersion, analysis);
        log(`No file changes needed for "${game.name}". Marked as extractor v${CURRENT_EXTRACTOR_VERSION}.`);
        return result;
      }

      const autoMigrate = Boolean(await getSetting(SETTING_AUTO_MIGRATE_EXTRACTOR));
      let decision = { action: "update", dontAsk: false };
      if (!autoMigrate) {
        decision = await askExtractorMigrationDecision(game, analysis, fromVersion, CURRENT_EXTRACTOR_VERSION);
      }
      if (!decision || decision.action === "cancel") {
        log(`Compatibility update canceled for "${game.name}".`);
        return "cancel";
      }
      if (decision.action === "skip") {
        log(`Launching "${game.name}" without compatibility update.`);
        return false;
      }
      if (decision.dontAsk) {
        await putSetting(SETTING_AUTO_MIGRATE_EXTRACTOR, true);
        log("Future extractor compatibility updates will run automatically.");
      }
      log("Re-processing stored files with the current extractor...");
      const result = await applyStoredGameMigrationPlan(game, fromVersion, analysis);
      log(
        `Migration complete for "${game.name}": ` +
        `${result.filesChanged}/${result.filesChecked} files updated, ` +
        `${formatBytes(result.totalBytes)} stored.`
      );
      return result;
    } catch (error) {
      console.error(error);
      log(
        `Migration failed for "${game.name}": ` +
        (error.message || String(error)) +
        ". Launching with existing stored files.",
        "error"
      );
      return false;
    }
  }

// Set just before a refresh relaunch, so the game that is running is restarted even when the
// launcher's selection has moved on to another entry in the library.
let pendingReloadLaunch = null;

async function launchSelectedGame() {
    const reloadLaunch = pendingReloadLaunch;
    pendingReloadLaunch = null;
    const gameId = reloadLaunch && reloadLaunch.gameId ? reloadLaunch.gameId : state.selectedGameId;
    const game = gameId ? state.gamesById.get(gameId) : null;
    if (!game) {
      log("Choose a saved game first.", "error");
      return;
    }

    const migrationResult = await checkAndMigrateGameIfNeeded(game);
    if (migrationResult === "cancel") {
      return;
    }

    const chosenEntry = reloadLaunch && reloadLaunch.entryPath
      ? reloadLaunch.entryPath
      : (entrySelect.value || game.entryPath || chooseBestEntryPath(game.htmlEntries || [], ""));
    if (!chosenEntry) {
      log("No startup HTML file was found for this game.", "error");
      return;
    }

    launchButton.disabled = true;
    deleteGameButton.disabled = true;

    try {
      setWorkProgress("Loading game data", 0, 4);
      log("Loading \"" + game.name + "\" from IndexedDB...");
      if (!canAccessPlayerWindow(state.playerWindow)) {
        state.playerWindow = openPlayerWindow();
      }
      if (!state.playerWindow) {
        throw new Error("Popup blocked. Allow popups for this file page.");
      }
      showPlayerLoadingScreen(state.playerWindow, game.name);

      const files = await getAllFilesForGame(game.id);
      setWorkProgress("Preparing game assets", 1, 4);
      if (!files.length) {
        throw new Error("No files were found for this game in IndexedDB.");
      }

      await buildObjectUrlCacheFromRecords(
        files,
        state.playerWindow,
        game.extractorVersion,
        game.forceWebgl1 === true
      );
      await patchDynamicImports(game.extractorVersion);
      setWorkProgress("Preparing game assets", 2, 4);
      state.activeEntryPath = chosenEntry;

      const fileMap = new Map(files.map((record) => [record.path, record]));
      let entryPath = chosenEntry;
      let entryRecord = fileMap.get(entryPath);

      if (!entryRecord) {
        const htmlEntries = files
          .map((record) => record.path)
          .filter((path) => /\.html?$/i.test(path));
        entryPath = chooseBestEntryPath(htmlEntries, game.entryPath || "");
        entryRecord = fileMap.get(entryPath);
      }

      if (!entryRecord) {
        throw new Error("Startup file is missing from saved data.");
      }

      const htmlText = await entryRecord.blob.text();
      await buildStaticModuleImportMap();
      if (typeof syncAllGameSaveAliases === "function") {
        await syncAllGameSaveAliases({ migrateIdbfs: true, persistGames: true });
      }
      const saveAlias = typeof getGameSaveAlias === "function"
        ? getGameSaveAlias(game)
        : (game.name || game.zipName || game.id || "game");
      // Godot and engines with no known save layout get a per-game IndexedDB namespace, so two
      // games can never write into the same database. It is stored on the record on first launch:
      // renaming the game later leaves the namespace alone, which keeps existing saves addressable.
      let idbNamespace = "";
      const hasKnownSaveLayout = Boolean(game.unityDetected) || Boolean(game.flashDetected);
      if (!hasKnownSaveLayout && typeof ensureGameIdbNamespace === "function") {
        try {
          const hadNamespace = typeof game.idbNamespace === "string" && Boolean(game.idbNamespace);
          idbNamespace = ensureGameIdbNamespace(game) || "";
          if (idbNamespace) {
            const migration = typeof migrateLegacyGodotIdbIntoGame === "function"
              ? await migrateLegacyGodotIdbIntoGame(game)
              : null;
            if (migration && migration.migrated && migration.migrated.length) {
              log("Carried existing browser storage into " + idbNamespace + ".");
            }
            if ((!hadNamespace || migration) && typeof putGame === "function") {
              await putGame(game);
              state.gamesById.set(game.id, game);
            }
          }
        } catch (error) {
          console.warn("Could not prepare an IndexedDB namespace for this game", error);
          idbNamespace = "";
        }
      }
      const rewrittenHtml = rewriteDocumentHtml(htmlText, entryPath, {
        gameId: game.id,
        gameName: game.name || "",
        zipName: game.zipName || "",
        saveAlias,
        entryPath,
        thumbnailDataUrl: typeof game.thumbnailDataUrl === "string" ? game.thumbnailDataUrl : "",
        forceWebgl1: game.forceWebgl1 === true,
        idbNamespace
      });
      setWorkProgress("Opening player window", 3, 4);

      if (!canAccessPlayerWindow(state.playerWindow)) {
        state.playerWindow = openPlayerWindow();
      }
      if (!state.playerWindow) {
        throw new Error("Could not access the player window. Reopen and launch again.");
      }

      // Remember what is running here: Ctrl+R resets the tab to a fresh about:blank (a navigation
      // is the only way to get a clean global scope) and has to launch this game again.
      state.playerWindow.__cbgamesGameId = game.id;
      state.playerWindow.__cbgamesEntryPath = entryPath;
      state.playerWindow.document.open();
      state.playerWindow.document.write(rewrittenHtml);
      state.playerWindow.document.close();
      state.playerWindow.focus();

      if (game.entryPath !== entryPath) {
        game.entryPath = entryPath;
        state.gamesById.set(game.id, game);
        await putGame(game);
        updateSelectedGameInfo(game);
      }

      setWorkProgress("Launch complete", 4, 4);
      setLiveGameMode(true, game.name || "Game");
      log("Launched: " + game.name + " (" + entryPath + ")");
      if (typeof onTutorialGameLaunched === "function") {
        onTutorialGameLaunched();
      }
    } catch (error) {
      console.error(error);
      log("Launch failed: " + (error.message || String(error)), "error");
    } finally {
      launchButton.disabled = false;
      deleteGameButton.disabled = false;
      setTimeout(clearWorkProgress, 350);
    }
  }

// Ctrl+R / F5 in the player tab. Reloading about:blank would show a blank page, and rewriting the
// written document in place cannot restart the game: the window keeps its global scope, so the
// game's top-level declarations (Preloader, GODOT_CONFIG, ...) are still declared and the second
// write throws. The player opens a replacement window while the keypress still counts as user
// activation, and this launches the same game into it: the ordinary launch path, so the new window
// gets a fresh realm and its own object URLs.
function reloadPlayerWindow(replacementWindow) {
    const previousWindow = state.playerWindow && !state.playerWindow.closed ? state.playerWindow : null;
    const gameId = previousWindow ? String(previousWindow.__cbgamesGameId || "") : "";
    const entryPath = previousWindow ? String(previousWindow.__cbgamesEntryPath || "") : "";
    pendingReloadLaunch = gameId ? { gameId: gameId, entryPath: entryPath } : null;

    if (!replacementWindow || replacementWindow.closed) {
      // Nothing to adopt: keep the running game rather than dropping the window handle.
      pendingReloadLaunch = null;
      log("Could not open a window to restart the game in.", "error");
      return;
    }
    state.playerWindow = replacementWindow;
    try {
      replacementWindow.opener = window;
    } catch (error) {
      // The opener cannot always be reassigned; the launch below works either way.
    }
    if (previousWindow && previousWindow !== state.playerWindow) {
      try {
        previousWindow.close();
      } catch (error) {
        // already closed
      }
    }
    launchSelectedGame();
}

async function deleteSelectedGame() {
    const gameId = state.selectedGameId;
    const game = gameId ? state.gamesById.get(gameId) : null;
    if (!game) {
      log("Choose a saved game to delete.", "error");
      return;
    }

    const decision = await askDeleteGameDecision(game);
    if (!decision || !decision.confirmed) {
      return;
    }

    setActionButtonsDisabled(true);

    try {
      // Close the player first: a running game can keep its databases busy, which blocks their
      // deletion, and nothing is left to watch once the game is gone.
      if (state.playerWindow && !state.playerWindow.closed) {
        state.playerWindow.close();
        state.playerWindow = null;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }

      if (decision.deleteData && typeof deleteGameSaveData === "function") {
        try {
          const removed = await deleteGameSaveData(game);
          const parts = [];
          if (removed.databases.length) {
            parts.push(removed.databases.length + " database" + (removed.databases.length === 1 ? "" : "s"));
          }
          if (removed.unityRecords) {
            parts.push(removed.unityRecords + " saved file" + (removed.unityRecords === 1 ? "" : "s"));
          }
          log(parts.length
            ? "Deleted saved data for " + game.name + ": " + parts.join(", ") + "."
            : "No saved data was found for " + game.name + ".");
        } catch (error) {
          console.warn("Could not delete saved data for", game.name, error);
          log("Game deleted, but its saved data could not be removed.", "error");
        }
      }

      await deleteFilesByGameId(game.id);
      await deleteGameRecord(game.id);
      state.gamesById.delete(game.id);

      if (state.selectedGameId === game.id) {
        state.selectedGameId = null;
      }

      clearObjectUrls();
      state.activeEntryPath = null;
      setLiveGameMode(false, "");

      // Recycling the DB connection helps some browsers update storage estimates
      // sooner after large IndexedDB deletions.
      await reopenDatabaseConnection();
      await putSetting(SETTING_SELECTED_GAME, "");
      await loadLibrary();
      log("Deleted game: " + game.name);
    } catch (error) {
      console.error(error);
      log("Delete failed: " + (error.message || String(error)), "error");
    } finally {
      setActionButtonsDisabled(false);
    }
  }

function revokeSingleObjectUrl(pathOrUrl) {
    if (!pathOrUrl) {
      return false;
    }
    let host = window;
    try {
      if (
        state.objectUrlHost &&
        state.objectUrlHost.URL &&
        typeof state.objectUrlHost.URL.createObjectURL === "function" &&
        typeof state.objectUrlHost.URL.revokeObjectURL === "function"
      ) {
        host = state.objectUrlHost;
      }
    } catch {
      host = window;
    }

    const exactPathMatch = state.objectUrls.get(pathOrUrl);
    const exactUrlMatch = typeof pathOrUrl === "string" && pathOrUrl.startsWith("blob:")
      ? Array.from(state.objectUrls.entries()).find(([, url]) => url === pathOrUrl)
      : null;
    const matchEntry = exactPathMatch
      ? [pathOrUrl, exactPathMatch]
      : exactUrlMatch;

    if (!matchEntry) {
      return false;
    }

    const [path, url] = matchEntry;
    try {
      host.URL.revokeObjectURL(url);
    } catch {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore revocation errors for already-dead URLs
      }
    }
    state.objectUrls.delete(path);
    state.loadedObjectUrls.delete(url);
    return true;
  }

function clearObjectUrls(options = {}) {
    const loadedOnly = Boolean(options.loadedOnly);
    const specificPaths = Array.isArray(options.paths) ? options.paths : [];
    const specificUrls = Array.isArray(options.urls) ? options.urls : [];
    let host = window;
    try {
      if (
        state.objectUrlHost &&
        state.objectUrlHost.URL &&
        typeof state.objectUrlHost.URL.createObjectURL === "function" &&
        typeof state.objectUrlHost.URL.revokeObjectURL === "function"
      ) {
        host = state.objectUrlHost;
      }
    } catch {
      host = window;
    }
    const toDelete = [];
    if (specificPaths.length || specificUrls.length) {
      for (const path of specificPaths) {
        const url = state.objectUrls.get(path);
        if (typeof url === "string") {
          toDelete.push([path, url]);
        }
      }
      for (const url of specificUrls) {
        if (typeof url !== "string") {
          continue;
        }
        const match = Array.from(state.objectUrls.entries()).find(([, mappedUrl]) => mappedUrl === url);
        if (match) {
          toDelete.push(match);
        }
      }
    } else {
      for (const [path, url] of state.objectUrls.entries()) {
        if (loadedOnly && !state.loadedObjectUrls.has(url)) {
          continue;
        }
        toDelete.push([path, url]);
      }
    }
    for (const [, url] of toDelete) {
      try {
        host.URL.revokeObjectURL(url);
      } catch {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore revocation errors for already-dead URLs
        }
      }
    }
    for (const [path] of toDelete) {
      state.objectUrls.delete(path);
      state.loadedObjectUrls.delete(state.objectUrls.get(path));
    }
    if (loadedOnly) {
      state.loadedObjectUrls.clear();
    }
    state.objectUrlHost = window;
  }

  try {
    if (typeof window !== "undefined") {
      window.cbgames = window.cbgames || {};
      window.cbgames.revokeSingleObjectUrl = revokeSingleObjectUrl;
      window.cbgames.clearObjectUrls = clearObjectUrls;
    }
  } catch {
    // ignore window exposure errors
  }

async function persistPlayerError(payload) {
    if (!payload || typeof payload !== "object") {
      return;
    }
    const incomingGameId = typeof payload.gameId === "string" ? payload.gameId : "";
    const resolvedGame = incomingGameId ? state.gamesById.get(incomingGameId) : null;
    const gameId = resolvedGame ? resolvedGame.id : incomingGameId;
    const gameName = resolvedGame
      ? (resolvedGame.name || "")
      : (typeof payload.gameName === "string" ? payload.gameName : "");
    const record = {
      id: makeId(),
      timestamp: Number(payload.timestamp) || Date.now(),
      level: normalizeErrorText(payload.level || "error", 16) || "error",
      kind: normalizeErrorText(payload.kind || "runtime", 80) || "runtime",
      message: normalizeErrorText(payload.message || "Unknown error"),
      source: normalizeErrorText(payload.source || "", 1000),
      lineno: Number(payload.lineno) || 0,
      colno: Number(payload.colno) || 0,
      stack: normalizeErrorText(payload.stack || "", 20000),
      gameId,
      gameName: normalizeErrorText(gameName, 300),
      entryPath: normalizePath(payload.entryPath || "")
    };
    await putErrorLogRecord(record);
    log("[Game Error] " + (record.gameName || record.gameId || "Unknown game") + ": " + record.message, "error");
  }

async function downloadErrorLogs() {
    setActionButtonsDisabled(true);
    try {
      setWorkProgress("Preparing error log export", 0, 0);
      const logs = await getAllErrorLogRecords();
      if (!logs.length) {
        throw new Error("No saved game error logs to export.");
      }
      logs.sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0));
      const payload = {
        format: "cbgames-error-logs-v1",
        exportedAt: Date.now(),
        totalLogs: logs.length,
        logs
      };
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filename = "cbgames-error-logs-" + stamp + ".json";
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
      log("Exported " + logs.length + " error log(s) to " + filename + ".");
    } finally {
      setActionButtonsDisabled(false);
      clearWorkProgress();
    }
  }
