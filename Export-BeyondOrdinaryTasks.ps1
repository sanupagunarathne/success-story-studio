[CmdletBinding()]
param([switch]$EnableDailyProduction)
$ErrorActionPreference='Stop'
# Export only. No task is registered or enabled by this script.
$target=Join-Path $PSScriptRoot '.cache/beyondordinary/tasks'
New-Item -ItemType Directory -Path $target -Force | Out-Null
$scriptPath=[Security.SecurityElement]::Escape((Join-Path $PSScriptRoot 'Start-BeyondOrdinary.ps1'))
$dailyArgument=if($EnableDailyProduction){' -EnableDailyProduction'}else{''}
$user=[Security.SecurityElement]::Escape([Security.Principal.WindowsIdentity]::GetCurrent().Name)
$zone=[TimeZoneInfo]::FindSystemTimeZoneById('Sri Lanka Standard Time')
$tomorrow=[TimeZoneInfo]::ConvertTimeFromUtc([DateTime]::UtcNow,$zone).Date.AddDays(1).AddHours(8).AddMinutes(55).ToString('yyyy-MM-ddTHH:mm:ss')+'+05:30'
$triggers=@"
<LogonTrigger><Enabled>true</Enabled><UserId>$user</UserId><Delay>PT1M</Delay></LogonTrigger>
<CalendarTrigger><StartBoundary>$tomorrow</StartBoundary><Enabled>true</Enabled><ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay></CalendarTrigger>
"@
$xml=@"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
<RegistrationInfo><Description>BeyondOrdinary service readiness only. Enable only after owner acceptance. Daily production and publishing have separate disabled gates.</Description></RegistrationInfo>
<Triggers>$triggers</Triggers>
<Principals><Principal id="Owner"><UserId>$user</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
<Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries><StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><StartWhenAvailable>true</StartWhenAvailable><WakeToRun>true</WakeToRun><Enabled>false</Enabled><ExecutionTimeLimit>PT10M</ExecutionTimeLimit><RestartOnFailure><Interval>PT5M</Interval><Count>2</Count></RestartOnFailure></Settings>
<Actions Context="Owner"><Exec><Command>powershell.exe</Command><Arguments>-NoProfile -ExecutionPolicy RemoteSigned -File &quot;$scriptPath&quot;$dailyArgument</Arguments><WorkingDirectory>$([Security.SecurityElement]::Escape($PSScriptRoot))</WorkingDirectory></Exec></Actions>
</Task>
"@
$file=Join-Path $target 'BeyondOrdinary-Readiness.xml'
$xml | Set-Content -LiteralPath $file -Encoding Unicode
Write-Output "Prepared disabled Task Scheduler XML: $file. Nothing registered or enabled."
