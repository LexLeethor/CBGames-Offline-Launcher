"use strict";

const importZipButton = document.getElementById("importZip");
const replaceZipSelectedButton = document.getElementById("replaceZipSelected");
const openOpsModalButton = document.getElementById("openOpsModal");
const openHowToModalButton = document.getElementById("openHowToModal");
const restartTutorialButton = document.getElementById("restartTutorial");
const opsModal = document.getElementById("opsModal");
const closeOpsModalButton = document.getElementById("closeOpsModal");
const howToModal = document.getElementById("howToModal");
const closeHowToModalButton = document.getElementById("closeHowToModal");
const launchButton = document.getElementById("launch");
const deleteGameButton = document.getElementById("deleteGame");
const gameSelect = document.getElementById("gameSelect");
const gameSearch = document.getElementById("gameSearch");
const gamesGrid = document.getElementById("gamesGrid");
const emptyLibrary = document.getElementById("emptyLibrary");
const entrySelect = document.getElementById("entryFile");
const zipInput = document.getElementById("zipInput");
const replaceZipInput = document.getElementById("replaceZipInput");
const bundleInput = document.getElementById("bundleInput");
const exportAllGamesButton = document.getElementById("exportAllGames");
const importBundleButton = document.getElementById("importBundle");
const networkHostUrlInput = document.getElementById("networkHostUrl");
const networkLoadManifestButton = document.getElementById("networkLoadManifest");
const networkTransferStatus = document.getElementById("networkTransferStatus");
const networkTransferList = document.getElementById("networkTransferList");
const networkImportSelectedButton = document.getElementById("networkImportSelected");
const networkUploadCodeInput = document.getElementById("networkUploadCode");
const networkUploadToHostButton = document.getElementById("networkUploadToHost");
const importGithubButton = document.getElementById("importGithub");
const checkGithubUpdateButton = document.getElementById("checkGithubUpdate");
const updateScanStatus = document.getElementById("updateScanStatus");
const exportSelectedGameButton = document.getElementById("exportSelectedGame");
const exportErrorLogsButton = document.getElementById("exportErrorLogs");
const workProgress = document.getElementById("workProgress");
const workProgressCircle = document.getElementById("workProgressCircle");
const workProgressValue = document.getElementById("workProgressValue");
const workProgressLabel = document.getElementById("workProgressLabel");
const dragDropOverlay = document.getElementById("dragDropOverlay");
const dragDropOverlayText = document.getElementById("dragDropOverlayText");
const genericChoiceModal = document.getElementById("genericChoiceModal");
const genericChoiceTitle = document.getElementById("genericChoiceTitle");
const genericChoiceMessage = document.getElementById("genericChoiceMessage");
const genericChoiceOptionAButton = document.getElementById("genericChoiceOptionA");
const genericChoiceOptionBButton = document.getElementById("genericChoiceOptionB");
const genericChoiceCancelButton = document.getElementById("genericChoiceCancel");
const deleteGameModal = document.getElementById("deleteGameModal");
const deleteGameTitle = document.getElementById("deleteGameTitle");
const deleteGameMessage = document.getElementById("deleteGameMessage");
const deleteGameDataCheck = document.getElementById("deleteGameDataCheck");
const deleteGameConfirmButton = document.getElementById("deleteGameConfirm");
const deleteGameCancelButton = document.getElementById("deleteGameCancel");
const githubImportModal = document.getElementById("githubImportModal");
const githubImportInput = document.getElementById("githubImportInput");
const githubImportSubmitButton = document.getElementById("githubImportSubmit");
const githubImportCancelButton = document.getElementById("githubImportCancel");
const replaceTargetModal = document.getElementById("replaceTargetModal");
const replaceTargetList = document.getElementById("replaceTargetList");
const replaceTargetChooseButton = document.getElementById("replaceTargetChoose");
const replaceTargetCancelButton = document.getElementById("replaceTargetCancel");
const updatePromptModal = document.getElementById("updatePromptModal");
const updatePromptMessage = document.getElementById("updatePromptMessage");
const updatePromptInstallButton = document.getElementById("updatePromptInstall");
const updatePromptSkipButton = document.getElementById("updatePromptSkip");
const updatePromptStopButton = document.getElementById("updatePromptStop");
const extractorMigrationModal = document.getElementById("extractorMigrationModal");
const extractorMigrationMessage = document.getElementById("extractorMigrationMessage");
const extractorMigrationDontAsk = document.getElementById("extractorMigrationDontAsk");
const extractorMigrationUpdateButton = document.getElementById("extractorMigrationUpdate");
const extractorMigrationSkipButton = document.getElementById("extractorMigrationSkip");
const extractorMigrationCancelButton = document.getElementById("extractorMigrationCancel");
const bundlePreviewModal = document.getElementById("bundlePreviewModal");
const bundlePreviewSummary = document.getElementById("bundlePreviewSummary");
const bundlePreviewList = document.getElementById("bundlePreviewList");
const bundlePreviewPlan = document.getElementById("bundlePreviewPlan");
const bundlePreviewSelectAllButton = document.getElementById("bundlePreviewSelectAll");
const bundlePreviewSelectNoneButton = document.getElementById("bundlePreviewSelectNone");
const bundlePreviewConflictModeButton = document.getElementById("bundlePreviewConflictMode");
const bundlePreviewIndividualModeButton = document.getElementById("bundlePreviewIndividualMode");
const bundlePreviewCancelButton = document.getElementById("bundlePreviewCancel");
const bundlePreviewImportButton = document.getElementById("bundlePreviewImport");
const gameEditImageInput = document.getElementById("gameEditImageInput");
const gameEditModal = document.getElementById("gameEditModal");
const closeGameEditModalButton = document.getElementById("closeGameEditModal");
const gameEditNameInput = document.getElementById("gameEditName");
const uploadGameEditImageButton = document.getElementById("uploadGameEditImage");
const saveGameEditChangesButton = document.getElementById("saveGameEditChanges");
const removeGameEditImageButton = document.getElementById("removeGameEditImage");
const gameEditCropWrap = document.getElementById("gameEditCropWrap");
const gameEditCropImage = document.getElementById("gameEditCropImage");
const gameEditPreviewThumb = document.getElementById("gameEditPreviewThumb");
const gameEditPreviewBadges = document.getElementById("gameEditPreviewBadges");
const gameEditPreviewTitle = document.getElementById("gameEditPreviewTitle");

