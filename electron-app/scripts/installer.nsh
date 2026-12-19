!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Versetone kurulumuna hoş geldin"
  !define MUI_WELCOMEPAGE_TEXT "Versetone'u bilgisayarına kurarak uygulamayı kullanmaya başlayabilirsin.$\r$\n$\r$\nMevcut kurulumun varsa ayarların korunarak güncellenecektir."
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customFinishPage
  !define MUI_FINISHPAGE_TITLE "Versetone kullanıma hazır"
  !define MUI_FINISHPAGE_TEXT "Kurulum tamamlandı. Versetone'u şimdi açıp sohbetlerine dönebilirsin."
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
