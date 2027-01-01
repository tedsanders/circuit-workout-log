# Updates the file list in sw.js so phones pick up a new release.
# Run before every commit that changes the app. -Check only reports.
param([switch]$Check)
$ErrorActionPreference='Stop'
$latin=[Text.Encoding]::GetEncoding(28591)
$sha=[Security.Cryptography.SHA256]::Create()
function Get-Fingerprint([byte[]]$bytes){
 # Skip carriage returns because Git may change line endings.
 $clean=$latin.GetBytes($latin.GetString($bytes).Replace("`r",''))
 -join ($sha.ComputeHash($clean)[0..7]|ForEach-Object{$_.ToString('x2')})
}
$path=Join-Path $PSScriptRoot 'sw.js'
$old=[IO.File]::ReadAllText($path)
$row="(?m)^ '([^']+)':'[0-9a-f]*'"
$names=@([regex]::Matches($old,$row)|ForEach-Object{$_.Groups[1].Value})
if(!$names.Count){throw 'No file list found in sw.js'}

# Every local file the pages load must be in the list.
foreach($page in 'index.html','demo.html'){
 $html=[IO.File]::ReadAllText((Join-Path $PSScriptRoot $page))
 foreach($m in [regex]::Matches($html,'(?:src|href)="([^":?#]+)"')){
  if($names -notcontains $m.Groups[1].Value){throw "Add $($m.Groups[1].Value) to the list in sw.js. $page uses it."}
 }
}
$new=$old
$all=''
foreach($name in $names){
 $print=Get-Fingerprint ([IO.File]::ReadAllBytes((Join-Path $PSScriptRoot $name)))
 $all+="$name $print`n"
 $new=[regex]::Replace($new,"(?m)^ '$([regex]::Escape($name))':'[0-9a-f]*'"," '$name':'$print'")
}
$version=Get-Fingerprint ($latin.GetBytes($all))
$new=[regex]::Replace($new,"(?m)^const version='[0-9a-f]*'","const version='$version'")
if($new -ceq $old){"Offline files are up to date ($version)";exit 0}
if($Check){'Offline files are out of date. Run ./update-offline.ps1';exit 1}
[IO.File]::WriteAllText($path,$new,[Text.UTF8Encoding]::new($false))
"Updated offline files ($version)"
