; The language list at the start, and a note of the choice so the app opens in the same language.
!define MUI_LANGDLL_WINDOWTITLE "Lumi"
!define MUI_LANGDLL_INFO "Válassz nyelvet  |  Choose a language  |  Sprache wählen"
!define MUI_LANGDLL_ALWAYSSHOW
!macro customInstall
  ${ifNot} ${Silent}
    FileOpen $0 "$INSTDIR\language.txt" w
    FileWrite $0 "$LANGUAGE"
    FileClose $0
  ${endIf}
!macroend
