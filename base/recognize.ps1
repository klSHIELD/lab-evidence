param([string]$Language='en-US')
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Globalization.Language,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Foundation,ContentType=WindowsRuntime]
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation' + [char]96 + '1' } | Select-Object -First 1
function Get-WinResult($op,[type]$type){
 $task=$asTask.MakeGenericMethod($type).Invoke($null,@($op))
 $task.GetAwaiter().GetResult()
}
$stream=[Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
$writer=[Windows.Storage.Streams.DataWriter]::new($stream)
try{
 $writer.WriteBytes([Convert]::FromBase64String([Console]::In.ReadToEnd()))
 $null=Get-WinResult $writer.StoreAsync() ([uint32])
 $stream.Seek(0)
 $decoder=Get-WinResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
 if($decoder.PixelWidth -gt 2400 -or $decoder.PixelHeight -gt 2400){throw 'size'}
 $bmp=Get-WinResult $decoder.GetSoftwareBitmapAsync() ([Windows.Graphics.Imaging.SoftwareBitmap])
 $engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($Language))
 if(!$engine){throw 'language'}
 $result=Get-WinResult $engine.RecognizeAsync($bmp) ([Windows.Media.Ocr.OcrResult])
 $words=@(foreach($line in $result.Lines){foreach($w in $line.Words){$b=$w.BoundingRect;@{text=$w.Text;x=$b.X;y=$b.Y;h=$b.Height;w=$b.Width}}})
 @{text=$result.Text;words=$words}|ConvertTo-Json -Depth 5 -Compress
}finally{if($bmp){$bmp.Dispose()};$writer.Dispose();$stream.Dispose()}
