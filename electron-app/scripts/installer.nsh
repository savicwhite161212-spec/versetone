!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Versetone'a hos geldin"
  !define MUI_WELCOMEPAGE_TEXT "Versetone'u bilgisayarina kurarak topluluguna katilabilirsin.$\r$\n$\r$\nMevcut kurulumun varsa uygulama onun uzerine guncellenecektir."
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customFinishPage
  !define MUI_FINISHPAGE_TITLE "Versetone hazir"
  !define MUI_FINISHPAGE_TEXT "Kurulum tamamlandi. Topluluguna donmeye hazirsin."
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd
  !insertmacro MUI_PAGE_FINISH
!macroend
