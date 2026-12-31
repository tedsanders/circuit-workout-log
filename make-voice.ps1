Add-Type -AssemblyName System.Speech
$v=[System.Speech.Synthesis.SpeechSynthesizer]::new()
$v.SelectVoice('Microsoft Zira Desktop')
$v.Rate=1
$fmt=[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
$bank=[ordered]@{}
$words=@("Next up","Pin","Plate","pounds","miles","kilometers","meters","point","Goal","Go","Rest","hundred","thousand")
$words+=0..20
$words+=30,40,50,60,70,80,90
foreach($m in [regex]::Matches((Get-Content (Join-Path $PSScriptRoot 'app.js') -Raw),"(?m)^ \[\d+,'([^']+)'")){$words+=$m.Groups[1].Value}
foreach($w in ($words|Sort-Object -Unique -Property { [string]$_ })){
 $s=[IO.MemoryStream]::new()
 $v.SetOutputToAudioStream($s,$fmt)
 $v.Speak(([string]$w).Replace('BOSU','Boh soo')+'.')
 $v.SetOutputToNull()
 $b=$s.ToArray();$s.Dispose()
 $i=0;$j=$b.Length
 while($i -lt $j -and [math]::Abs([int][BitConverter]::ToInt16($b,$i)) -lt 60){$i+=2}
 while($j -gt $i -and [math]::Abs([int][BitConverter]::ToInt16($b,$j-2)) -lt 60){$j-=2}
 $i=[math]::Max(0,$i-800);$j=[math]::Min($b.Length,$j+1600)
 $bank[[string]$w]=[Convert]::ToBase64String($b,$i,($j-$i))
}
$v.Dispose()
$bank.Keys -join ','
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'voice.js'),"// Workout prompts, mono 16 kHz signed 16-bit PCM. Generated offline with Microsoft Zira.`nconst circuitVoice="+($bank|ConvertTo-Json -Compress)+"`n")