const gameMeta = document.getElementById("gameMeta");
const selectedSubtext = document.getElementById("selectedSubtext");
const selectedThumb = document.getElementById("selectedThumb");
const selectedPlayButton = document.getElementById("selectedPlayBtn");
const selectedEditButton = document.getElementById("selectedEditBtn");
const selectedDeleteButton = document.getElementById("selectedDeleteBtn");
const selectedWebgl1Toggle = document.getElementById("selectedWebgl1Toggle");
const selectedImported = document.getElementById("selectedImported");
const selectedSize = document.getElementById("selectedSize");
const selectedEntry = document.getElementById("selectedEntry");
const libraryCount = document.getElementById("libraryCount");
const libraryBytes = document.getElementById("libraryBytes");
const quotaUsage = document.getElementById("quotaUsage");
const storageDonut = document.getElementById("storageDonut");
const storageUsedPct = document.getElementById("storageUsedPct");
const liveGameOverlay = document.getElementById("liveGameOverlay");
const liveGameSubtitle = document.getElementById("liveGameSubtitle");
const liveGameDebug = document.getElementById("liveGameDebug");
const liveGameCommandForm = document.getElementById("liveGameCommandForm");
const liveGameCommand = document.getElementById("liveGameCommand");
const liveGameMetrics = document.getElementById("liveGameMetrics");
const liveGameFpsChart = document.getElementById("liveGameFpsChart");
const liveGameFpsOverlayEnabled = document.getElementById("liveGameFpsOverlayEnabled");
const liveGameFpsOverlayOpacity = document.getElementById("liveGameFpsOverlayOpacity");
const liveGameFpsOverlayOpacityValue = document.getElementById("liveGameFpsOverlayOpacityValue");
const liveGameDivider = document.getElementById("liveGameDivider");
const liveGameStatus = document.getElementById("liveGameStatus");
const closeRunningGameButton = document.getElementById("closeRunningGameButton");

const exportSaveDataButton = document.getElementById("exportSaveData");
const importSaveDataButton = document.getElementById("importSaveData");
const saveImportInput = document.getElementById("saveImportInput");
const saveImportModal = document.getElementById("saveImportModal");
const saveImportSummary = document.getElementById("saveImportSummary");
const saveImportList = document.getElementById("saveImportList");
const saveImportCancelButton = document.getElementById("saveImportCancel");
const saveImportConfirmButton = document.getElementById("saveImportConfirm");

const wrongZipTypeModal = document.getElementById("wrongZipTypeModal");
const wrongZipTypeMessage = document.getElementById("wrongZipTypeMessage");
const wrongZipTypeOkButton = document.getElementById("wrongZipTypeOk");

const statusBox = document.getElementById("status");
