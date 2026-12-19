!ifndef BUILD_UNINSTALLER
  !include nsDialogs.nsh
  Var VWelcomeTitle
  Var VWelcomeCopy
  Var VWelcomeUpdate
  Var VFinishTitle
  Var VFinishCopy
  Var VLaunchCheck
  Var VTitleFont
  Var VBodyFont
  Var VSidebarImage
  Var VSidebarBitmap
!endif

!macro customWelcomePage
  !define MUI_BGCOLOR "0B1019"
  !define MUI_TEXTCOLOR "EEF2FF"
  !define MUI_INSTFILESPAGE_HEADER_TEXT "Versetone hazırlanıyor"
  !define MUI_INSTFILESPAGE_HEADER_SUBTEXT "Uygulama güvenle kuruluyor. Bu pencereyi açık bırak."

  Function VersetoneLoadInstallerSidebar
    InitPluginsDir
    File "/oname=$PLUGINSDIR\versetone-installer-sidebar.bmp" "${BUILD_RESOURCES_DIR}\installer-sidebar.bmp"
  FunctionEnd

  Page custom VersetoneWelcomePage

  Function VersetoneWelcomePage
    !insertmacro MUI_HEADER_TEXT "Versetone'a hoş geldin" "Sohbet, müzik ve topluluk tek bir yerde."
    Call VersetoneLoadInstallerSidebar
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}
    SetCtlColors $0 "EAF0FF" "0B1019"
    ${NSD_CreateBitmap} 0u 0u 109u 193u ""
    Pop $VSidebarImage
    ${NSD_SetImage} $VSidebarImage "$PLUGINSDIR\versetone-installer-sidebar.bmp" $VSidebarBitmap
    ${NSD_CreateLabel} 120u 26u 165u 32u "Kendi ritmine hoş geldin"
    Pop $VWelcomeTitle
    CreateFont $VTitleFont "Segoe UI" 16 700
    SendMessage $VWelcomeTitle ${WM_SETFONT} $VTitleFont 1
    SetCtlColors $VWelcomeTitle "F4F6FF" "0B1019"
    ${NSD_CreateLabel} 120u 66u 165u 42u "Versetone; sohbetlerini, müziğini ve topluluğunu tek bir yerde buluşturur."
    Pop $VWelcomeCopy
    CreateFont $VBodyFont "Segoe UI" 9 400
    SendMessage $VWelcomeCopy ${WM_SETFONT} $VBodyFont 1
    SetCtlColors $VWelcomeCopy "B8C2D8" "0B1019"
    ${NSD_CreateLabel} 120u 124u 165u 42u "MEVCUT UYGULAMANIN ÜZERİNE GÜNCELLENİR$\r$\nHesabın ve uygulama verilerin korunur."
    Pop $VWelcomeUpdate
    SendMessage $VWelcomeUpdate ${WM_SETFONT} $VBodyFont 1
    SetCtlColors $VWelcomeUpdate "91E8CD" "111B25"
    GetDlgItem $1 $HWNDPARENT 1
    SendMessage $1 ${WM_SETTEXT} 0 "STR:Kuruluma Başla"
    nsDialogs::Show
  FunctionEnd
!macroend

!macro customFinishPage
  Page custom VersetoneFinishPage VersetoneFinishLeave

  Function VersetoneFinishPage
    !insertmacro MUI_HEADER_TEXT "Kurulum tamamlandı" "Versetone kullanıma hazır."
    Call VersetoneLoadInstallerSidebar
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}
    SetCtlColors $0 "EAF0FF" "0B1019"
    ${NSD_CreateBitmap} 0u 0u 109u 193u ""
    Pop $VSidebarImage
    ${NSD_SetImage} $VSidebarImage "$PLUGINSDIR\versetone-installer-sidebar.bmp" $VSidebarBitmap
    ${NSD_CreateLabel} 120u 26u 165u 32u "Her şey hazır"
    Pop $VFinishTitle
    CreateFont $VTitleFont "Segoe UI" 16 700
    SendMessage $VFinishTitle ${WM_SETFONT} $VTitleFont 1
    SetCtlColors $VFinishTitle "F4F6FF" "0B1019"
    ${NSD_CreateLabel} 120u 66u 165u 48u "Versetone başarıyla kuruldu. Sohbetlerine, müziğine ve topluluğuna kaldığın yerden devam edebilirsin."
    Pop $VFinishCopy
    CreateFont $VBodyFont "Segoe UI" 9 400
    SendMessage $VFinishCopy ${WM_SETFONT} $VBodyFont 1
    SetCtlColors $VFinishCopy "B8C2D8" "0B1019"
    ${NSD_CreateCheckbox} 120u 132u 165u 20u "Versetone'u şimdi aç"
    Pop $VLaunchCheck
    SendMessage $VLaunchCheck ${BM_SETCHECK} ${BST_CHECKED} 0
    SetCtlColors $VLaunchCheck "EAF0FF" "0B1019"
    GetDlgItem $1 $HWNDPARENT 1
    SendMessage $1 ${WM_SETTEXT} 0 "STR:Bitti"
    nsDialogs::Show
  FunctionEnd

  Function VersetoneFinishLeave
    SendMessage $VLaunchCheck ${BM_GETCHECK} 0 0 $0
    ${If} $0 == ${BST_CHECKED}
      Call StartApp
    ${EndIf}
  FunctionEnd

  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd
!macroend
