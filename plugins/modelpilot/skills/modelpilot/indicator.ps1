param([string]$Folder,[int]$Owner,[switch]$Preview)
if(!$Preview -and (!$Folder -or !$Owner)){throw 'Supply a task folder and owner, or use -Preview.'}
$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationFramework
[xml]$layout=@"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Title="ModelPilot" Width="414" Height="160" WindowStyle="None" ResizeMode="NoResize" ShowActivated="False" ShowInTaskbar="True" Topmost="True" AllowsTransparency="True" Background="Transparent" FontFamily="Segoe UI">
<Border Background="#0D1117" BorderThickness="1" BorderBrush="#30363D" CornerRadius="14" Padding="5,0,16,0">
<DockPanel>
<Viewbox Name="Portrait" DockPanel.Dock="Left" Width="154" Height="154" VerticalAlignment="Center" Margin="0,0,8,0" IsHitTestVisible="False" RenderOptions.BitmapScalingMode="HighQuality">
  <Viewbox.OpacityMask><LinearGradientBrush StartPoint="0,0" EndPoint="0,1"><GradientStop Color="White" Offset="0.89"/><GradientStop Color="Transparent" Offset="1"/></LinearGradientBrush></Viewbox.OpacityMask>
  <Canvas Name="Pilot" Width="1145" Height="1130" ClipToBounds="True">
    <Canvas.RenderTransform><ScaleTransform ScaleY="1" CenterY="990" /></Canvas.RenderTransform>
  </Canvas>
