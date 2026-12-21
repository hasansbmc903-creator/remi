; Before uninstalling, Remi's pet asks (sadly) whether you really want to go.
; Remi.exe --goodbye exits with 2 for "Keep Remi"; anything else carries on with the uninstall,
; so a missing or broken app can never block it. Updates run the old uninstaller with /S and
; --updated, and those skip the question.
!macro customUnInit
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "--updated" $R1
  ${If} ${Errors}
  ${AndIfNot} ${Silent}
  ${AndIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --goodbye' $R2
    ${If} $R2 == "2"
      Quit
    ${EndIf}
  ${EndIf}
!macroend
