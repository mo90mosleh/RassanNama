# Run locally on Windows. Never reads browser profiles, credentials, tokens or customer records.
[CmdletBinding()]
param([string]$BackupRoot,[switch]$Prepare,[switch]$ConfirmNoCloudSync)
$ErrorActionPreference='Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Run this script on the authorized Windows computer.' }
$tools=@{}
foreach($name in @('psql','pg_dump','pg_restore','pg_ctl','initdb','supabase','node','git','7z','age')) {
 $command=Get-Command $name -ErrorAction SilentlyContinue
 # Report presence only; do not expose personal installation paths or environment contents.
 $tools[$name]=[bool]$command
}
$services=@(Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like '*postgres*'})
$result=[ordered]@{computer='Windows operator computer';tools=$tools;postgresServices=$services.Count;backupPrepared=$false;encryptionVerified=$false;restrictedAclVerified=$false;outsideGit=$false;outsideKnownSync=$false;operatorConfirmedNoSync=[bool]$ConfirmNoCloudSync;customerDataRead=$false}
if(!$Prepare){$result|ConvertTo-Json -Depth 4;return}
if(!$BackupRoot -or !$ConfirmNoCloudSync){throw 'Provide a dedicated local -BackupRoot and -ConfirmNoCloudSync after checking ALL sync applications. No data has been copied.'}
$root=[IO.Path]::GetFullPath($BackupRoot).TrimEnd('\')
if($root -notmatch '^[A-Za-z]:\\[^\\]'){throw 'Choose a dedicated folder on a fixed local encrypted drive, not a drive root or network share.'}
$drive=Get-Volume -DriveLetter $root.Substring(0,1)
if($drive.DriveType -ne 'Fixed' -or $drive.FileSystemType -ne 'NTFS'){throw 'An existing fixed NTFS volume is required.'}
# Do not change encryption settings or install infrastructure. Fail closed if BitLocker cannot be verified.
$bitlocker=Get-BitLockerVolume -MountPoint ($root.Substring(0,2))
if($bitlocker.ProtectionStatus -ne 'On' -or $bitlocker.VolumeStatus -ne 'FullyEncrypted' -or $bitlocker.LockStatus -ne 'Unlocked'){throw 'Existing full-disk encryption and protection must be verified first. No backup created.'}
$result.encryptionVerified=$true
$cursor=$root
while($cursor){
 if(Test-Path -LiteralPath (Join-Path $cursor '.git')){throw 'Backup destination must be outside Git.'}
 if(Test-Path -LiteralPath $cursor){if((Get-Item -LiteralPath $cursor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Reparse/symlink/junction ancestors are not allowed.'}}
 $parent=Split-Path -Parent $cursor;if($parent -eq $cursor){break};$cursor=$parent
}
$result.outsideGit=$true
$syncRoots=@($env:OneDrive,$env:OneDriveConsumer,$env:OneDriveCommercial,(Join-Path $env:USERPROFILE 'Dropbox'),(Join-Path $env:USERPROFILE 'Google Drive'),(Join-Path $env:USERPROFILE 'Box')) | Where-Object {$_}
foreach($sync in $syncRoots){$sync=[IO.Path]::GetFullPath($sync).TrimEnd('\');if($root.Equals($sync,[StringComparison]::OrdinalIgnoreCase) -or $root.StartsWith($sync+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Destination is in a known synchronized folder.'}}
$result.outsideKnownSync=$true
if(Test-Path -LiteralPath $root){throw 'Use a NEW empty dedicated folder; existing permissions/data will not be overwritten.'}
$null=New-Item -ItemType Directory -Path $root
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
$system=New-Object Security.Principal.SecurityIdentifier('S-1-5-18')
$acl=New-Object Security.AccessControl.DirectorySecurity
$acl.SetOwner($sid);$acl.SetAccessRuleProtection($true,$false)
foreach($principal in @($sid,$system)){$acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($principal,'FullControl','ContainerInherit,ObjectInherit','None','Allow')))}
Set-Acl -LiteralPath $root -AclObject $acl
$verified=Get-Acl -LiteralPath $root
$rules=@($verified.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]))
if(!$verified.AreAccessRulesProtected -or $rules.Count -ne 2 -or @($rules | Where-Object {$_.IdentityReference -ne $sid -and $_.IdentityReference -ne $system}).Count){throw 'ACL verification failed. Do not save customer data.'}
# Synthetic write/read probe only; no customer data or credential reads.
$probe=Join-Path $root 'synthetic-write-probe.txt'
[IO.File]::WriteAllText($probe,'synthetic-local-verification')
if([IO.File]::ReadAllText($probe) -ne 'synthetic-local-verification'){throw 'Local write/read probe failed.'}
Remove-Item -LiteralPath $probe
$result.restrictedAclVerified=$true;$result.backupPrepared=$true
$result|ConvertTo-Json -Depth 4