</Viewbox>
<StackPanel VerticalAlignment="Center">
<DockPanel><TextBlock Name="CloseBtn" DockPanel.Dock="Right" Text="&#x2715;" Foreground="#A2B0CB" Cursor="Hand" Padding="8,0,0,0"/><TextBlock Name="Stage" Foreground="#62E6BC" FontWeight="SemiBold" FontSize="12"/></DockPanel>
<TextBlock Name="Model" Foreground="White" FontWeight="SemiBold" FontSize="22" Margin="0,5,0,1"/>
<TextBlock Name="Detail" Foreground="#B4C4DE" FontSize="13"/>
<Border Height="4" Background="#30363D" CornerRadius="2" Margin="0,12,0,0"><Border Name="Bar" Background="#62E6BC" CornerRadius="2" HorizontalAlignment="Left"/></Border>
<UniformGrid Columns="4" Name="Picker" Visibility="Collapsed" Margin="0,10,0,0">
<UniformGrid.Resources><Style TargetType="Button">
<Setter Property="Background" Value="#21262D"/><Setter Property="Foreground" Value="#E6EDF3"/><Setter Property="Margin" Value="2"/><Setter Property="Height" Value="27"/><Setter Property="Cursor" Value="Hand"/>
<Setter Property="Template"><Setter.Value><ControlTemplate TargetType="Button"><Border CornerRadius="5" Background="{TemplateBinding Background}"><ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/></Border></ControlTemplate></Setter.Value></Setter>
<Style.Triggers><Trigger Property="IsMouseOver" Value="True"><Setter Property="Background" Value="#394653"/></Trigger><Trigger Property="Tag" Value="Selected"><Setter Property="Background" Value="#17392E"/><Setter Property="Foreground" Value="#62E6BC"/></Trigger></Style.Triggers>
</Style></UniformGrid.Resources>
<Button Content="Luna"/><Button Content="Sol"/><Button Content="Terra"/><Button Content="Astra"/>
</UniformGrid>
</StackPanel></DockPanel></Border></Window>
"@
$w=[Windows.Markup.XamlReader]::Load([System.Xml.XmlNodeReader]::new($layout))
$area=[Windows.SystemParameters]::WorkArea
$w.Left=$area.Right-$w.Width-22
$w.Top=$area.Bottom-$w.Height-24
$w.FindName('CloseBtn').Add_MouseLeftButtonDown({$_.Handled=$true;if($Preview){$w.Close();return};$w.Opacity=0;$w.IsHitTestVisible=$false;$motion.Stop();$w.ShowInTaskbar=$false})
$w.Add_MouseLeftButtonDown({if($_.LeftButton -eq 'Pressed'){$w.DragMove()}})
$picker=$w.FindName('Picker')
$pilot=$w.FindName('Pilot')
$motion=[Windows.Threading.DispatcherTimer]::new()
$motion.Interval=[TimeSpan]::FromMilliseconds(33)
$clock=[Diagnostics.Stopwatch]::StartNew()
$script:pose='Idle'
$script:previousTime=0.0
try {
  . (Join-Path $PSScriptRoot 'portrait.ps1')
  Initialize-PilotPortrait
  $motion.Add_Tick({
    try { Step-PilotPortrait } catch { $motion.Stop() }
  })
  if([Windows.SystemParameters]::ClientAreaAnimation -and !$env:MODELPILOT_REDUCED_MOTION){$motion.Start()}
} catch {
  $w.FindName('Portrait').Visibility='Collapsed'
  $w.Width=252;$w.Left=$area.Right-274
}
$demoModel='astra'
$demoClock=[Diagnostics.Stopwatch]::StartNew()
foreach($button in $picker.Children){
  $button.Add_Click({
    if($Preview){$script:demoModel=$this.Content.ToLowerInvariant()}
    else{[Console]::WriteLine($this.Content.ToLowerInvariant())}
  })
}
$timer=New-Object Windows.Threading.DispatcherTimer
$timer.Interval=[TimeSpan]::FromMilliseconds(200)
$timer.Add_Tick({
  try{
    if($Preview){
      $phase=if($demoClock.Elapsed.TotalSeconds -ge 12){'Complete'}else{'Running'}
      $s=@{model=$script:demoModel;index=1;total=1;effort='high';live=$true;state=$phase}
    }else{
      $s=Get-Content -LiteralPath (Join-Path $Folder state.json) -Raw | ConvertFrom-Json
    }
    if(!$s.model){return}
    if($script:pose -ne $s.state){$script:pose=$s.state;$script:previousTime=0.0;$clock.Restart()}
    if($s.live){
      if($picker.Visibility -ne 'Visible'){
        $w.Height=180;$w.Top=$area.Bottom-$w.Height-24;$picker.Visibility='Visible'
      }
      foreach($button in $picker.Children){
        $selected=$s.model.EndsWith($button.Content.ToLowerInvariant())
        $button.Tag=if($selected){'Selected'}else{'Available'}
        $button.IsEnabled=$s.state -eq 'Running' -and !$selected
        $button.Opacity=if($selected -or $s.state -eq 'Running'){1}else{0.65}
      }
    }
    $label=($s.model -replace '^gpt-','GPT-' -replace '-(astra|sol|terra|luna)$',' $1')
    $w.FindName('Model').Text=(Get-Culture).TextInfo.ToTitleCase($label)
    $prefix=if($Preview){'PREVIEW'}else{'MODELPILOT'}
    $w.FindName('Stage').Text=$prefix+'    /    '+$s.state.ToUpperInvariant()
    $w.FindName('Detail').Text="Task $($s.index) of $($s.total)     |     $($s.effort) reasoning"
    $w.FindName('Bar').Width=229*$s.index/$s.total
    $w.FindName('Stage').Foreground=if($s.state -eq 'Stopped'){'Salmon'}else{'#62E6BC'}
    if($s.state -in 'Stopped','Complete' -and !$script:endAt){$script:endAt=(Get-Date).AddSeconds(6)}
  }catch{}
  if(($script:endAt -and (Get-Date) -ge $script:endAt) -or (!$Preview -and !$script:endAt -and !(Get-Process -Id $Owner -ErrorAction SilentlyContinue))){$w.Close()}
})
$timer.Start()
try{[void]$w.ShowDialog()}finally{
 $timer.Stop()
 $motion.Stop()
 if(!$Preview){
   Remove-Item -LiteralPath (Join-Path $Folder state.json) -ErrorAction SilentlyContinue
   if(!(Get-ChildItem -LiteralPath $Folder -Force)){[IO.Directory]::Delete($Folder)}
 }
}
