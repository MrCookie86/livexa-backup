$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"

& $adb reverse tcp:8081 tcp:8081

& $adb shell am start -W -a android.intent.action.VIEW -d "exp+livesocial-new://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081"
