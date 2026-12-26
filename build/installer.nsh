; The language list at the start, and a note of the choice so the app opens in the same language.
; The packager also keeps a copy of every installer, 117 MB that Lumi never uses; the second one is from its first name.
!define MUI_LANGDLL_WINDOWTITLE "Lumi"
!define MUI_LANGDLL_INFO "Válassz nyelvet  |  Choose a language  |  Sprache wählen"
!define MUI_LANGDLL_ALWAYSSHOW
!macro customInstall
  ${ifNot} ${Silent}
    FileOpen $0 "$INSTDIR\language.txt" w
    FileWrite $0 "$LANGUAGE"
    FileClose $0
  ${endIf}
  Delete "$LOCALAPPDATA\${APP_INSTALLER_STORE_FILE}"
  RMDir "$LOCALAPPDATA\${APP_PACKAGE_NAME}-updater"
  Delete "$LOCALAPPDATA\pinknight-planner-updater\installer.exe"
  RMDir "$LOCALAPPDATA\pinknight-planner-updater"
!macroend
